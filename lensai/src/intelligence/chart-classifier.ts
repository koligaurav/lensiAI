// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Chart Classifier & Extractor
// Detects whether a DOM region contains a chart and, if so, extracts structured
// JSON data (axes, labels, data points) to send instead of the image.
// ─────────────────────────────────────────────────────────────────────────────

import type { BoundingRect, ChartData, ChartAxis, ChartSeries } from '../utils/types'

// Known charting library class name patterns
const CHART_CLASS_PATTERNS = [
  /highcharts/i,
  /recharts/i,
  /chartjs/i,
  /c3-/i,
  /nvd3/i,
  /plotly/i,
  /echarts/i,
  /vega/i,
  /apexcharts/i,
  /d3/i,
]

// Minimum number of numeric tick texts to count as an axis
const MIN_TICK_COUNT = 3

/**
 * Returns true if the DOM region bounded by `rect` appears to contain a chart.
 * Runs in the content script context where document is accessible.
 */
export function isChartRegion(rect: BoundingRect): boolean {
  const elements = getElementsInRect(rect)

  // Check for charting library class names
  for (const el of elements) {
    const classes = el.className?.toString() ?? ''
    if (CHART_CLASS_PATTERNS.some(p => p.test(classes))) return true
  }

  // Check for SVG with axis-like structure (g elements with many text children)
  const svgs = elements.filter(el => el.tagName === 'SVG' || el.closest('svg') !== null)
  for (const svg of svgs) {
    const groups = svg.querySelectorAll?.('g') ?? []
    for (const g of groups) {
      const texts = Array.from(g.querySelectorAll('text'))
      const numericTexts = texts.filter(t => /^-?\d/.test(t.textContent?.trim() ?? ''))
      if (numericTexts.length >= MIN_TICK_COUNT) return true
    }
  }

  // Check canvas elements (Chart.js renders to canvas)
  const canvases = elements.filter(el => el.tagName === 'CANVAS')
  if (canvases.length > 0) {
    // Canvas charts are hard to parse — flag as chart but extraction returns unknown
    return true
  }

  return false
}

/**
 * Attempts to extract structured chart data from the DOM region.
 * Returns null if extraction fails or the chart type is a canvas (unparseable).
 */
export function extractChartData(rect: BoundingRect): ChartData | null {
  const elements = getElementsInRect(rect)

  // Try SVG-based chart extraction
  const svg = elements.find(el => el.tagName === 'SVG') ??
               elements.find(el => el.closest('svg') !== null)?.closest('svg') as Element | undefined

  if (!svg) return null

  try {
    return extractFromSvg(svg)
  } catch {
    return null
  }
}

// ── Internal helpers ─────────────────────────────────────────────────────────

function getElementsInRect(rect: BoundingRect): Element[] {
  const { x, y, width, height } = rect
  const elements: Element[] = []
  // Sample a grid of points within the rect to find all overlapping elements
  const stepX = Math.max(10, width / 5)
  const stepY = Math.max(10, height / 5)

  for (let px = x; px <= x + width; px += stepX) {
    for (let py = y; py <= y + height; py += stepY) {
      const el = document.elementFromPoint(px, py)
      if (el && !elements.includes(el)) elements.push(el)
    }
  }
  return elements
}

function extractFromSvg(svg: Element): ChartData | null {
  // Find axis text groups — look for g elements with multiple numeric or label texts
  const groups = Array.from(svg.querySelectorAll('g'))

  let xAxis: ChartAxis | null = null
  let yAxis: ChartAxis | null = null
  let title = ''

  // Try to extract title
  const titleEl = svg.querySelector('text.title, text[class*="title"], .chart-title')
  if (titleEl) title = titleEl.textContent?.trim() ?? ''

  // Find groups with tick text patterns
  const tickGroups = groups.filter(g => {
    const texts = Array.from(g.querySelectorAll('text'))
    return texts.length >= MIN_TICK_COUNT
  })

  for (const group of tickGroups) {
    const texts = Array.from(group.querySelectorAll('text'))
      .map(t => t.textContent?.trim() ?? '')
      .filter(Boolean)

    const allNumeric = texts.every(t => /^-?[\d.,]+[kKmMbB%]?$/.test(t))

    if (allNumeric) {
      // Determine axis orientation from bounding boxes
      const bbox = group.getBoundingClientRect()
      if (!yAxis && bbox.height > bbox.width) {
        yAxis = { label: '', ticks: texts }
      } else if (!xAxis) {
        xAxis = { label: '', ticks: texts }
      }
    } else if (!xAxis) {
      xAxis = { label: '', ticks: texts }
    }
  }

  // Try to find axis labels (often standalone text near the axis)
  const axisLabels = Array.from(svg.querySelectorAll('text'))
    .filter(t => {
      const classes = t.className?.toString() ?? ''
      return /label|axis-label|axisLabel/i.test(classes)
    })

  for (const label of axisLabels) {
    const transform = label.getAttribute('transform') ?? ''
    if (transform.includes('rotate')) {
      if (yAxis) yAxis.label = label.textContent?.trim() ?? ''
    } else {
      if (xAxis) xAxis.label = label.textContent?.trim() ?? ''
    }
  }

  if (!xAxis && !yAxis) return null

  // Attempt to extract data series from path/line/bar elements
  const series: ChartSeries[] = extractSeries(svg, xAxis?.ticks ?? [])

  return {
    title,
    xAxis:     xAxis ?? { label: 'X', ticks: [] },
    yAxis:     yAxis ?? { label: 'Y', ticks: [] },
    series,
    chartType: detectChartType(svg),
  }
}

function detectChartType(svg: Element): ChartData['chartType'] {
  if (svg.querySelectorAll('rect.bar, rect[class*="bar"]').length > 0) return 'bar'
  if (svg.querySelectorAll('path.line, path[class*="line"], polyline').length > 0) return 'line'
  if (svg.querySelectorAll('path.arc, path[class*="pie"], path[class*="arc"]').length > 0) return 'pie'
  if (svg.querySelectorAll('circle.dot, circle[class*="dot"], circle[class*="point"]').length > 0) return 'scatter'
  return 'unknown'
}

function extractSeries(svg: Element, xTicks: string[]): ChartSeries[] {
  // Very basic: try to find series by data-name or legend text attributes
  const seriesEls = svg.querySelectorAll('[data-name], [class*="series"]')
  if (seriesEls.length === 0) return []

  return Array.from(seriesEls).slice(0, 5).map(el => ({
    name:   el.getAttribute('data-name') ?? el.getAttribute('title') ?? 'Series',
    values: xTicks.map(() => 0),   // actual values require canvas/path parsing — too complex for v1
  }))
}
