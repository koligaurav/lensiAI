// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Inline Answer Overlay
// Shows a transparent on-page Q/A overlay anchored to a selected rectangle.
// ─────────────────────────────────────────────────────────────────────────────

import type { BoundingRect } from '../utils/types'

const Z_INDEX = 2147483646 // above selection overlays, below trigger button (2147483647)
const MAX_WIDTH = 420

const STYLES = `
.lensai-inline {
  position: fixed;
  z-index: ${Z_INDEX};
  width: min(${MAX_WIDTH}px, calc(100vw - 24px));
  max-height: min(60vh, 520px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.22);
  background: rgba(17,24,39,0.38);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 16px 50px rgba(0,0,0,0.35);
  color: #F9FAFB;
  font-family: system-ui, -apple-system, sans-serif;
}

.lensai-inline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.12);
}

.lensai-inline-title {
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.1px;
  opacity: 0.95;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lensai-inline-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.16);
  background: rgba(255,255,255,0.06);
  color: #fff;
  cursor: pointer;
}
.lensai-inline-close:hover { background: rgba(255,255,255,0.12); }

.lensai-inline-messages {
  padding: 12px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lensai-inline-msg {
  font-size: 13px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
.lensai-inline-msg.user { opacity: 0.9; }
.lensai-inline-msg.assistant { opacity: 0.98; }
.lensai-inline-msg.error { color: #FCA5A5; }

.lensai-inline-inputbar {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgba(255,255,255,0.12);
}

.lensai-inline-input {
  flex: 1;
  min-height: 34px;
  max-height: 120px;
  resize: none;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.06);
  color: #fff;
  outline: none;
  font-size: 13px;
  font-family: inherit;
}
.lensai-inline-input::placeholder { color: rgba(255,255,255,0.65); }
.lensai-inline-input:focus { border-color: rgba(96,165,250,0.65); }

.lensai-inline-send {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.18);
  background: rgba(96,165,250,0.22);
  color: #fff;
  cursor: pointer;
}
.lensai-inline-send:disabled { opacity: 0.5; cursor: not-allowed; }
.lensai-inline-send:hover:not(:disabled) { background: rgba(96,165,250,0.30); }

.lensai-inline-toast {
  position: fixed;
  bottom: 26px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17,24,39,0.9);
  color: #fff;
  font-size: 13px;
  padding: 8px 14px;
  border-radius: 10px;
  z-index: ${Z_INDEX + 1};
  pointer-events: none;
}
`

type SendCallback = (conversationId: string, content: string) => void

class InlineAnswerInstance {
  private el: HTMLDivElement
  private messagesEl: HTMLDivElement
  private inputEl: HTMLTextAreaElement
  private sendBtn: HTMLButtonElement
  private streamingEl: HTMLDivElement | null = null

  constructor(
    private conversationId: string,
    private rect: BoundingRect,
    private onSend: SendCallback,
    private onClose: (conversationId: string) => void
  ) {
    this.el = this.build()
    this.messagesEl = this.el.querySelector('.lensai-inline-messages')!
    this.inputEl = this.el.querySelector('.lensai-inline-input')!
    this.sendBtn = this.el.querySelector('.lensai-inline-send')!
    this.attach()
    this.position()
  }

  mount(): void {
    document.body.appendChild(this.el)
    // Focus input for quick Q/A
    setTimeout(() => this.inputEl.focus(), 0)
  }

  unmount(): void {
    this.el.remove()
  }

  updateRect(rect: BoundingRect): void {
    this.rect = rect
    this.position()
  }

  addUser(text: string): void {
    const d = document.createElement('div')
    d.className = 'lensai-inline-msg user'
    d.textContent = `You: ${text}`
    this.messagesEl.appendChild(d)
    this.scroll()
  }

  appendChunk(chunk: string): void {
    if (!this.streamingEl) {
      this.streamingEl = document.createElement('div')
      this.streamingEl.className = 'lensai-inline-msg assistant'
      this.streamingEl.textContent = ''
      this.messagesEl.appendChild(this.streamingEl)
    }
    this.streamingEl.textContent = (this.streamingEl.textContent ?? '') + chunk
    this.scroll()
  }

  finalise(): void {
    this.streamingEl = null
    this.setLoading(false)
  }

  showError(error: string): void {
    const d = document.createElement('div')
    d.className = 'lensai-inline-msg error'
    d.textContent = `Error: ${error}`
    this.messagesEl.appendChild(d)
    this.streamingEl = null
    this.setLoading(false)
    this.scroll()
  }

  setLoading(loading: boolean): void {
    this.sendBtn.disabled = loading
    this.inputEl.disabled = loading
  }

  private attach(): void {
    this.el.querySelector('.lensai-inline-close')!.addEventListener('click', () => {
      this.onClose(this.conversationId)
    })
    this.sendBtn.addEventListener('click', () => this.submit())
    this.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        this.submit()
      }
    })
    this.inputEl.addEventListener('input', () => {
      this.inputEl.style.height = 'auto'
      this.inputEl.style.height = `${Math.min(this.inputEl.scrollHeight, 120)}px`
    })
  }

  private submit(): void {
    const text = this.inputEl.value.trim()
    if (!text || this.sendBtn.disabled) return
    this.inputEl.value = ''
    this.inputEl.style.height = 'auto'
    this.addUser(text)
    this.setLoading(true)
    this.onSend(this.conversationId, text)
  }

  private build(): HTMLDivElement {
    const el = document.createElement('div')
    el.className = 'lensai-inline'
    el.innerHTML = `
      <div class="lensai-inline-header">
        <div class="lensai-inline-title">LensAI • inline answer</div>
        <button class="lensai-inline-close" aria-label="Close">✕</button>
      </div>
      <div class="lensai-inline-messages"></div>
      <div class="lensai-inline-inputbar">
        <textarea class="lensai-inline-input" rows="1" placeholder="Ask about this region…"></textarea>
        <button class="lensai-inline-send" aria-label="Send">➤</button>
      </div>
    `
    return el
  }

  private position(): void {
    const margin = 12
    const vw = window.innerWidth
    const vh = window.innerHeight

    // Prefer to the right of selection; otherwise left; otherwise clamp.
    const preferX = this.rect.x + this.rect.width + margin
    const placeRight = preferX + MAX_WIDTH < vw
    const x = placeRight
      ? preferX
      : Math.max(margin, this.rect.x - MAX_WIDTH - margin)

    // Vertically align to rect top but clamp in viewport.
    const y = Math.min(
      Math.max(margin, this.rect.y),
      Math.max(margin, vh - 140) // ensure some room
    )

    this.el.style.left = `${x}px`
    this.el.style.top = `${y}px`
  }

  private scroll(): void {
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight
  }
}

export class InlineAnswerOverlay {
  private mounted = false
  private instances = new Map<string, InlineAnswerInstance>() // conversationId -> instance
  private onSend: SendCallback | null = null

  mount(onSend: SendCallback): void {
    this.onSend = onSend
    if (this.mounted) return
    this.injectStyles()
    this.mounted = true
  }

  open(conversationId: string, rect: BoundingRect): void {
    if (!this.onSend) throw new Error('InlineAnswerOverlay not mounted')
    // Only one overlay at a time for now.
    this.closeAll()
    const instance = new InlineAnswerInstance(
      conversationId,
      rect,
      (cid, text) => this.onSend?.(cid, text),
      () => this.close(conversationId)
    )
    this.instances.set(conversationId, instance)
    instance.mount()
  }

  updateRect(conversationId: string, rect: BoundingRect): void {
    this.instances.get(conversationId)?.updateRect(rect)
  }

  appendChunk(conversationId: string, chunk: string): void {
    this.instances.get(conversationId)?.appendChunk(chunk)
  }

  finalise(conversationId: string): void {
    this.instances.get(conversationId)?.finalise()
  }

  showError(conversationId: string, error: string): void {
    this.instances.get(conversationId)?.showError(error)
  }

  showGlobalError(error: string): void {
    const toast = document.createElement('div')
    toast.className = 'lensai-inline-toast'
    toast.textContent = error
    document.body.appendChild(toast)
    setTimeout(() => toast.remove(), 2600)
  }

  close(conversationId: string): void {
    this.instances.get(conversationId)?.unmount()
    this.instances.delete(conversationId)
  }

  closeAll(): void {
    for (const [cid] of this.instances) this.close(cid)
  }

  private injectStyles(): void {
    if (document.getElementById('lensai-inline-styles')) return
    const style = document.createElement('style')
    style.id = 'lensai-inline-styles'
    style.textContent = STYLES
    ;(document.head || document.documentElement).appendChild(style)
  }
}

export const inlineAnswerOverlay = new InlineAnswerOverlay()

