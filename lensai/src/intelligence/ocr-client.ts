// ─────────────────────────────────────────────────────────────────────────────
// LensAI — OCR Client
// Manages the OCR Web Worker lifecycle and provides a Promise-based API
// for running OCR on a base64 image crop.
// ─────────────────────────────────────────────────────────────────────────────

import type { OcrResult } from '../utils/types'
import { generateId } from '../utils/hash'

interface PendingRequest {
  resolve: (result: OcrResult) => void
  reject:  (error: Error) => void
}

class OcrClient {
  private worker: Worker | null = null
  private pending = new Map<string, PendingRequest>()
  private loading = false

  private ensureWorker(): Worker {
    if (this.worker) return this.worker

    if (this.loading) {
      throw new Error('OCR worker is still initialising — retry shortly')
    }

    this.loading = true
    const workerUrl = chrome.runtime.getURL('src/intelligence/ocr-worker.js')
    this.worker = new Worker(workerUrl, { type: 'module' })

    this.worker.addEventListener('message', (event: MessageEvent<{
      id: string
      result?: OcrResult
      error?: string
    }>) => {
      const { id, result, error } = event.data
      const pending = this.pending.get(id)
      if (!pending) return

      this.pending.delete(id)
      if (error) {
        pending.reject(new Error(error))
      } else if (result) {
        pending.resolve(result)
      }
    })

    this.worker.addEventListener('error', (event) => {
      // Reject all pending requests on worker crash
      for (const [id, pending] of this.pending) {
        pending.reject(new Error(`OCR worker error: ${event.message}`))
        this.pending.delete(id)
      }
      this.worker = null
      this.loading = false
    })

    this.loading = false
    return this.worker
  }

  /**
   * Runs OCR on a base64-encoded JPEG crop.
   * Times out after 10 seconds to avoid blocking the UI indefinitely.
   */
  async recognise(base64: string, timeoutMs = 10_000): Promise<OcrResult> {
    const id = generateId()
    const worker = this.ensureWorker()

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error('OCR timed out after 10 seconds'))
      }, timeoutMs)

      this.pending.set(id, {
        resolve: (result) => { clearTimeout(timeout); resolve(result) },
        reject:  (error)  => { clearTimeout(timeout); reject(error) },
      })

      worker.postMessage({ id, base64 })
    })
  }

  /** Terminates the worker. Call when the extension is unloaded. */
  terminate(): void {
    this.worker?.terminate()
    this.worker = null
    this.loading = false
    this.pending.clear()
  }
}

export const ocrClient = new OcrClient()
