// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Google Gemini Streaming Adapter
// Uses the generateContent endpoint with inlineData for image input.
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const DEFAULT_MAX_TOKENS = 1024

export async function* streamGemini(params: AICallParams): AsyncGenerator<string> {
  const { systemPrompt, messages, config, cropBase64, mimeType, maxTokens } = params

  const model = config.model
  const url = `${GEMINI_BASE}/${model}:streamGenerateContent?key=${config.apiKey}&alt=sse`

  // Gemini uses a flat parts array — build the first user turn with optional image
  const firstUserIdx = messages.findIndex(m => m.role === 'user')

  const contents = messages
    .filter(m => m.role !== 'system')
    .map((m, i) => {
      const isFirstUser = m.role === 'user' && i === firstUserIdx
      const parts: object[] = []

      if (isFirstUser && cropBase64 && mimeType) {
        parts.push({ inlineData: { mimeType, data: cropBase64 } })
      }
      parts.push({ text: m.content })

      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      }
    })

  const systemMessages = messages
    .filter(m => m.role === 'system')
    .map(m => m.content)
    .join('\n\n')

  const body = {
    system_instruction: {
      parts: [{ text: [systemPrompt, systemMessages].filter(Boolean).join('\n\n') }]
    },
    contents,
    generationConfig: {
      maxOutputTokens: maxTokens ?? DEFAULT_MAX_TOKENS,
    },
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Gemini API error ${response.status}: ${err}`)
  }

  if (!response.body) throw new Error('Gemini API returned no response body')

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

      try {
        const json = JSON.parse(data)
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text
        if (text) yield text as string
      } catch {
        // skip malformed SSE lines
      }
    }
  }
}
