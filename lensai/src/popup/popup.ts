// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Extension Popup
// Two views: ModelSelector (first run / settings) and NotesViewer.
// Pure vanilla TypeScript — no Preact needed for this small surface.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProviderConfig, AIProvider, Note } from '../utils/types'
import { LocalStorage, SessionStorage } from '../utils/storage'

const PROVIDERS: { id: AIProvider; name: string; models: string[] }[] = [
  {
    id:     'claude',
    name:   'Claude (Anthropic)',
    models: ['claude-sonnet-4-5-20251101', 'claude-opus-4-5-20251101'],
  },
  {
    id:     'openai',
    name:   'ChatGPT (OpenAI)',
    models: ['gpt-4o', 'gpt-4-turbo'],
  },
  {
    id:     'gemini',
    name:   'Gemini (Google)',
    models: ['gemini-1.5-pro', 'gemini-2.0-flash'],
  },
  {
    id:     'grok',
    name:   'Grok (xAI)',
    models: ['grok-2', 'grok-vision-beta'],
  },
  {
    id:     'mock',
    name:   'Mock (no API key)',
    models: ['mock'],
  },
  {
    id:     'ollama',
    name:   'Local (Ollama)',
    // Common defaults; you can type a different model name in the API Key box (see below).
    models: ['llama3.1', 'qwen2.5', 'llava'],
  },
  {
    id:     'huggingface',
    name:   'Hugging Face (Vision)',
    // VQA models that are relatively lightweight / commonly available.
    models: [
      'dandelin/vilt-b32-finetuned-vqa',
      'Salesforce/blip-vqa-base',
      'Salesforce/blip2-opt-2.7b',
    ],
  },
]

const STYLES = `
  :root {
    --blue: #1A56DB;
    --blue-light: #EFF6FF;
    --gray: #6B7280;
    --gray-light: #F9FAFB;
    --border: #E5E7EB;
    --dark: #111827;
  }

  .popup-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
  }

  .popup-logo {
    font-size: 18px;
    font-weight: 700;
    color: var(--blue);
    letter-spacing: -0.5px;
  }

  .popup-tabs {
    display: flex;
    border-bottom: 1px solid var(--border);
  }

  .tab-btn {
    flex: 1;
    padding: 10px;
    border: none;
    background: none;
    font-size: 13px;
    font-weight: 500;
    color: var(--gray);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }
  .tab-btn.active {
    color: var(--blue);
    border-bottom-color: var(--blue);
  }

  .tab-content { padding: 16px; }

  /* Model Selector */
  .provider-card {
    border: 1.5px solid var(--border);
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 10px;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  .provider-card:hover    { border-color: var(--blue); background: var(--blue-light); }
  .provider-card.selected { border-color: var(--blue); background: var(--blue-light); }

  .provider-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--dark);
    margin-bottom: 8px;
  }

  .field-label {
    font-size: 11px;
    color: var(--gray);
    margin-bottom: 4px;
    display: block;
  }

  .field-select, .field-input {
    width: 100%;
    padding: 6px 8px;
    border: 1px solid var(--border);
    border-radius: 6px;
    font-size: 12px;
    color: var(--dark);
    background: #fff;
    margin-bottom: 6px;
    outline: none;
  }
  .field-select:focus, .field-input:focus { border-color: var(--blue); }
  .field-input[type="password"] { letter-spacing: 2px; }

  .save-btn {
    width: 100%;
    padding: 10px;
    background: var(--blue);
    color: #fff;
    border: none;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    margin-top: 4px;
    transition: background 0.15s;
  }
  .save-btn:hover    { background: #1E40AF; }
  .save-btn:disabled { background: var(--border); cursor: not-allowed; }

  .save-status {
    font-size: 12px;
    color: #15803D;
    text-align: center;
    margin-top: 6px;
    min-height: 18px;
  }

  /* Notes */
  .notes-empty {
    text-align: center;
    padding: 40px 20px;
    color: var(--gray);
    font-size: 13px;
  }

  .note-card {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    margin-bottom: 8px;
  }

  .note-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--dark);
    margin-bottom: 4px;
  }

  .note-finding {
    font-size: 12px;
    color: #374151;
    padding: 2px 0;
    display: flex;
    gap: 6px;
  }
  .note-finding::before { content: "•"; color: var(--blue); flex-shrink: 0; }

  .note-meta {
    font-size: 11px;
    color: var(--gray);
    margin-top: 6px;
  }

  .notes-url {
    font-size: 11px;
    color: var(--gray);
    padding: 8px 16px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`

class PopupApp {
  private activeTab: 'settings' | 'notes' = 'settings'
  private selectedProvider: AIProvider = 'claude'
  private config: ProviderConfig | null = null
  private notes: Note[] = []

  async init(): Promise<void> {
    this.injectStyles()
    this.config = await LocalStorage.getProviderConfig()
    if (this.config) {
      this.selectedProvider = this.config.provider
      this.activeTab = 'notes'
    }

    // Get notes for current tab's URL
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tab?.url) {
      this.notes = await SessionStorage.getNotes(tab.url)
    }

    this.render(tab?.url ?? '')
  }

  private injectStyles(): void {
    const style = document.createElement('style')
    style.textContent = STYLES
    document.head.appendChild(style)
  }

  private render(pageUrl: string): void {
    const app = document.getElementById('app')!
    app.innerHTML = ''

    // Header
    const header = document.createElement('div')
    header.className = 'popup-header'
    header.innerHTML = `
      <span class="popup-logo">LensAI</span>
      <span style="font-size:11px;color:#9CA3AF">v0.1.0</span>
    `
    app.appendChild(header)

    // URL bar
    if (pageUrl) {
      const urlBar = document.createElement('div')
      urlBar.className = 'notes-url'
      urlBar.textContent = pageUrl
      app.appendChild(urlBar)
    }

    // Tabs
    const tabs = document.createElement('div')
    tabs.className = 'popup-tabs'
    tabs.innerHTML = `
      <button class="tab-btn ${this.activeTab === 'settings' ? 'active' : ''}"
              data-tab="settings">Settings</button>
      <button class="tab-btn ${this.activeTab === 'notes' ? 'active' : ''}"
              data-tab="notes">Notes (${this.notes.length})</button>
    `
    tabs.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.activeTab = (btn as HTMLButtonElement).dataset['tab'] as 'settings' | 'notes'
        this.render(pageUrl)
      })
    })
    app.appendChild(tabs)

    // Tab content
    const content = document.createElement('div')
    content.className = 'tab-content'
    if (this.activeTab === 'settings') {
      content.appendChild(this.renderSettings())
    } else {
      content.appendChild(this.renderNotes())
    }
    app.appendChild(content)
  }

  private renderSettings(): HTMLElement {
    const container = document.createElement('div')

    PROVIDERS.forEach(provider => {
      const card = document.createElement('div')
      card.className = `provider-card ${this.selectedProvider === provider.id ? 'selected' : ''}`

      const savedModel = this.config?.provider === provider.id ? this.config.model : provider.models[0]!
      const savedKey   = this.config?.provider === provider.id ? this.config.apiKey : ''

      card.innerHTML = `
        <div class="provider-name">${provider.name}</div>
        <label class="field-label">Model</label>
        <select class="field-select" data-field="model">
          ${provider.models.map(m => `<option value="${m}" ${m === savedModel ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <label class="field-label">${provider.id === 'ollama' ? 'API Key (not needed)' : 'API Key'}</label>
        <input class="field-input"
               type="password"
               placeholder="${provider.id === 'ollama' ? 'Not required for local Ollama' : 'Paste your API key…'}"
               data-field="key"
               value="${savedKey}" />
      `

      card.addEventListener('click', () => {
        this.selectedProvider = provider.id
        document.querySelectorAll('.provider-card').forEach(c => c.classList.remove('selected'))
        card.classList.add('selected')
      })

      container.appendChild(card)
    })

    const saveBtn = document.createElement('button')
    saveBtn.className = 'save-btn'
    saveBtn.textContent = 'Save & activate'

    const status = document.createElement('div')
    status.className = 'save-status'

    saveBtn.addEventListener('click', async () => {
      const cards = document.querySelectorAll('.provider-card')
      let selectedCard: Element | null = null
      let selectedProviderDef = PROVIDERS[0]!

      PROVIDERS.forEach((p, i) => {
        if (p.id === this.selectedProvider) {
          selectedCard = cards[i]!
          selectedProviderDef = p
        }
      })

      if (!selectedCard) return

      const model  = (selectedCard.querySelector('[data-field="model"]') as HTMLSelectElement).value
      const apiKey = (selectedCard.querySelector('[data-field="key"]')   as HTMLInputElement).value.trim()

      if (this.selectedProvider !== 'mock' && this.selectedProvider !== 'ollama' && !apiKey) {
        status.textContent = 'Please enter an API key'
        status.style.color = '#DC2626'
        return
      }

      // Lightweight key sanity-checks to avoid confusing provider auth errors.
      // (We don't validate length/format beyond a prefix to prevent false negatives.)
      if (this.selectedProvider === 'grok' && !apiKey.startsWith('xai-')) {
        status.textContent = 'xAI keys should start with "xai-". Please create/copy your key from the xAI console.'
        status.style.color = '#DC2626'
        return
      }

      if (this.selectedProvider === 'huggingface' && !apiKey.startsWith('hf_')) {
        status.textContent = 'Hugging Face access tokens usually start with "hf_". Create one in Hugging Face settings → Access Tokens.'
        status.style.color = '#DC2626'
        return
      }

      saveBtn.disabled = true
      saveBtn.textContent = 'Saving…'

      const config: ProviderConfig = {
        provider: this.selectedProvider,
        model:    model as ProviderConfig['model'],
        apiKey: (this.selectedProvider === 'mock' || this.selectedProvider === 'ollama') ? '' : apiKey,
      }

      await LocalStorage.setProviderConfig(config)
      this.config = config

      // Notify active tabs
      const tabs = await chrome.tabs.query({})
      for (const tab of tabs) {
        if (tab.id) {
          chrome.tabs.sendMessage(tab.id, { type: 'PROVIDER_UPDATED', config }).catch(() => {})
        }
      }

      saveBtn.disabled = false
      saveBtn.textContent = 'Save & activate'
      status.textContent = 'Saved!'
      status.style.color = '#15803D'
      setTimeout(() => { status.textContent = '' }, 2000)
    })

    container.appendChild(saveBtn)
    container.appendChild(status)
    return container
  }

  private renderNotes(): HTMLElement {
    const container = document.createElement('div')

    if (this.notes.length === 0) {
      container.innerHTML = `
        <div class="notes-empty">
          No notes yet for this page.<br/>
          Use LensAI to explore regions and notes will appear here.
        </div>
      `
      return container
    }

    this.notes.slice().reverse().forEach(note => {
      const card = document.createElement('div')
      card.className = 'note-card'
      card.innerHTML = `
        <div class="note-title">${this.escapeHtml(note.title)}</div>
        ${note.findings.map(f => `
          <div class="note-finding">${this.escapeHtml(f)}</div>
        `).join('')}
        <div class="note-meta">${new Date(note.createdAt).toLocaleTimeString()}</div>
      `
      container.appendChild(card)
    })

    return container
  }

  private escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
}

const app = new PopupApp()
app.init().catch(console.error)
