// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Hash Utilities
// Generates deterministic cache keys for the LRU crop cache.
// Uses the Web Crypto API (available in both content scripts and service worker).
// ─────────────────────────────────────────────────────────────────────────────

import type { BoundingRect } from './types'

/**
 * Generates a SHA-256 hash of the input string.
 * Returns the first 16 hex characters — sufficient uniqueness for a 50-entry cache.
 */
export async function sha256(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input)
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

/**
 * Generates a stable cropId from a page URL and bounding rectangle.
 * The same URL + same rect always produces the same cropId.
 * Bounding rect values are rounded to the nearest integer to avoid
 * floating-point drift from devicePixelRatio scaling.
 */
export async function makeCropId(pageUrl: string, rect: BoundingRect): Promise<string> {
  const normalised = {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    w: Math.round(rect.width),
    h: Math.round(rect.height),
  }
  const key = `${pageUrl}|${JSON.stringify(normalised)}`
  return sha256(key)
}

/**
 * Generates a random UUID-style ID for conversations, panels, notes, messages.
 * Uses crypto.randomUUID when available (Chrome 92+), falls back to manual generation.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // Fallback: manual UUID v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
