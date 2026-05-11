// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Claude (Anthropic) Streaming Adapter
// Uses the Anthropic Messages API with vision support.
// Streams tokens via SSE using fetch() directly to avoid SDK bundle size.
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const ANTHROPIC_API = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_VERSION = '2023-06-01'
const DEFAULT_MAX_TOKENS = 1024

/**
 * Builds the Anthropic-format message content array.
 * Prepends the image block if a crop is provided.
 */
function buildContent(
  text: string,
  cropBase64: string | undefined,
  mimeType: 'image/jpeg' | undefined
): object[] {
  const content: object[] = []

  if (cropBase64 && mimeType) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: mimeType,
        data: cropBase64,
      },
    })
  }

  content.push({ type: 'text', text })
  return content
}

export async function* streamClaude(params: AICallParams): AsyncGenerator<string> {
  const { systemPrompt, messages, config, cropBase64, mimeType, maxTokens } = params

  // Build messages array — image only on first user message
  const apiMessages = messages.map((m, i) => {
    const isFirstUser = m.role === 'user' && i === messages.findIndex(x => x.role === 'user')
    return {
      role: m.role === 'system' ? 'user' : m.role,    // Claude has no system role in messages
      content: (isFirstUser && cropBase64)
        ? buildContent(m.content, cropBase64, mimeType)
        : m.content,
    }
  }).filter(m => m.role !== 'system')   // system goes in top-level system param

  const systemMessages = messages
    .filter(m => m.role === 'system')
    .map(m => m.content)
    .join('\n\n')

  const body = {
    model: config.model,
    max_tokens: maxTokens ?? DEFAULT_MAX_TOKENS,
    system: [systemPrompt, systemMessages].filter(Boolean).join('\n\n'),
    messages: apiMessages,
    stream: true,
  }

  const response = await fetch(ANTHROPIC_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
      'anthropic-beta': 'messages-2023-12-15',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Claude API error ${response.status}: ${err}`)
  }

  if (!response.body) throw new Error('Claude API returned no response body')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (data === '[DONE]') return

      try {
        const json = JSON.parse(data)
        // Claude SSE: content_block_delta events carry the text
        if (json.type === 'content_block_delta' && json.delta?.type === 'text_delta') {
          yield json.delta.text as string
        }
      } catch {
        // malformed SSE line — skip
      }
    }
  }
}
