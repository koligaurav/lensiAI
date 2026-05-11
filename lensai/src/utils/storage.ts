// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Storage Helpers
// Thin typed wrappers around chrome.storage.local and chrome.storage.session.
// All reads return typed values with safe defaults.
// ─────────────────────────────────────────────────────────────────────────────

import type { ProviderConfig, Note, Conversation } from './types'

// ── Local storage (persists across browser restarts) ─────────────────────────

export const LocalStorage = {
  async getProviderConfig(): Promise<ProviderConfig | null> {
    try {
      const result = await chrome.storage.local.get('providerConfig')
      return (result['providerConfig'] as ProviderConfig) ?? null
    } catch {
      // Some contexts (notably file:// PDF viewers) can block storage access.
      return null
    }
  },

  async setProviderConfig(config: ProviderConfig): Promise<void> {
    try {
      await chrome.storage.local.set({ providerConfig: config })
    } catch {
      // ignore (storage not available)
    }
  },

  async getButtonY(): Promise<number> {
    try {
      const result = await chrome.storage.local.get('buttonY')
      return (result['buttonY'] as number) ?? 0.5  // default: 50% from top
    } catch {
      return 0.5
    }
  },

  async setButtonY(y: number): Promise<void> {
    try {
      await chrome.storage.local.set({ buttonY: y })
    } catch {
      // ignore (storage not available)
    }
  },

  async hasProviderConfig(): Promise<boolean> {
    const config = await LocalStorage.getProviderConfig()
    return config !== null && config.apiKey.length > 0
  },
}

// ── Session storage (cleared when browser closes) ────────────────────────────

export const SessionStorage = {
  async getNotes(pageUrl: string): Promise<Note[]> {
    try {
      const result = await chrome.storage.session.get('notes')
      const all = (result['notes'] as Note[]) ?? []
      return all.filter(n => n.pageUrl === pageUrl)
    } catch {
      return []
    }
  },

  async getAllNotes(): Promise<Note[]> {
    try {
      const result = await chrome.storage.session.get('notes')
      return (result['notes'] as Note[]) ?? []
    } catch {
      return []
    }
  },

  async addNote(note: Note): Promise<void> {
    try {
      const all = await SessionStorage.getAllNotes()
      await chrome.storage.session.set({ notes: [...all, note] })
    } catch {
      // ignore
    }
  },

  async getConversation(id: string): Promise<Conversation | null> {
    try {
      const result = await chrome.storage.session.get('conversations')
      const all = (result['conversations'] as Record<string, Conversation>) ?? {}
      return all[id] ?? null
    } catch {
      return null
    }
  },

  async getAllConversations(): Promise<Record<string, Conversation>> {
    try {
      const result = await chrome.storage.session.get('conversations')
      return (result['conversations'] as Record<string, Conversation>) ?? {}
    } catch {
      return {}
    }
  },

  async saveConversation(conversation: Conversation): Promise<void> {
    try {
      const all = await SessionStorage.getAllConversations()
      await chrome.storage.session.set({
        conversations: { ...all, [conversation.id]: conversation }
      })
    } catch {
      // ignore
    }
  },

  async updateConversation(id: string, updates: Partial<Conversation>): Promise<void> {
    const existing = await SessionStorage.getConversation(id)
    if (!existing) return
    await SessionStorage.saveConversation({ ...existing, ...updates })
  },
}
