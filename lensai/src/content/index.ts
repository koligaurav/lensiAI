// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Content Script Entry Point
// Orchestrates all content-side modules:
//   sidebarButton → selectionOverlay → cropEngine → inlineAnswerOverlay → siriHighlight
// Communicates with the service worker for AI calls and state management.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  BoundingRect,
  ExtensionMessage,
  LassoCompleteMessage,
} from '../utils/types'
import { sidebarButton } from './sidebar-button'
import { lassoOverlay } from './lasso-overlay'
import { captureRegion } from './crop'
import { inlineAnswerOverlay } from './inline-answer'
import { siriHighlight } from './siri-highlight'

// Track current conversation + rect for streaming routing
const conversationRects = new Map<string, BoundingRect>() // conversationId -> rect
let activeConversationId: string | null = null

// Detect if page is loaded via file:// protocol (local file)
function isLocalFile(): boolean {
  return window.location.protocol === 'file:'
}

// ── Boot ──────────────────────────────────────────────────────────────────────

async function boot(): Promise<void> {
  try {
    // Warn if running on local file (storage access will be restricted)
    if (isLocalFile()) {
      console.warn('[LensAI] Running on local file - some features may be limited')
    }

    // Inject styles and mount UI modules
    inlineAnswerOverlay.mount(handleSend)

    await sidebarButton.mount((state) => {
      if (state === 'inactive') {
        lassoOverlay.unmount()
        inlineAnswerOverlay.closeAll()
      } else {
        lassoOverlay.mount(handleLassoComplete, handleLassoCancel)
      }
    })

    // Listen for messages from the service worker
    chrome.runtime.onMessage.addListener(handleServiceWorkerMessage)
  } catch (error) {
    console.error('[LensAI] Failed to boot extension:', error)
  }
}

// ── Lasso handlers ────────────────────────────────────────────────────────────

async function handleLassoComplete(rect: BoundingRect): Promise<void> {
  try {
    // Capture the region immediately so it's available before the SW responds
    const crop = await captureRegion(rect, 'low')

    const parentConversationId = activeConversationId ?? undefined

    const msg: LassoCompleteMessage = {
      type:                  'LASSO_COMPLETE',
      boundingRect:          rect,
      pageUrl:               window.location.href,
      cropId:                crop.cropId,
      cropBase64:            crop.base64,
      mimeType:              crop.mimeType,
      parentConversationId,
    }

    let response
    try {
      response = await chrome.runtime.sendMessage(msg) as {
        conversationId: string
        cropThumbnail:  string
        error?:         string
      }
    } catch (error) {
      console.error('[LensAI] Failed to send LASSO_COMPLETE message to service worker:', error)

      const errText = (error instanceof Error ? error.message : String(error)) ?? ''
      const errNorm = errText.toLowerCase()
      // Chrome can vary the exact wording; match broadly.
      if (errNorm.includes('context invalidated') || errNorm.includes('extension context invalidated')) {
        inlineAnswerOverlay.showGlobalError(
          'Extension context was invalidated (extension reloaded or page context reset). Reload the tab (and the extension if needed) and try again.'
        )
        return
      }

      // If the SW/content-script wiring is missing (often after an update), prompt refresh.
      if (errNorm.includes('receiving end does not exist') || errNorm.includes('could not establish connection')) {
        inlineAnswerOverlay.showGlobalError(
          'LensAI background connection is not available (page may need a refresh after extension reload). Refresh this tab and try again.'
        )
        return
      }
      
      // If on local file, show helpful error message
      if (isLocalFile()) {
        const errorMsg = 'Extensions have limited support on local files (file:// protocol). Please open the PDF from a web server or use a regular web page instead.'
        inlineAnswerOverlay.showGlobalError(errorMsg)
        return
      }
      
      // Otherwise, generic error (don’t rethrow to avoid noisy duplicate logs)
      inlineAnswerOverlay.showGlobalError(`Service worker communication failed: ${errText}`)
      return
    }

    if (!response || typeof response !== 'object') {
      throw new Error('Invalid response from service worker')
    }

    if ('error' in response && response.error) {
      inlineAnswerOverlay.showGlobalError(response.error)
      return
    }

    if (!response.conversationId) {
      throw new Error('Service worker did not return conversation id')
    }

    // Show inline answer overlay anchored to the rect
    inlineAnswerOverlay.open(response.conversationId, rect)
    conversationRects.set(response.conversationId, rect)
    activeConversationId = response.conversationId

    // Show Siri highlight over the selected region
    siriHighlight.show(response.conversationId, rect)
  } catch (error) {
    console.error('[LensAI] handleLassoComplete error:', error)
    const errorMsg = error instanceof Error ? error.message : String(error)
    inlineAnswerOverlay.showGlobalError(errorMsg)
  }
}

function handleLassoCancel(): void {
  sidebarButton.setState('inactive')
  lassoOverlay.unmount()
}

// ── Chat handlers ─────────────────────────────────────────────────────────────

async function handleSend(conversationId: string, content: string): Promise<void> {
  await chrome.runtime.sendMessage({
    type:           'CHAT_MESSAGE',
    conversationId,
    content,
    cropId:         '',   // SW retrieves cropId from conversation record
  })
}

// ── Service worker message handler ────────────────────────────────────────────

function handleServiceWorkerMessage(message: ExtensionMessage): void {
  switch (message.type) {
    case 'STREAM_CHUNK':
      inlineAnswerOverlay.appendChunk(message.conversationId, message.chunk)
      break

    case 'STREAM_END':
      inlineAnswerOverlay.finalise(message.conversationId)
      break

    case 'STREAM_ERROR':
      inlineAnswerOverlay.showError(message.conversationId, message.error)
      break

    case 'NOTE_CREATED': {
      inlineAnswerOverlay.showGlobalError('Note saved')
      break
    }
  }
}

// ── Initialise ────────────────────────────────────────────────────────────────

boot().catch(err => console.error('[LensAI] Boot error:', err))
