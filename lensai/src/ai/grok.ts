// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Grok (xAI) Streaming Adapter
// Uses the xAI API with vision support for grok-vision-beta.
// Streams tokens via SSE using fetch() directly.
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const GROK_API = 'https://api.x.ai/v1/chat/completions'
const DEFAULT_MAX_TOKENS = 1024

function buildUserContent(
  text: string,
  cropBase64: string | undefined,
  mimeType: 'image/jpeg' | undefined
): object {
  if (cropBase64 && mimeType) {
    return {
      type: 'array',
      content: [
        {
          type: 'image_url',
          image_url: { url: `data:${mimeType};base64,${cropBase64}`, detail: 'low' },
        },
        { type: 'text', text },
      ],
    }
  }
  return { type: 'text', content: text }
}

export async function* streamGrok(params: AICallParams): AsyncGenerator<string> {
  const { systemPrompt, messages, config, cropBase64, mimeType, maxTokens } = params

  // Build messages — inject image on first user turn only
  const firstUserIdx = messages.findIndex(m => m.role === 'user')
  const apiMessages: object[] = [
    { role: 'system', content: systemPrompt },
    ...messages.map((m, i) => {
      if (m.role === 'user' && i === firstUserIdx && cropBase64) {
        return {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: `data:${mimeType};base64,${cropBase64}`, detail: 'low' } },
            { type: 'text', text: m.content },
          ],
        }
      }
      return { role: m.role === 'system' ? 'assistant' : m.role, content: m.content }
    }),
  ]

  const body = {
    model: config.model,
    max_tokens: maxTokens ?? DEFAULT_MAX_TOKENS,
    messages: apiMessages,
    stream: true,
  }

  const response = await fetch(GROK_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Grok API error ${response.status}: ${err}`)
  }

  if (!response.body) throw new Error('Grok API returned no response body')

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
        const parsed = JSON.parse(data)
        const delta = parsed.choices?.[0]?.delta?.content
        if (delta) yield delta
      } catch {
        // Parse error — skip malformed JSON
      }
    }
  }

  // Flush remaining buffer
  if (buffer.trim().startsWith('data: ')) {
    const data = buffer.trim().slice(6).trim()
    if (data !== '[DONE]') {
      try {
        const parsed = JSON.parse(data)
        const delta = parsed.choices?.[0]?.delta?.content
        if (delta) yield delta
      } catch {
        // Parse error — skip
      }
    }
  }
}
