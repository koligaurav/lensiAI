// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Chat Panel Manager
// Creates, mounts, and manages the lifecycle of chat panels.
// Pure vanilla TypeScript DOM — no Preact dependency in content scripts.
// Panels stack horizontally from the right edge of the viewport.
// ─────────────────────────────────────────────────────────────────────────────

import type { ChatMessage, Panel } from '../utils/types'
import { generateId } from '../utils/hash'

const PANEL_WIDTH  = 380
const PANEL_GAP    = 12
const MAX_PANELS   = 3
// Keep the chat UI above selection overlays, but below the trigger button (2147483647).
const Z_INDEX      = 2147483646
const SLIDE_DURATION_MS = 300

const PANEL_STYLES = `
.lensai-panel {
  position: fixed;
  top: 0;
  width: ${PANEL_WIDTH}px;
  height: 100vh;
  background: #ffffff;
  border-left: 1px solid #E5E7EB;
  box-shadow: -4px 0 24px rgba(0,0,0,0.08);
  display: flex;
  flex-direction: column;
  z-index: ${Z_INDEX};
  font-family: system-ui, -apple-system, sans-serif;
  transition: right ${SLIDE_DURATION_MS}ms ease-out, opacity ${SLIDE_DURATION_MS}ms ease-out;
  overflow: hidden;
}

.lensai-panel.entering { right: -${PANEL_WIDTH}px; opacity: 0; }
.lensai-panel.open     { opacity: 1; }
.lensai-panel.closing  { opacity: 0; }

@media (prefers-color-scheme: dark) {
  .lensai-panel { background: #1F2937; border-left-color: #374151; }
}

.lensai-panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid #E5E7EB;
  min-height: 52px;
  flex-shrink: 0;
}

.lensai-panel-thumbnail {
  width: auto;
  height: 36px;
  border-radius: 4px;
  object-fit: contain;
  border: 1px solid #E5E7EB;
  flex-shrink: 0;
}

.lensai-panel-title {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lensai-panel-close {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 4px;
  background: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6B7280;
  font-size: 16px;
  flex-shrink: 0;
}
.lensai-panel-close:hover { background: #F3F4F6; color: #111827; }

.lensai-breadcrumb {
  font-size: 11px;
  color: #9CA3AF;
  padding: 4px 12px;
  border-bottom: 1px solid #F3F4F6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex-shrink: 0;
}

.lensai-messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lensai-message {
  max-width: 90%;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.5;
  word-break: break-word;
}

.lensai-message.user {
  align-self: flex-end;
  background: #EFF6FF;
  color: #1D4ED8;
  border-bottom-right-radius: 2px;
}

.lensai-message.assistant {
  align-self: flex-start;
  background: #F9FAFB;
  color: #111827;
  border-bottom-left-radius: 2px;
  border: 1px solid #E5E7EB;
  white-space: pre-wrap;
}

.lensai-message.assistant.streaming::after {
  content: '▊';
  animation: lensai-blink 0.8s step-end infinite;
}

@keyframes lensai-blink {
  50% { opacity: 0; }
}

.lensai-typing-indicator {
  align-self: flex-start;
  padding: 10px 14px;
  background: #F9FAFB;
  border-radius: 10px;
  border: 1px solid #E5E7EB;
  display: flex;
  gap: 4px;
  align-items: center;
}

.lensai-typing-dot {
  width: 6px;
  height: 6px;
  background: #9CA3AF;
  border-radius: 50%;
  animation: lensai-typing 1.2s ease-in-out infinite;
}
.lensai-typing-dot:nth-child(2) { animation-delay: 0.2s; }
.lensai-typing-dot:nth-child(3) { animation-delay: 0.4s; }

@keyframes lensai-typing {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.6; }
  30%            { transform: translateY(-4px); opacity: 1; }
}

.lensai-input-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid #E5E7EB;
  flex-shrink: 0;
}

.lensai-input {
  flex: 1;
  border: 1px solid #D1D5DB;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  font-family: inherit;
  resize: none;
  outline: none;
  min-height: 36px;
  max-height: 120px;
  overflow-y: auto;
  line-height: 1.4;
  color: #111827;
  background: #fff;
}
.lensai-input:focus { border-color: #1A56DB; }
.lensai-input::placeholder { color: #9CA3AF; }

.lensai-send-btn {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 6px;
  background: #1A56DB;
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
  transition: background 0.15s;
}
.lensai-send-btn:hover   { background: #1E40AF; }
.lensai-send-btn:disabled { background: #D1D5DB; cursor: not-allowed; }

.lensai-toast {
  position: fixed;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17,24,39,0.9);
  color: #fff;
  font-size: 13px;
  font-family: system-ui, sans-serif;
  padding: 8px 16px;
  border-radius: 6px;
  z-index: ${Z_INDEX + 1};
  pointer-events: none;
  animation: lensai-toast-in 0.2s ease-out;
}

@keyframes lensai-toast-in {
  from { opacity: 0; transform: translateX(-50%) translateY(8px); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0); }
}
`

type SendCallback   = (panelId: string, content: string) => void
type CloseCallback  = (panelId: string) => void

export class ChatPanelManager {
  private panels: Map<string, PanelInstance> = new Map()
  private onSend:  SendCallback  | null = null
  private onClose: CloseCallback | null = null

  mount(onSend: SendCallback, onClose: CloseCallback): void {
    this.onSend  = onSend
    this.onClose = onClose
    this.injectStyles()
  }

  canOpenPanel(): boolean {
    return this.panels.size < MAX_PANELS
  }

  openPanel(panel: Panel, thumbnailBase64: string, breadcrumb: string): PanelInstance {
    if (!this.canOpenPanel()) {
      this.showToast('Close a panel to open a new one')
      throw new Error('Max panel depth reached')
    }

    const right  = this.computeRightOffset()
    const instance = new PanelInstance(panel, thumbnailBase64, breadcrumb, right, {
      onSend:  (content) => this.onSend?.(panel.id, content),
      onClose: () => this.closePanel(panel.id),
    })

    instance.mount()
    this.panels.set(panel.id, instance)
    return instance
  }

  closePanel(panelId: string): void {
    const instance = this.panels.get(panelId)
    if (!instance) return
    instance.close(() => {
      this.panels.delete(panelId)
      this.onClose?.(panelId)
      this.realignPanels()
    })
  }

  appendChunk(panelId: string, chunk: string): void {
    this.panels.get(panelId)?.appendStreamChunk(chunk)
  }

  finaliseMessage(panelId: string): void {
    this.panels.get(panelId)?.finaliseStreamMessage()
  }

  showError(panelId: string, error: string): void {
    this.panels.get(panelId)?.showErrorMessage(error)
  }

  // Show a global error notification (when no panel is open)
  showGlobalError(error: string): void {
    this.showToast(`⚠️ Error: ${error}`)
  }

  setLoading(panelId: string, loading: boolean): void {
    this.panels.get(panelId)?.setLoading(loading)
  }

  showNoteCreated(panelId: string): void {
    this.showToast('Note saved')
  }

  private computeRightOffset(): number {
    if (this.panels.size === 0) return 0
    return this.panels.size * (PANEL_WIDTH + PANEL_GAP)
  }

  private realignPanels(): void {
    let offset = 0
    for (const instance of this.panels.values()) {
      instance.setRight(offset)
      offset += PANEL_WIDTH + PANEL_GAP
    }
  }

  private injectStyles(): void {
    if (document.getElementById('lensai-panel-styles')) return
    const style = document.createElement('style')
    style.id = 'lensai-panel-styles'
    style.textContent = PANEL_STYLES
    document.head.appendChild(style)
  }

  private showToast(message: string): void {
    const toast = document.createElement('div')
    toast.className = 'lensai-toast'
    toast.textContent = message
    document.body.appendChild(toast)
    setTimeout(() => toast.remove(), 2500)
  }
}

// ── PanelInstance — manages a single panel's DOM ──────────────────────────────

export class PanelInstance {
  private el: HTMLDivElement
  private messagesEl: HTMLDivElement
  private inputEl: HTMLTextAreaElement
  private sendBtn: HTMLButtonElement
  private streamingEl: HTMLDivElement | null = null
  private typingIndicator: HTMLDivElement | null = null

  constructor(
    private panel: Panel,
    thumbnailBase64: string,
    breadcrumb: string,
    rightOffset: number,
    private callbacks: { onSend: (c: string) => void; onClose: () => void }
  ) {
    this.el = this.buildDOM(thumbnailBase64, breadcrumb, rightOffset)
    this.messagesEl = this.el.querySelector('.lensai-messages')!
    this.inputEl    = this.el.querySelector('.lensai-input')!
    this.sendBtn    = this.el.querySelector('.lensai-send-btn')!
    this.attachInputEvents()
  }

  mount(): void {
    document.body.appendChild(this.el)
    // Trigger slide-in animation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.el.style.right = `${parseInt(this.el.style.right)}px`
        this.el.classList.remove('entering')
        this.el.classList.add('open')
      })
    })
  }

  close(onDone: () => void): void {
    this.el.classList.add('closing')
    setTimeout(() => {
      this.el.remove()
      onDone()
    }, SLIDE_DURATION_MS)
  }

  setRight(offset: number): void {
    this.el.style.right = `${offset}px`
  }

  addUserMessage(content: string): void {
    const msg = document.createElement('div')
    msg.className = 'lensai-message user'
    msg.textContent = content
    this.messagesEl.appendChild(msg)
    this.scrollToBottom()
  }

  showTypingIndicator(): void {
    this.typingIndicator = document.createElement('div')
    this.typingIndicator.className = 'lensai-typing-indicator'
    this.typingIndicator.innerHTML = `
      <div class="lensai-typing-dot"></div>
      <div class="lensai-typing-dot"></div>
      <div class="lensai-typing-dot"></div>
    `
    this.messagesEl.appendChild(this.typingIndicator)
    this.scrollToBottom()
  }

  hideTypingIndicator(): void {
    this.typingIndicator?.remove()
    this.typingIndicator = null
  }

  appendStreamChunk(chunk: string): void {
    if (!this.streamingEl) {
      this.hideTypingIndicator()
      this.streamingEl = document.createElement('div')
      this.streamingEl.className = 'lensai-message assistant streaming'
      this.messagesEl.appendChild(this.streamingEl)
    }
    this.streamingEl.textContent = (this.streamingEl.textContent ?? '') + chunk
    this.scrollToBottom()
  }

  finaliseStreamMessage(): void {
    this.streamingEl?.classList.remove('streaming')
    this.streamingEl = null
    this.setLoading(false)
  }

  showErrorMessage(error: string): void {
    this.hideTypingIndicator()
    const msg = document.createElement('div')
    msg.className = 'lensai-message assistant'
    msg.style.color = '#DC2626'
    msg.textContent = `Error: ${error}`
    this.messagesEl.appendChild(msg)
    this.scrollToBottom()
    this.setLoading(false)
  }

  setLoading(loading: boolean): void {
    this.sendBtn.disabled = loading
    this.inputEl.disabled = loading
    if (loading) this.showTypingIndicator()
  }

  // ── Private ───────────────────────────────────────────────────────────────────

  private buildDOM(thumbnailBase64: string, breadcrumb: string, rightOffset: number): HTMLDivElement {
    const el = document.createElement('div')
    el.className = 'lensai-panel entering'
    el.dataset['panelId'] = this.panel.id
    el.style.right = `${rightOffset}px`

    const title = this.panel.depth === 0 ? 'Region analysis' :
                  this.panel.depth === 1 ? 'Sub-region analysis' : 'Detail analysis'

    el.innerHTML = `
      <div class="lensai-panel-header">
        <img class="lensai-panel-thumbnail"
             src="data:image/jpeg;base64,${thumbnailBase64}"
             alt="Selected region" />
        <span class="lensai-panel-title">${title}</span>
        <button class="lensai-panel-close" aria-label="Close panel">✕</button>
      </div>
      ${breadcrumb ? `<div class="lensai-breadcrumb">${breadcrumb}</div>` : ''}
      <div class="lensai-messages"></div>
      <div class="lensai-input-bar">
        <textarea class="lensai-input"
                  placeholder="Ask about this region…"
                  rows="1"
                  aria-label="Message input"></textarea>
        <button class="lensai-send-btn" aria-label="Send">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M1 7h12M7 1l6 6-6 6" stroke="currentColor" stroke-width="1.5"
                  stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    `

    el.querySelector('.lensai-panel-close')!.addEventListener('click', () => {
      this.callbacks.onClose()
    })

    return el
  }

  private attachInputEvents(): void {
    this.sendBtn.addEventListener('click', () => this.submitMessage())
    this.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        this.submitMessage()
      }
    })
    this.inputEl.addEventListener('input', () => {
      this.inputEl.style.height = 'auto'
      this.inputEl.style.height = `${Math.min(this.inputEl.scrollHeight, 120)}px`
    })
  }

  private submitMessage(): void {
    const content = this.inputEl.value.trim()
    if (!content || this.sendBtn.disabled) return
    this.inputEl.value = ''
    this.inputEl.style.height = 'auto'
    this.addUserMessage(content)
    this.setLoading(true)
    this.callbacks.onSend(content)
  }

  private scrollToBottom(): void {
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight
  }
}

export const chatPanelManager = new ChatPanelManager()
