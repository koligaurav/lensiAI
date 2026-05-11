// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Ollama (Local) Streaming Adapter
// Talks to a locally-running Ollama server (default http://localhost:11434).
// Uses /api/chat streaming (NDJSON).
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const OLLAMA_CHAT = 'http://localhost:11434/api/chat'

type OllamaMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
  images?: string[]
}

export async function* streamOllama(params: AICallParams): AsyncGenerator<string> {
  const { systemPrompt, messages, config, cropBase64 } = params

  const firstUserIdx = messages.findIndex(m => m.role === 'user')
  const apiMessages: OllamaMessage[] = []

  if (systemPrompt) {
    apiMessages.push({ role: 'system', content: systemPrompt })
  }

  messages.forEach((m, i) => {
    const role: OllamaMessage['role'] = m.role === 'system' ? 'system' : m.role
    const msg: OllamaMessage = { role, content: m.content }

    // If a vision-capable model is used (e.g., llava), Ollama accepts base64 JPEGs in `images`.
    if (m.role === 'user' && i === firstUserIdx && cropBase64) {
      msg.images = [cropBase64]
    }

    apiMessages.push(msg)
  })

  const body = {
    model: config.model,
    stream: true,
    messages: apiMessages,
  }

  const response = await fetch(OLLAMA_CHAT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`Ollama error ${response.status}: ${err}`)
  }

  if (!response.body) throw new Error('Ollama returned no response body')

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
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        const json = JSON.parse(trimmed)
        const chunk = json.message?.content
        if (chunk) yield chunk as string
        if (json.done === true) return
      } catch {
        // ignore malformed partial lines
      }
    }
  }
}

