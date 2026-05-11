// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Hash Utility Unit Tests
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect } from 'vitest'
import { sha256, makeCropId, generateId } from '../../src/utils/hash'

describe('sha256', () => {
  it('returns a 16-character hex string', async () => {
    const hash = await sha256('hello world')
    expect(hash).toHaveLength(16)
    expect(hash).toMatch(/^[0-9a-f]+$/)
  })

  it('is deterministic — same input same output', async () => {
    const a = await sha256('lensai')
    const b = await sha256('lensai')
    expect(a).toBe(b)
  })

  it('produces different hashes for different inputs', async () => {
    const a = await sha256('input-a')
    const b = await sha256('input-b')
    expect(a).not.toBe(b)
  })
})

describe('makeCropId', () => {
  const rect = { x: 100, y: 200, width: 300, height: 150 }

  it('returns a stable ID for the same url+rect', async () => {
    const a = await makeCropId('https://example.com', rect)
    const b = await makeCropId('https://example.com', rect)
    expect(a).toBe(b)
  })

  it('returns different IDs for different URLs', async () => {
    const a = await makeCropId('https://example.com', rect)
    const b = await makeCropId('https://other.com', rect)
    expect(a).not.toBe(b)
  })

  it('normalises floating-point rect values', async () => {
    const rectA = { x: 100.4, y: 200.3, width: 300.6, height: 150.7 }
    const rectB = { x: 100,   y: 200,   width: 301,   height: 151   }
    const a = await makeCropId('https://example.com', rectA)
    const b = await makeCropId('https://example.com', rectB)
    expect(a).toBe(b)   // rounded to same integers
  })
})

describe('generateId', () => {
  it('returns a UUID-format string', () => {
    const id = generateId()
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    )
  })

  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, generateId))
    expect(ids.size).toBe(100)
  })
})
