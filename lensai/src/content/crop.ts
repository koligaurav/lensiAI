// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Region Crop Engine
// Captures only the pixels within a bounding rectangle using html2canvas.
// Downscales to the target resolution and encodes as base64 JPEG.
// ─────────────────────────────────────────────────────────────────────────────

import type { Crop, BoundingRect, Resolution } from '../utils/types'
import { makeCropId } from '../utils/hash'

const MAX_LOW_RES  = 512     // px on longest edge for first-pass queries
const MAX_HIGH_RES = 1024    // px on longest edge for detail queries
const JPEG_QUALITY = 0.85

/**
 * Captures the specified region of the page and returns a Crop object.
 *
 * @param rect       - Bounding rectangle in page coordinates (scrolled)
 * @param resolution - 'low' for first send, 'high' for detail queries
 */
export async function captureRegion(
  rect: BoundingRect,
  resolution: Resolution = 'low'
): Promise<Crop> {
  const cropId = await makeCropId(window.location.href, rect)
  const maxPx = resolution === 'low' ? MAX_LOW_RES : MAX_HIGH_RES

  // Use html2canvas if available in this context
  // Dynamic import to avoid loading it on pages that don't need it
  const html2canvas = await loadHtml2Canvas()

  const canvas = await html2canvas(document.documentElement, {
    x:             rect.x + window.scrollX,
    y:             rect.y + window.scrollY,
    width:         rect.width,
    height:        rect.height,
    useCORS:       true,
    allowTaint:    true,
    scale:         1,
    logging:       false,
    imageTimeout:  5000,
  })

  // Downscale to maxPx on longest edge, preserving aspect ratio
  const { width: srcW, height: srcH } = canvas
  const scale = Math.min(1, maxPx / Math.max(srcW, srcH))
  const dstW = Math.round(srcW * scale)
  const dstH = Math.round(srcH * scale)

  const base64 = await downscaleToBase64(canvas, srcW, srcH, dstW, dstH)

  return {
    cropId,
    base64,
    mimeType: 'image/jpeg',
    resolution,
    boundingRect: rect,
    pageUrl: window.location.href,
    capturedAt: Date.now(),
  }
}

/**
 * Upgrades a low-res crop to high-res using the same bounding rect.
 * Called when the user asks a detail-requiring follow-up question.
 */
export async function upgradeResolution(crop: Crop): Promise<Crop> {
  return captureRegion(crop.boundingRect, 'high')
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function loadHtml2Canvas(): Promise<typeof import('html2canvas').default> {
  // html2canvas is loaded as a dynamic import to avoid bundling it
  // on pages where the extension is inactive
  const mod = await import('html2canvas')
  return mod.default
}

async function downscaleToBase64(
  canvas: HTMLCanvasElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Promise<string> {
  // Prefer OffscreenCanvas when available, but fall back to a normal canvas.
  // Some environments (or extension isolated worlds) may not support convertToBlob.
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const offscreen = new OffscreenCanvas(dstW, dstH)
      const ctx = offscreen.getContext('2d')
      if (!ctx) throw new Error('OffscreenCanvas 2d context not available')
      ctx.drawImage(canvas, 0, 0, srcW, srcH, 0, 0, dstW, dstH)

      // @ts-expect-error older lib.dom types may omit convertToBlob
      const blob: Blob = await offscreen.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY })
      return await blobToBase64(blob)
    }
  } catch {
    // Fall through to HTMLCanvasElement approach.
  }

  const down = document.createElement('canvas')
  down.width = dstW
  down.height = dstH
  const ctx = down.getContext('2d')
  if (!ctx) throw new Error('Canvas 2d context not available')
  ctx.drawImage(canvas, 0, 0, srcW, srcH, 0, 0, dstW, dstH)

  const dataUrl = down.toDataURL('image/jpeg', JPEG_QUALITY)
  return dataUrl.split(',')[1] ?? ''
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      // Strip the "data:image/jpeg;base64," prefix — we store raw base64
      resolve(dataUrl.split(',')[1] ?? '')
    }
    reader.onerror = () => reject(new Error('FileReader failed'))
    reader.readAsDataURL(blob)
  })
}
