// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Siri Highlight
// Animated canvas overlay that renders organic, slowly morphing blobs over
// the active selected region. Inspired by the Apple Siri waveform aesthetic.
// Uses simplex noise for natural, non-repeating blob motion.
// ─────────────────────────────────────────────────────────────────────────────

import type { BoundingRect } from '../utils/types'
import { noise2d } from '../utils/noise'

const Z_INDEX = 2147483645
const FPS_THRESHOLD = 30   // auto-degrade below this FPS

// Blob colour palette: blue, violet, cyan at low opacity
const BLOB_COLOURS = [
  'rgba(26,  86, 219, 0.20)',   // #1A56DB
  'rgba(124, 58, 237, 0.18)',   // #7C3AED
  'rgba(  6,182, 212, 0.16)',   // #06B6D4
  'rgba( 99,102, 241, 0.17)',   // indigo
  'rgba( 59,130, 246, 0.15)',   // blue-500
]

interface Blob {
  xOffset: number    // noise coordinate offset for x-axis
  yOffset: number    // noise coordinate offset for y-axis
  sOffset: number    // noise coordinate offset for size
  color:   string
}

export class SiriHighlight {
  private instances = new Map<string, HighlightInstance>()

  show(panelId: string, rect: BoundingRect): void {
    if (this.instances.has(panelId)) return
    const instance = new HighlightInstance(panelId, rect)
    instance.mount()
    this.instances.set(panelId, instance)
  }

  hide(panelId: string): void {
    const instance = this.instances.get(panelId)
    if (!instance) return
    instance.unmount()
    this.instances.delete(panelId)
  }

  updateRect(panelId: string, rect: BoundingRect): void {
    this.instances.get(panelId)?.updateRect(rect)
  }

  hideAll(): void {
    for (const [panelId] of this.instances) this.hide(panelId)
  }
}

class HighlightInstance {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private rect: BoundingRect
  private blobs: Blob[]
  private t = 0
  private rafId: number | null = null
  private frameCount = 0
  private lastFpsCheck = 0
  private degraded = false   // falls back to pulsing border on slow devices

  constructor(private panelId: string, rect: BoundingRect) {
    this.rect = rect
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')!

    // Create 5 blobs with independent noise offsets
    this.blobs = BLOB_COLOURS.map((color, i) => ({
      xOffset: i * 100 + Math.random() * 50,
      yOffset: i * 137 + Math.random() * 50,   // golden-ratio offset for variety
      sOffset: i * 73  + Math.random() * 30,
      color,
    }))
  }

  mount(): void {
    this.applyPosition()
    this.canvas.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: ${Z_INDEX};
      border-radius: 12px;
      backdrop-filter: blur(2px);
      -webkit-backdrop-filter: blur(2px);
    `
    document.body.appendChild(this.canvas)
    this.startAnimation()
  }

  unmount(): void {
    this.stopAnimation()
    this.canvas.remove()
  }

  updateRect(rect: BoundingRect): void {
    this.rect = rect
    this.applyPosition()
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private applyPosition(): void {
    const { x, y, width, height } = this.rect
    this.canvas.style.left   = `${x}px`
    this.canvas.style.top    = `${y}px`
    this.canvas.width        = width
    this.canvas.height       = height
    this.canvas.style.width  = `${width}px`
    this.canvas.style.height = `${height}px`
  }

  private startAnimation(): void {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) {
      this.drawDegradedBorder()
      return
    }
    this.rafId = requestAnimationFrame(this.animate)
  }

  private stopAnimation(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  private animate = (timestamp: number): void => {
    // FPS check every 60 frames
    this.frameCount++
    if (this.frameCount % 60 === 0) {
      const fps = 60000 / (timestamp - this.lastFpsCheck)
      this.lastFpsCheck = timestamp
      if (fps < FPS_THRESHOLD && !this.degraded) {
        this.degraded = true
        this.drawDegradedBorder()
        return   // stop rAF loop
      }
    }

    this.t += 0.003   // slow time advance for subtle motion

    const { width: w, height: h } = this.rect
    this.ctx.clearRect(0, 0, w, h)

    for (const blob of this.blobs) {
      this.drawBlob(blob, w, h)
    }

    this.rafId = requestAnimationFrame(this.animate)
  }

  private drawBlob(blob: Blob, w: number, h: number): void {
    // Noise-driven position: blob centre wanders slowly within the canvas
    const nx = noise2d(this.t + blob.xOffset, blob.yOffset) * 0.5 + 0.5   // 0–1
    const ny = noise2d(blob.xOffset, this.t + blob.yOffset) * 0.5 + 0.5   // 0–1
    const ns = noise2d(this.t + blob.sOffset, blob.sOffset) * 0.5 + 0.5   // 0–1

    const cx = nx * w
    const cy = ny * h
    const rx = (0.25 + ns * 0.25) * w   // x-radius: 25–50% of width
    const ry = (0.25 + ns * 0.20) * h   // y-radius: 25–45% of height

    this.ctx.beginPath()
    this.ctx.ellipse(cx, cy, rx, ry, this.t * 0.5, 0, Math.PI * 2)
    this.ctx.fillStyle = blob.color
    this.ctx.fill()
  }

  /** Degraded mode: simple pulsing border for low-fps devices */
  private drawDegradedBorder(): void {
    const { width: w, height: h } = this.rect
    this.ctx.clearRect(0, 0, w, h)
    this.ctx.strokeStyle = 'rgba(26,86,219,0.5)'
    this.ctx.lineWidth = 2
    this.ctx.setLineDash([6, 3])
    this.ctx.strokeRect(2, 2, w - 4, h - 4)
  }
}

export const siriHighlight = new SiriHighlight()
