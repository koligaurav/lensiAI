// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Hugging Face (Vision) Adapter
// Uses Hugging Face Inference API for Visual Question Answering (VQA).
//
// ROOT CAUSE OF 404:
//   The classic serverless endpoint (api-inference.huggingface.co/models/...)
//   for VQA models like vilt-b32-finetuned-vqa does NOT accept:
//     ✗  JSON with base64 image string
//     ✗  multipart/form-data
//   It accepts:
//     ✓  JSON body: { inputs: { question: string, image: number[] } }
//        where `image` is the raw image bytes as a plain JS number array.
//   OR better: use the newer router endpoint which accepts base64 JSON and
//   works with standard "Inference" permission tokens.
//
// STRATEGY:
//   1. Try HF Router (router.huggingface.co) — JSON + base64. Works for tokens
//      with "Inference Providers" permission. Preferred path.
//   2. On 403 / 400 fallback → classic serverless endpoint with image as
//      raw byte array in JSON (the only format it actually accepts for VQA).
//   3. On 503 (model cold-start) → wait estimated_time, then retry.
// ─────────────────────────────────────────────────────────────────────────────

import type { AICallParams } from './adapter'

const HF_ROUTER_BASE     = 'https://router.huggingface.co/hf-inference/models'
const HF_SERVERLESS_BASE = 'https://api-inference.huggingface.co/models'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type VqaAnswer = { answer?: string; label?: string; score?: number }

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Strips a data-URI prefix from a base64 string, if present.
 * "data:image/png;base64,ABC..." → "ABC..."
 */
function stripDataUri(base64: string): string {
  return base64.replace(/^data:[^;]+;base64,/, '')
}

/**
 * Decodes a base64 string to a Uint8Array of raw bytes.
 */
function base64ToBytes(base64: string): Uint8Array {
  const raw = stripDataUri(base64)
  const binaryStr = atob(raw)
  const bytes = new Uint8Array(binaryStr.length)
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i)
  }
  return bytes
}

/**
 * POST to the HF Router endpoint.
 * Sends JSON with base64-encoded image — the format the router accepts.
 */
async function postRouterJson(
  url: string,
  apiKey: string,
  base64Image: string,
  question: string,
): Promise<Response> {
  const payload = {
    inputs: {
      image: stripDataUri(base64Image), // raw base64, no data-URI prefix
      question,
    },
  }
  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  })
}

/**
 * POST to the classic HF serverless endpoint.
 *
 * For VQA models the serverless endpoint expects a JSON body where the image
 * is provided as a raw byte array (number[]) — NOT base64, NOT multipart.
 *
 * Correct format:
 *   { "inputs": { "question": "...", "image": [137, 80, 78, ...] } }
 *
 * This matches what the official @huggingface/inference JS client sends:
 *   hf.visualQuestionAnswering({ inputs: { question, image: blob } })
 *   → internally converts blob → ArrayBuffer → byte array in JSON.
 */
async function postServerlessJson(
  url: string,
  apiKey: string,
  base64Image: string,
  question: string,
): Promise<Response> {
  const bytes = base64ToBytes(base64Image)
  // Convert Uint8Array to a plain number[] so JSON.stringify serialises it
  // as [137,80,78,...] instead of {"0":137,"1":80,...}
  const byteArray = Array.from(bytes)

  const payload = {
    inputs: {
      question,
      image: byteArray,
    },
  }

  return fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Main export
// ─────────────────────────────────────────────────────────────────────────────

export async function* streamHuggingFace(params: AICallParams): AsyncGenerator<string> {
  const { messages, config, cropBase64 } = params

  // ── Guards ─────────────────────────────────────────────────────────────────
  if (!cropBase64) {
    throw new Error('Hugging Face VQA requires an image. Please select a region first.')
  }

  const model = String(config.model ?? '').trim()
  if (!model) throw new Error('No Hugging Face model selected.')

  // ── Extract latest user question ───────────────────────────────────────────
  const question =
    [...messages].reverse().find(m => m.role === 'user')?.content?.trim() ||
    'Describe this region.'

  // ── Build URLs ─────────────────────────────────────────────────────────────
  // IMPORTANT: model IDs contain "/" (e.g. "dandelin/vilt-b32-finetuned-vqa").
  // Do NOT encode the slash — it would invalidate the path and cause 404.
  const routerUrl     = `${HF_ROUTER_BASE}/${model}`
  const serverlessUrl = `${HF_SERVERLESS_BASE}/${model}`

  // ── Step 1: Try the HF Router endpoint (preferred) ────────────────────────
  let response = await postRouterJson(routerUrl, config.apiKey, cropBase64, question)

  if (!response.ok) {
    const errText = await response.text()
    const errLower = errText.toLowerCase()

    const isPermission403 =
      response.status === 403 &&
      (errLower.includes('insufficient permissions') ||
       errLower.includes('inference providers') ||
       errLower.includes('unauthorized'))

    const isNotSupportedByProvider =
      response.status === 400 &&
      errLower.includes('model not supported') &&
      errLower.includes('hf-inference')

    // ── Step 2: Fall back to classic serverless endpoint ──────────────────
    if (isPermission403 || isNotSupportedByProvider) {
      response = await postServerlessJson(serverlessUrl, config.apiKey, cropBase64, question)
    } else {
      throw new Error(
        `Hugging Face Router error ${response.status}:\n${errText}`,
      )
    }
  }

  // ── Step 3: Handle 503 — model cold start / loading ───────────────────────
  if (response.status === 503) {
    const errText = await response.text()
    let waitMs = 20_000

    try {
      const parsed = JSON.parse(errText) as { estimated_time?: number }
      if (typeof parsed.estimated_time === 'number') {
        waitMs = Math.ceil(parsed.estimated_time * 1000)
      }
    } catch {
      // Keep default 20s wait
    }

    const waitSec = Math.round(waitMs / 1000)
    yield `⏳ Model is loading, retrying in ${waitSec}s…`
    await sleep(waitMs)

    response = await postServerlessJson(serverlessUrl, config.apiKey, cropBase64, question)
  }

  // ── Final error check ──────────────────────────────────────────────────────
  if (!response.ok) {
    const errText = await response.text()
    throw new Error(
      `Hugging Face API error ${response.status} at ${response.url}:\n${errText}`,
    )
  }

  // ── Parse response ─────────────────────────────────────────────────────────
  // HF VQA response shapes:
  //   [{ answer: "cat", score: 0.95 }, ...]   ← most common
  //   { answer: "cat" }                        ← single object
  //   [{ label: "cat", score: 0.95 }, ...]    ← some models use "label"
  const json: unknown = await response.json()
  const answers: VqaAnswer[] = Array.isArray(json) ? (json as VqaAnswer[]) : [json as VqaAnswer]
  const best = answers[0]?.answer ?? answers[0]?.label ?? ''
  const text = best.length > 0 ? best : JSON.stringify(json)

  // ── Stream word-by-word ────────────────────────────────────────────────────
  const chunks = text.split(/(\s+)/).filter(Boolean)
  for (const chunk of chunks) {
    await sleep(25)
    yield chunk
  }
}