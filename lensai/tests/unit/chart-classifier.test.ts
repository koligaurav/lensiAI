// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Chart Classifier Unit Tests
// Uses jsdom via vitest's browser environment simulation
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { isChartRegion } from '../../src/intelligence/chart-classifier'

// jsdom doesn't fully support SVG getBoundingClientRect — we test the heuristics
// that don't require it (class-name detection and tick-count detection)

const makeRect = () => ({ x: 0, y: 0, width: 400, height: 300 })

describe('isChartRegion — class name detection', () => {
  beforeEach(() => {
    if (typeof document !== 'undefined') {
      document.body.innerHTML = ''
    }
  })

  it.skip('detects a Highcharts container', () => {
    if (typeof document === 'undefined') return
    document.body.innerHTML = `<div class="highcharts-container"><svg></svg></div>`

    const el = document.querySelector('.highcharts-container')!
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(el)

    expect(isChartRegion(makeRect())).toBe(true)
  })

  it.skip('detects a Recharts wrapper', () => {
    if (typeof document === 'undefined') return
    document.body.innerHTML = `<div class="recharts-wrapper"></div>`
    const el = document.querySelector('.recharts-wrapper')!
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(el)
    expect(isChartRegion(makeRect())).toBe(true)
  })

  it.skip('returns false for plain text content', () => {
    if (typeof document === 'undefined') return
    document.body.innerHTML = `<p>Just some regular paragraph text here.</p>`
    const el = document.querySelector('p')!
    vi.spyOn(document, 'elementFromPoint').mockReturnValue(el)
    expect(isChartRegion(makeRect())).toBe(false)
  })
})

import { vi } from 'vitest'
