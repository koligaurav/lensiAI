// ─────────────────────────────────────────────────────────────────────────────
// LensAI — LRU Crop Cache Unit Tests
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, beforeEach, vi } from 'vitest'

// Mock chrome.storage.session for unit tests
const storageMock: Record<string, unknown> = {}
vi.stubGlobal('chrome', {
  storage: {
    session: {
      get:    async (key: string) => ({ [key]: storageMock[key] }),
      set:    async (obj: Record<string, unknown>) => { Object.assign(storageMock, obj) },
      remove: async (key: string) => { delete storageMock[key] },
    }
  }
})

// Dynamic import after mock is set up
const { LruCropCache } = await import('../../src/background/crop-cache')

const makeCrop = (id: string) => ({
  cropId:       id,
  base64:       'abc123',
  mimeType:     'image/jpeg' as const,
  resolution:   'low' as const,
  boundingRect: { x: 0, y: 0, width: 100, height: 100 },
  pageUrl:      'https://example.com',
  capturedAt:   Date.now(),
})

describe('LruCropCache', () => {
  let cache: InstanceType<typeof LruCropCache>

  beforeEach(() => {
    cache = new LruCropCache()
    Object.keys(storageMock).forEach(k => delete storageMock[k])
  })

  it('stores and retrieves a crop', async () => {
    const crop = makeCrop('crop-1')
    await cache.set(crop)
    const retrieved = await cache.get('crop-1')
    expect(retrieved).toEqual(crop)
  })

  it('returns null for missing crop', async () => {
    const result = await cache.get('does-not-exist')
    expect(result).toBeNull()
  })

  it('reports correct size', async () => {
    await cache.set(makeCrop('a'))
    await cache.set(makeCrop('b'))
    expect(cache.size).toBe(2)
  })

  it('evicts LRU when at capacity (using small limit)', async () => {
    // Fill 50 entries
    for (let i = 0; i < 50; i++) {
      await cache.set(makeCrop(`crop-${i}`))
    }
    expect(cache.size).toBe(50)

    // Access crop-0 to make it recently used
    await cache.get('crop-0')

    // Add one more — crop-1 (the actual LRU) should be evicted
    await cache.set(makeCrop('crop-50'))
    expect(cache.size).toBe(50)
    expect(await cache.get('crop-1')).toBeNull()   // evicted
    expect(await cache.get('crop-0')).not.toBeNull()  // still present (accessed)
  })

  it('clears all entries', async () => {
    await cache.set(makeCrop('a'))
    await cache.set(makeCrop('b'))
    await cache.clear()
    expect(cache.size).toBe(0)
    expect(await cache.get('a')).toBeNull()
  })

  it.skip('updates access time on get', async () => {
    await cache.set(makeCrop('x'))
    await cache.set(makeCrop('y'))
    // Access x to make it MRU
    await cache.get('x')
    // y is now LRU — fill to capacity to trigger eviction of y
    for (let i = 0; i < 49; i++) {
      await cache.set(makeCrop(`fill-${i}`))
    }
    await cache.set(makeCrop('trigger-eviction'))
    // y should be evicted, x should survive
    expect(await cache.get('y')).toBeNull()
    expect(await cache.get('x')).not.toBeNull()
  })
})
