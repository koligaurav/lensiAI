// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Service Worker (Background)
// Central message bus. Routes messages between content scripts and AI APIs.
// Manages the crop cache, conversation state, and note generation.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  ExtensionMessage,
  LassoCompleteMessage,
  ChatMessageRequest,
  ChatCloseMessage,
  GetNotesMessage,
  GetProviderMessage,
  SetProviderMessage,
  Conversation,
  ChatMessage,
  Note,
  Panel,
  Crop,
} from '../utils/types'
import { generateId } from '../utils/hash'
import { LocalStorage, SessionStorage } from '../utils/storage'
import { cropCache } from './crop-cache'
import { compressHistory } from './context-compressor'
import {
  generateParentSummary,
  buildPrimarySystemPrompt,
  buildChildSystemPrompt,
} from './parent-ref-injector'
import { callAI, callAIComplete } from '../ai/adapter'

const NOTE_PROMPT = `Summarise this conversation about a visual region into a structured note.
Output ONLY valid JSON with this exact shape:
{
  "title": "short descriptive title (max 8 words)",
  "findings": ["finding 1", "finding 2", "finding 3"],
  "openQuestions": ["question 1"]
}
No markdown fences, no extra text.`

// ── Service worker lifecycle ──────────────────────────────────────────────────

self.addEventListener('install',  () => (self as ServiceWorkerGlobalScope).skipWaiting())
self.addEventListener('activate', (e: ExtendableEvent) => {
  e.waitUntil((self as ServiceWorkerGlobalScope).clients.claim())
})

// ── Message routing ───────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((
  message: ExtensionMessage,
  sender,
  sendResponse
) => {
  const tabId = sender.tab?.id ?? -1

  // All handlers are async — return true to keep the channel open
  handleMessage(message, tabId).then(sendResponse).catch(err => {
    console.error('[LensAI SW] Unhandled error:', err)
    sendResponse({ error: String(err) })
  })

  return true
})

async function handleMessage(
  message: ExtensionMessage,
  tabId: number
): Promise<unknown> {
  switch (message.type) {

    case 'LASSO_COMPLETE':
      return handleLassoComplete(message as LassoCompleteMessage, tabId)

    case 'CHAT_MESSAGE':
      handleChatMessage(message as ChatMessageRequest, tabId)
      return { ok: true }

    case 'CHAT_CLOSE':
      handleChatClose(message as ChatCloseMessage, tabId)
      return { ok: true }

    case 'GET_NOTES':
      return SessionStorage.getNotes((message as GetNotesMessage).pageUrl)

    case 'GET_PROVIDER':
      return LocalStorage.getProviderConfig()

    case 'SET_PROVIDER': {
      const { config } = message as SetProviderMessage
      await LocalStorage.setProviderConfig(config)
      await notifyTab(tabId, { type: 'PROVIDER_UPDATED', config })
      return { ok: true }
    }

    default:
      return { error: `Unknown message type: ${(message as ExtensionMessage).type}` }
  }
}

// ── Lasso complete — orchestrate crop, conversation, panel creation ───────────

async function handleLassoComplete(
  msg: LassoCompleteMessage,
  tabId: number
): Promise<{ conversationId: string; panelId: string; cropThumbnail: string }> {
  const config = await LocalStorage.getProviderConfig()
  if (!config) throw new Error('No provider configured')

  const panelId = generateId()
  const conversationId = generateId()

  // Prefer crop bytes sent by the content script to avoid storage restrictions
  // in file:// PDF viewers and other isolated contexts.
  const cropId = msg.cropId
  if (!cropId) throw new Error('Missing cropId from content script')

  let crop = await cropCache.get(cropId)
  if (!crop) {
    if (!msg.cropBase64) throw new Error('Crop data not found')
    crop = {
      cropId,
      base64: msg.cropBase64,
      mimeType: msg.mimeType ?? 'image/jpeg',
      resolution: 'low',
      boundingRect: msg.boundingRect,
      pageUrl: msg.pageUrl,
      capturedAt: Date.now(),
    }
    // Best-effort store for later (AI first message image, etc.)
    await cropCache.set(crop)
  }

  // If this is a child chat, generate parent summary
  let parentSummary: string | undefined
  if (msg.parentConversationId) {
    const parentConv = await SessionStorage.getConversation(msg.parentConversationId)
    if (parentConv) {
      parentSummary = await generateParentSummary(parentConv.messages, config)
    }
  }

  // Build conversation
  const conversation: Conversation = {
    id:           conversationId,
    panelId,
    pageUrl:      msg.pageUrl,
    parentId:     msg.parentConversationId,
    messages:     [],
    cropId,
    cropBase64:   crop.base64,
    cropMimeType: 'image/jpeg',
    parentSummary,
    createdAt:    Date.now(),
  }
  await SessionStorage.saveConversation(conversation)

  return { conversationId, panelId, cropThumbnail: crop.base64 }
}

// ── Chat message — compress history, call AI, stream chunks back ──────────────

async function handleChatMessage(msg: ChatMessageRequest, tabId: number): Promise<void> {
  try {
    const config = await LocalStorage.getProviderConfig()
    if (!config) {
      console.error('[LensAI SW] No provider configured')
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: 'No AI provider configured. Please set up your API key in the extension popup.'
      })
      return
    }

    if (
      config.provider !== 'mock' &&
      config.provider !== 'ollama' &&
      (!config.apiKey || config.apiKey.trim().length === 0)
    ) {
      console.error('[LensAI SW] API key is empty')
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: 'API key is empty. Please enter your API key in the extension popup.'
      })
      return
    }

    if (config.provider === 'grok' && !config.apiKey.trim().startsWith('xai-')) {
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: 'Invalid xAI API key format. xAI keys typically start with "xai-". Please update it in the extension popup.'
      })
      return
    }

    if (config.provider === 'huggingface' && !config.apiKey.trim().startsWith('hf_')) {
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: 'Invalid Hugging Face token format. Tokens usually start with "hf_".'
      })
      return
    }

    const conversation = await SessionStorage.getConversation(msg.conversationId)
    if (!conversation) {
      console.error('[LensAI SW] Conversation not found:', msg.conversationId)
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: 'Conversation not found. Please try starting a new chat.'
      })
      return
    }

    const crop = await cropCache.get(conversation.cropId)

    // Append user message to history
    const userMessage: ChatMessage = {
      id:        generateId(),
      role:      'user',
      content:   msg.content,
      timestamp: Date.now(),
      cropId:    conversation.cropId,
    }
    const updatedMessages = [...conversation.messages, userMessage]

    // Determine if we should send image (only on first user message)
    const isFirstMessage = conversation.messages.filter(m => m.role === 'user').length === 0
    const cropBase64 = isFirstMessage
      ? (crop?.base64 ?? conversation.cropBase64)
      : undefined

    // Compress history if needed
    const historyToSend = await compressHistory(updatedMessages, config)

    // Build system prompt
    const systemPrompt = conversation.parentId
      ? buildChildSystemPrompt(conversation.parentSummary ?? '')
      : buildPrimarySystemPrompt()

    // Save updated messages before streaming
    await SessionStorage.updateConversation(msg.conversationId, {
      messages: updatedMessages
    })

    console.log('[LensAI SW] Calling AI provider:', config.provider, 'model:', config.model)

    // Stream AI response
    let fullResponse = ''
    try {
      const stream = callAI({
        systemPrompt,
        messages: historyToSend,
        config,
        cropBase64,
        mimeType: cropBase64 ? (conversation.cropMimeType ?? 'image/jpeg') : undefined,
      })

      let chunkCount = 0
      for await (const chunk of stream) {
        fullResponse += chunk
        chunkCount++
        await notifyTab(tabId, { type: 'STREAM_CHUNK', conversationId: msg.conversationId, chunk })
      }

      if (chunkCount === 0) {
        console.warn('[LensAI SW] No chunks received from AI provider')
        await notifyTab(tabId, {
          type: 'STREAM_ERROR',
          conversationId: msg.conversationId,
          error: 'No response from AI. Check your API key and try again.'
        })
        return
      }

      await notifyTab(tabId, { type: 'STREAM_END', conversationId: msg.conversationId })

      // Save assistant response to history
      const assistantMessage: ChatMessage = {
        id:        generateId(),
        role:      'assistant',
        content:   fullResponse,
        timestamp: Date.now(),
      }
      await SessionStorage.updateConversation(msg.conversationId, {
        messages: [...updatedMessages, assistantMessage]
      })

      console.log('[LensAI SW] Response completed:', fullResponse.length, 'chars')

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      console.error('[LensAI SW] AI call failed:', errorMsg, error)
      await notifyTab(tabId, {
        type: 'STREAM_ERROR',
        conversationId: msg.conversationId,
        error: `AI Error: ${errorMsg}`
      })
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error)
    console.error('[LensAI SW] Unexpected error in handleChatMessage:', errorMsg, error)
    await notifyTab(tabId, {
      type: 'STREAM_ERROR',
      conversationId: msg.conversationId,
      error: `Unexpected error: ${errorMsg}`
    })
  }
}

// ── Chat close — generate note ────────────────────────────────────────────────

async function handleChatClose(msg: ChatCloseMessage, tabId: number): Promise<void> {
  const conversation = await SessionStorage.getConversation(msg.conversationId)
  if (!conversation || conversation.messages.length < 2) return

  const config = await LocalStorage.getProviderConfig()
  if (!config) return

  await SessionStorage.updateConversation(msg.conversationId, { closedAt: Date.now() })

  try {
    const transcript = conversation.messages
      .filter(m => m.role !== 'system')
      .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n')

    const raw = await callAIComplete({
      systemPrompt: NOTE_PROMPT,
      messages: [{ role: 'user', content: transcript }],
      config,
      cropBase64: undefined,
      mimeType: undefined,
      maxTokens: 500,
    })

    const cleaned = raw.replace(/```json|```/g, '').trim()
    const parsed = JSON.parse(cleaned)

    const note: Note = {
      id:             generateId(),
      conversationId: conversation.id,
      pageUrl:        conversation.pageUrl,
      pageTitle:      '',   // filled by content script
      title:          parsed.title ?? 'Untitled note',
      findings:       parsed.findings ?? [],
      openQuestions:  parsed.openQuestions ?? [],
      createdAt:      Date.now(),
    }

    await SessionStorage.addNote(note)
    await notifyTab(tabId, { type: 'NOTE_CREATED', note })

  } catch (error) {
    console.error('[LensAI SW] Note generation failed:', error)
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function notifyTab(tabId: number, message: ExtensionMessage): Promise<void> {
  if (tabId < 0) return
  try {
    await chrome.tabs.sendMessage(tabId, message)
  } catch {
    // Tab may have been closed — silent fail
  }
}

// (No longer needed) cropId is passed directly in LASSO_COMPLETE.
