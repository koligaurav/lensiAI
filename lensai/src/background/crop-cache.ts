// ─────────────────────────────────────────────────────────────────────────────
// LensAI — LRU Crop Cache
// Stores up to MAX_SIZE crops in memory, evicting the least-recently-used
// entry when the limit is reached.
// Persisted to chrome.storage.session so it survives service worker restarts.
// ─────────────────────────────────────────────────────────────────────────────

import type { Crop, CacheEntry } from '../utils/types'

const MAX_SIZE = 50
const STORAGE_KEY = 'cropCache'

export class LruCropCache {
  private cache: Map<string, CacheEntry> = new Map()
  private loaded = false

  // ── Persistence ─────────────────────────────────────────────────────────────

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return
    try {
      const result = await chrome.storage.session.get(STORAGE_KEY)
      const raw = result[STORAGE_KEY] as Array<[string, CacheEntry]> | undefined
      if (raw) {
        this.cache = new Map(raw)
      }
    } catch {
      // session storage may not be available in all contexts — silent fail
    }
    this.loaded = true
  }

  private async persist(): Promise<void> {
    try {
      await chrome.storage.session.set({
        [STORAGE_KEY]: Array.from(this.cache.entries())
      })
    } catch {
      // silent fail — cache miss on next load is acceptable
    }
  }

  // ── Public API ───────────────────────────────────────────────────────────────

  async get(cropId: string): Promise<Crop | null> {
    await this.ensureLoaded()
    const entry = this.cache.get(cropId)
    if (!entry) return null

    // Update access time and move to end (most recently used)
    entry.accessedAt = Date.now()
    this.cache.delete(cropId)
    this.cache.set(cropId, entry)

    return entry.crop
  }

  async set(crop: Crop): Promise<void> {
    await this.ensureLoaded()

    // If already present, refresh position
    if (this.cache.has(crop.cropId)) {
      this.cache.delete(crop.cropId)
    }

    // Evict LRU if at capacity
    if (this.cache.size >= MAX_SIZE) {
      const lruKey = this.cache.keys().next().value
      if (lruKey) this.cache.delete(lruKey)
    }

    this.cache.set(crop.cropId, { crop, accessedAt: Date.now() })
    await this.persist()
  }

  async has(cropId: string): Promise<boolean> {
    await this.ensureLoaded()
    return this.cache.has(cropId)
  }

  async delete(cropId: string): Promise<void> {
    await this.ensureLoaded()
    this.cache.delete(cropId)
    await this.persist()
  }

  async clear(): Promise<void> {
    this.cache.clear()
    await chrome.storage.session.remove(STORAGE_KEY)
  }

  get size(): number {
    return this.cache.size
  }

  /** Returns all cropIds currently in the cache (LRU → MRU order) */
  keys(): string[] {
    return Array.from(this.cache.keys())
  }
}

// Singleton — one cache per service worker instance
export const cropCache = new LruCropCache()
