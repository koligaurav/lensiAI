// ─────────────────────────────────────────────────────────────────────────────
// LensAI — OCR Web Worker
// Runs Tesseract.js entirely in a dedicated worker thread.
// Receives base64 image data, returns recognised text + confidence.
// This file is compiled as a separate worker entry point.
// ─────────────────────────────────────────────────────────────────────────────

/// <reference lib="webworker" />

import type { OcrResult } from '../utils/types'

// Dynamically import Tesseract to avoid loading it on every page
let worker: import('tesseract.js').Worker | null = null

async function getWorker(): Promise<import('tesseract.js').Worker> {
  if (worker) return worker
  const Tesseract = await import('tesseract.js')
  worker = await Tesseract.createWorker('eng', 1, {
    workerPath: chrome.runtime.getURL('tesseract-worker.min.js'),
    langPath: chrome.runtime.getURL('lang-data'),
    corePath: chrome.runtime.getURL('tesseract-core.wasm.js'),
    logger: () => {},   // suppress progress logs
  })
  return worker
}

self.addEventListener('message', async (event: MessageEvent<{ id: string; base64: string }>) => {
  const { id, base64 } = event.data

  try {
    const t = await getWorker()
    const { data } = await t.recognize(`data:image/jpeg;base64,${base64}`)

    // Calculate text coverage: what fraction of words have high confidence?
    const words = data.words ?? []
    const highConfWords = words.filter(w => w.confidence > 70)
    const coverage = words.length > 0 ? highConfWords.length / words.length : 0
    const avgConfidence = words.length > 0
      ? words.reduce((sum, w) => sum + w.confidence, 0) / words.length / 100
      : 0

    const result: OcrResult = {
      text:           data.text.trim(),
      confidence:     avgConfidence,
      isTextDominant: avgConfidence >= 0.85 && coverage >= 0.6,
    }

    self.postMessage({ id, result })
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error)
    })
  }
})
