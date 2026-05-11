// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Context Compressor
// When a conversation exceeds COMPRESS_AFTER turns, replaces the oldest turns
// with a single compressed summary. This keeps the API history token count
// roughly constant regardless of conversation length.
// ─────────────────────────────────────────────────────────────────────────────

import type { ChatMessage, ProviderConfig } from '../utils/types'
import { callAI } from '../ai/adapter'

/** Number of user turns before compression kicks in */
const COMPRESS_AFTER = 6

/** Number of recent turns to always keep uncompressed */
const KEEP_RECENT = 4

const COMPRESSION_PROMPT = `Summarise the following conversation into exactly 3 bullet points.
Each bullet must be one concise sentence capturing a key finding or conclusion.
Output ONLY the 3 bullets, no preamble, no numbering.
Format: "• <finding>"`

/**
 * Returns the message array that should be sent to the AI.
 * If the conversation is short, returns messages unchanged.
 * If it's long, compresses the older portion to a summary message.
 */
export async function compressHistory(
  messages: ChatMessage[],
  config: ProviderConfig
): Promise<ChatMessage[]> {
  const userTurns = messages.filter(m => m.role === 'user').length

  if (userTurns <= COMPRESS_AFTER) {
    return messages   // nothing to compress yet
  }

  // Split: old messages (to compress) + recent messages (to keep as-is)
  const splitIndex = messages.length - KEEP_RECENT * 2   // *2 for user+assistant pairs
  if (splitIndex <= 0) return messages

  const oldMessages  = messages.slice(0, splitIndex)
  const recentMessages = messages.slice(splitIndex)

  // Build a plain-text transcript of the old messages for the compression call
  const transcript = oldMessages
    .filter(m => m.role !== 'system')
    .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n')

  let summary = ''
  try {
    const stream = callAI({
      systemPrompt: COMPRESSION_PROMPT,
      messages: [{ role: 'user', content: transcript }],
      config,
      cropBase64: undefined,
      mimeType: undefined,
    })

    for await (const chunk of stream) {
      summary += chunk
    }
  } catch {
    // Compression failed — return uncompressed history rather than error
    return messages
  }

  // Build the compressed history: a single system-style message + recent turns
  const compressionMessage: ChatMessage = {
    id:        'compressed',
    role:      'system',
    content:   `Earlier conversation summary:\n${summary.trim()}`,
    timestamp: Date.now(),
  }

  return [compressionMessage, ...recentMessages]
}

/**
 * Returns true when a conversation is long enough to benefit from compression.
 */
export function shouldCompress(messages: ChatMessage[]): boolean {
  return messages.filter(m => m.role === 'user').length > COMPRESS_AFTER
}
