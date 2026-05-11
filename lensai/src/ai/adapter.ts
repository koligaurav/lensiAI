// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Unified AI Provider Adapter
// Single interface for Claude, OpenAI, and Gemini.
// Returns an AsyncGenerator that yields string chunks (streaming).
// ─────────────────────────────────────────────────────────────────────────────

import type { ChatMessage, ProviderConfig } from '../utils/types'
import { streamClaude }  from './claude'
import { streamOpenAI }  from './openai'
import { streamGemini }  from './gemini'
import { streamGrok }    from './grok'
import { streamMock }    from './mock'
import { streamOllama }  from './ollama'
import { streamHuggingFace } from './huggingface'

export interface AICallParams {
  systemPrompt:  string
  messages:      Pick<ChatMessage, 'role' | 'content'>[]
  config:        ProviderConfig
  cropBase64:    string | undefined   // undefined = text-only call
  mimeType:      'image/jpeg' | undefined
  maxTokens?:    number
}

/**
 * Unified streaming entry point.
 * Delegates to the correct provider adapter based on config.provider.
 * Yields string chunks as they arrive from the API.
 */
export async function* callAI(params: AICallParams): AsyncGenerator<string> {
  switch (params.config.provider) {
    case 'claude':
      yield* streamClaude(params)
      break
    case 'openai':
      yield* streamOpenAI(params)
      break
    case 'gemini':
      yield* streamGemini(params)
      break
    case 'grok':
      yield* streamGrok(params)
      break
    case 'mock':
      yield* streamMock(params)
      break
    case 'ollama':
      yield* streamOllama(params)
      break
    case 'huggingface':
      yield* streamHuggingFace(params)
      break
    default:
      throw new Error(`Unknown provider: ${(params.config as ProviderConfig).provider}`)
  }
}

/**
 * Collects all streamed chunks into a single string.
 * Convenience wrapper for non-streaming use cases (e.g. note generation).
 */
export async function callAIComplete(params: AICallParams): Promise<string> {
  let result = ''
  for await (const chunk of callAI(params)) {
    result += chunk
  }
  return result
}
