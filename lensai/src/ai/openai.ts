// ─────────────────────────────────────────────────────────────────────────────
// LensAI — OpenAI (ChatGPT) Streaming Adapter
// Uses the Chat Completions API with vision (gpt-4o).
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const OPENAI_API = 'https://api.openai.com/v1/chat/completions'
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

export async function* streamOpenAI(params: AICallParams): AsyncGenerator<string> {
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

  const response = await fetch(OPENAI_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`OpenAI API error ${response.status}: ${err}`)
  }

  if (!response.body) throw new Error('OpenAI API returned no response body')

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
        const delta = json.choices?.[0]?.delta?.content
        if (delta) yield delta as string
      } catch {
        // skip malformed lines
      }
    }
  }
}
