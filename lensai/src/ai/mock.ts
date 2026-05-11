// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Mock Streaming Adapter
// Lets you test the extension UI without any paid API provider.
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function* streamMock(params: AICallParams): AsyncGenerator<string> {
  const lastUser = [...params.messages].reverse().find(m => m.role === 'user')?.content ?? ''
  const hasImage = Boolean(params.cropBase64)

  const text =
    `Mock provider (no API).\n` +
    `- Image attached: ${hasImage ? 'yes' : 'no'}\n` +
    `- Your question: ${lastUser || '(empty)'}\n\n` +
    `This confirms lasso → crop → panel → streaming is working.`

  // Stream token-ish chunks so the UI behaves like real providers.
  const chunks = text.split(/(\s+)/).filter(Boolean)
  for (const c of chunks) {
    await sleep(35)
    yield c
  }
}

