// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Sidebar Trigger Button
// Injects the floating circular button into the page.
// Manages active/inactive state and persists Y position.
// ─────────────────────────────────────────────────────────────────────────────

import { LocalStorage } from '../utils/storage'

type ButtonState = 'inactive' | 'armed'

type StateChangeCallback = (state: ButtonState) => void

const BUTTON_ID = 'lensai-trigger'
const Z_INDEX   = 2147483647

const STYLES = `
#${BUTTON_ID} {
  position: fixed;
  left: 12px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: ${Z_INDEX};
  transition: background 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
  user-select: none;
  outline: none;
}

#${BUTTON_ID}.inactive {
  background: #22C55E;
  box-shadow: 0 4px 12px rgba(34,197,94,0.4);
}

#${BUTTON_ID}.armed {
  background: #EF4444;
  box-shadow: 0 4px 12px rgba(239,68,68,0.4);
  animation: lensai-pulse 1.2s ease-out infinite;
}

#${BUTTON_ID}:hover {
  transform: scale(1.08);
}

#${BUTTON_ID}:active {
  transform: scale(0.95);
}

@keyframes lensai-pulse {
  0%   { box-shadow: 0 0 0 0 rgba(239,68,68,0.5); }
  70%  { box-shadow: 0 0 0 10px rgba(239,68,68,0); }
  100% { box-shadow: 0 0 0 0 rgba(239,68,68,0); }
}

#lensai-tooltip {
  position: fixed;
  left: 64px;
  background: rgba(17,24,39,0.9);
  color: #fff;
  font-family: system-ui, sans-serif;
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 4px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s;
  z-index: ${Z_INDEX};
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  #${BUTTON_ID}.armed {
    animation: none;
  }
}
`

// SVG lens/aperture icon
const ICON_SVG = `
<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="11" cy="11" r="8.5" stroke="white" stroke-width="1.5"/>
  <circle cx="11" cy="11" r="4" stroke="white" stroke-width="1.5"/>
  <line x1="11" y1="2" x2="11" y2="5" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="11" y1="17" x2="11" y2="20" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="2" y1="11" x2="5" y2="11" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="17" y1="11" x2="20" y2="11" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
</svg>
`

export class SidebarButton {
  private button: HTMLButtonElement | null = null
  private tooltip: HTMLDivElement | null = null
  private state: ButtonState = 'inactive'
  private onStateChange: StateChangeCallback | null = null
  private isDragging = false
  private dragStartY = 0
  private buttonStartY = 0

  async mount(onStateChange: StateChangeCallback): Promise<void> {
    this.onStateChange = onStateChange
    this.injectStyles()
    await this.createButton()
  }

  unmount(): void {
    this.button?.remove()
    this.tooltip?.remove()
    this.button = null
    this.tooltip = null
  }

  getState(): ButtonState {
    return this.state
  }

  setState(state: ButtonState): void {
    this.state = state
    if (!this.button) return
    this.button.className = state
    this.tooltip!.textContent = state === 'inactive' ? 'Activate LensAI' : 'Deactivate (Shift+drag to select)'
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private injectStyles(): void {
    if (document.getElementById('lensai-styles')) return
    const style = document.createElement('style')
    style.id = 'lensai-styles'
    style.textContent = STYLES
    
    // Try to append to head, fallback to body if head doesn't exist
    const target = document.head || document.documentElement
    if (target) {
      target.appendChild(style)
    } else {
      throw new Error('Cannot inject styles: no document.head or documentElement')
    }
  }

  private async createButton(): Promise<void> {
    // Check if we can access DOM (PDFs may not have proper body)
    if (!document.body) {
      throw new Error('Cannot create button: document.body is not accessible (may be PDF or special page)')
    }

    this.button = document.createElement('button')
    this.button.id = BUTTON_ID
    this.button.className = 'inactive'
    this.button.setAttribute('aria-label', 'Activate LensAI')
    this.button.innerHTML = ICON_SVG

    this.tooltip = document.createElement('div')
    this.tooltip.id = 'lensai-tooltip'
    this.tooltip.textContent = 'Activate LensAI'

    // Position button
    let yFraction = 0.5
    try {
      yFraction = await LocalStorage.getButtonY()
    } catch {
      // Storage may be blocked in some contexts (file:// PDF viewers). Use default.
    }
    const top = Math.round(yFraction * window.innerHeight)
    this.button.style.top = `${top}px`
    this.tooltip.style.top = `${top + 10}px`

    // Events
    this.button.addEventListener('click', this.handleClick)
    this.button.addEventListener('mouseenter', this.handleMouseEnter)
    this.button.addEventListener('mouseleave', this.handleMouseLeave)
    this.button.addEventListener('mousedown', this.handleDragStart)

    try {
      document.body.appendChild(this.button)
      document.body.appendChild(this.tooltip)
    } catch (error) {
      throw new Error(`Failed to append button to DOM: ${error}`)
    }
  }

  private handleClick = (e: MouseEvent): void => {
    if (this.isDragging) return
    e.stopPropagation()
    const newState: ButtonState = this.state === 'inactive' ? 'armed' : 'inactive'
    this.setState(newState)
    this.onStateChange?.(newState)
  }

  private handleMouseEnter = (): void => {
    if (!this.button || !this.tooltip) return
    this.tooltip.style.opacity = '1'
    this.tooltip.style.top = `${parseInt(this.button.style.top) + 10}px`
  }

  private handleMouseLeave = (): void => {
    if (this.tooltip) this.tooltip.style.opacity = '0'
  }

  private handleDragStart = (e: MouseEvent): void => {
    if (!this.button) return
    this.isDragging = false
    this.dragStartY = e.clientY
    this.buttonStartY = parseInt(this.button.style.top)

    const handleDragMove = (e: MouseEvent): void => {
      const delta = e.clientY - this.dragStartY
      if (Math.abs(delta) > 4) this.isDragging = true
      if (!this.isDragging || !this.button) return

      const newTop = Math.max(0, Math.min(window.innerHeight - 44, this.buttonStartY + delta))
      this.button.style.top = `${newTop}px`
      if (this.tooltip) this.tooltip.style.top = `${newTop + 10}px`
    }

    const handleDragEnd = async (): Promise<void> => {
      document.removeEventListener('mousemove', handleDragMove)
      document.removeEventListener('mouseup', handleDragEnd)
      if (this.isDragging && this.button) {
        const yFraction = parseInt(this.button.style.top) / window.innerHeight
        try {
          await LocalStorage.setButtonY(yFraction)
        } catch {
          // ignore (storage not available)
        }
      }
      setTimeout(() => { this.isDragging = false }, 50)
    }

    document.addEventListener('mousemove', handleDragMove)
    document.addEventListener('mouseup', handleDragEnd)
  }
}

export const sidebarButton = new SidebarButton()
