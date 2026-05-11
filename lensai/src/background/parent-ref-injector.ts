// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Parent Reference Injector
// Generates a concise text summary of a parent conversation to inject into
// child chat sessions. Child chats receive this summary instead of the parent
// image — the critical token-saving strategy for nested chats.
// ─────────────────────────────────────────────────────────────────────────────

import type { ChatMessage, ProviderConfig } from '../utils/types'
import { callAI } from '../ai/adapter'

const SUMMARY_PROMPT = `You are summarising a conversation about a visual region for context.
Output exactly 3 bullet points (use "• " prefix), each one sentence.
Cover: what the image showed, the main questions asked, and the key findings.
Be concrete and specific. No preamble.`

/**
 * Generates a 3-bullet parent summary to inject into child chat system prompts.
 * Called once when a child lasso is completed.
 *
 * @param parentMessages - The full message history of the parent conversation
 * @param config - Active AI provider config (uses the same model as the parent)
 * @returns A summary string to prepend to the child's system prompt
 */
export async function generateParentSummary(
  parentMessages: ChatMessage[],
  config: ProviderConfig
): Promise<string> {
  const transcript = parentMessages
    .filter(m => m.role !== 'system')
    .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n')

  if (!transcript.trim()) {
    return 'No prior conversation in the parent region.'
  }

  let summary = ''
  try {
    const stream = callAI({
      systemPrompt: SUMMARY_PROMPT,
      messages: [{ role: 'user', content: `Summarise this conversation:\n\n${transcript}` }],
      config,
      cropBase64: undefined,
      mimeType: undefined,
    })

    for await (const chunk of stream) {
      summary += chunk
    }
  } catch {
    return 'Parent context unavailable (summarisation failed).'
  }

  return summary.trim()
}

/**
 * Builds the system prompt for a child chat panel.
 * The parent image is NOT included — only the text summary.
 */
export function buildChildSystemPrompt(parentSummary: string): string {
  return `You are a visual analysis assistant examining a sub-region of a larger image.

Context from the parent analysis:
${parentSummary}

You are now looking at a specific sub-region. The user may refer to the parent context.
Answer concisely and accurately. If the sub-region is unclear, say so.`
}

/**
 * Builds the system prompt for a primary (top-level) chat panel.
 */
export function buildPrimarySystemPrompt(): string {
  return `You are a visual analysis assistant. The user has selected a region from a web page or document.
Examine the image carefully and answer the user's questions about it.
Be concise, structured, and accurate. Use markdown formatting where helpful.
If the image contains a chart or graph, describe axes, trends, and notable data points.
If the image contains text, read it precisely.`
}
