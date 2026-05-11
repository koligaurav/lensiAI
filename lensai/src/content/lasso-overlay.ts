// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Rectangle Select Overlay
// Full-viewport overlay that captures click+drag rectangle selection.
// Fires onComplete with the bounding rectangle.
// ─────────────────────────────────────────────────────────────────────────────

import type { BoundingRect } from '../utils/types'

type LassoCallback = (rect: BoundingRect) => void

// Keep the selection overlay below the chat panel (2147483646) and trigger button (2147483647).
const Z_INDEX = 2147483644

const OVERLAY_STYLES = `
#lensai-lasso-overlay {
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX};
  cursor: crosshair;
  background: rgba(0, 0, 0, 0.08);
}

#lensai-lasso-overlay svg {
  width: 100%;
  height: 100%;
}

.lensai-lasso-hint {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17,24,39,0.85);
  color: #fff;
  font-family: system-ui, sans-serif;
  font-size: 13px;
  padding: 6px 14px;
  border-radius: 6px;
  z-index: ${Z_INDEX + 1};
  pointer-events: none;
}
`

export class LassoOverlay {
  private overlay: HTMLDivElement | null = null
  private svg: SVGSVGElement | null = null
  private rectEl: SVGRectElement | null = null
  private hint: HTMLDivElement | null = null
  private start: [number, number] | null = null
  private isDragging = false
  private onComplete: LassoCallback | null = null
  private onCancel: (() => void) | null = null

  mount(onComplete: LassoCallback, onCancel: () => void): void {
    this.onComplete = onComplete
    this.onCancel = onCancel
    this.injectStyles()
    this.createOverlay()
    this.attachEvents()
  }

  unmount(): void {
    this.overlay?.remove()
    this.hint?.remove()
    this.overlay = null
    this.svg = null
    this.rectEl = null
    this.hint = null
    this.start = null
    this.isDragging = false
    document.removeEventListener('keydown', this.handleKeyDown)
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private injectStyles(): void {
    if (document.getElementById('lensai-lasso-styles')) return
    const style = document.createElement('style')
    style.id = 'lensai-lasso-styles'
    style.textContent = OVERLAY_STYLES
    document.head.appendChild(style)
  }

  private createOverlay(): void {
    this.overlay = document.createElement('div')
    this.overlay.id = 'lensai-lasso-overlay'

    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

    // Rectangle selection element
    this.rectEl = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    this.rectEl.setAttribute('fill', 'rgba(255,255,255,0.10)')
    this.rectEl.setAttribute('stroke', '#60A5FA')
    this.rectEl.setAttribute('stroke-width', '2')
    this.rectEl.setAttribute('stroke-dasharray', '6 4')
    this.rectEl.setAttribute('rx', '6')
    this.rectEl.setAttribute('ry', '6')
    this.rectEl.setAttribute('x', '0')
    this.rectEl.setAttribute('y', '0')
    this.rectEl.setAttribute('width', '0')
    this.rectEl.setAttribute('height', '0')

    this.svg.appendChild(this.rectEl)
    this.overlay.appendChild(this.svg)

    // Hint text
    this.hint = document.createElement('div')
    this.hint.className = 'lensai-lasso-hint'
    this.hint.textContent = 'Drag to select a region (Esc to cancel)'

    document.body.appendChild(this.overlay)
    document.body.appendChild(this.hint)
  }

  private attachEvents(): void {
    this.overlay!.addEventListener('mousedown', this.handleMouseDown)
    document.addEventListener('keydown', this.handleKeyDown)
  }

  private handleMouseDown = (e: MouseEvent): void => {
    e.preventDefault()
    e.stopPropagation()

    this.isDragging = true
    this.start = [e.clientX, e.clientY]

    if (this.hint) this.hint.style.display = 'none'

    document.addEventListener('mousemove', this.handleMouseMove)
    document.addEventListener('mouseup', this.handleMouseUp)
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.isDragging || !this.start) return
    this.updateRect(this.start[0], this.start[1], e.clientX, e.clientY)
  }

  private handleMouseUp = (e: MouseEvent): void => {
    if (!this.isDragging || !this.start) return
    this.isDragging = false

    document.removeEventListener('mousemove', this.handleMouseMove)
    document.removeEventListener('mouseup', this.handleMouseUp)

    // Calculate bounding rect
    const x1 = this.start[0]
    const y1 = this.start[1]
    const x2 = e.clientX
    const y2 = e.clientY
    const rect: BoundingRect = {
      x:      Math.min(x1, x2),
      y:      Math.min(y1, y2),
      width:  Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    }

    // Minimum size guard
    if (rect.width < 20 || rect.height < 20) {
      this.resetRect()
      return
    }

    // Brief pause to show the closed selection, then fire callback
    setTimeout(() => {
      this.onComplete?.(rect)
    }, 150)
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      this.isDragging = false
      this.resetRect()
      document.removeEventListener('mousemove', this.handleMouseMove)
      document.removeEventListener('mouseup', this.handleMouseUp)
      this.onCancel?.()
    }
  }

  private updateRect(x1: number, y1: number, x2: number, y2: number): void {
    const x = Math.min(x1, x2)
    const y = Math.min(y1, y2)
    const w = Math.abs(x2 - x1)
    const h = Math.abs(y2 - y1)
    this.rectEl?.setAttribute('x', String(x))
    this.rectEl?.setAttribute('y', String(y))
    this.rectEl?.setAttribute('width', String(w))
    this.rectEl?.setAttribute('height', String(h))
  }

  private resetRect(): void {
    this.start = null
    this.rectEl?.setAttribute('width', '0')
    this.rectEl?.setAttribute('height', '0')
    if (this.hint) this.hint.style.display = 'block'
  }
}

export const lassoOverlay = new LassoOverlay()
