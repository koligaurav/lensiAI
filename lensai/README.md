# LensAI — Visual Intelligence Chrome Extension

> Lasso any region on any page. Ask any AI. Zero re-uploads. Zero backend.

---

## Quick start

```bash
npm install
npm run dev        # watch build → dist/
npm run build      # production build
npm run test       # unit tests (Vitest)
```

Load the extension in Chrome: **Extensions → Load unpacked → select `dist/`**

---

## Architecture

```
Browser tab
  └─ Content script (src/content/index.ts)
       ├─ SidebarButton          — floating trigger, green/red toggle
       ├─ LassoOverlay           — Shift+drag SVG path
       ├─ CropEngine             — html2canvas → OffscreenCanvas → base64
       ├─ SiriHighlight          — animated canvas blob overlay
       └─ ChatPanelManager       — panel DOM, streaming render

Service worker (src/background/service-worker.ts)
  ├─ LruCropCache               — 50-entry crop store (IndexedDB-backed)
  ├─ ContextCompressor          — turn 7+ history → summary
  ├─ ParentRefInjector          — child chat text summary
  └─ AI Adapter (src/ai/)
       ├─ claude.ts             — Anthropic Messages API (SSE)
       ├─ openai.ts             — OpenAI Chat Completions (SSE)
       ├─ gemini.ts             — Google generateContent (SSE)
       └─ grok.ts               — xAI Grok API (SSE)

Intelligence pipeline (src/intelligence/)
  ├─ ChartClassifier            — SVG/canvas chart detection → JSON
  └─ OcrClient + OcrWorker      — Tesseract.js WASM (Web Worker)

Extension popup (src/popup/popup.ts)
  ├─ Model selector             — provider + API key config
  └─ Notes viewer               — session Q&A summaries
```

---

## Module contract

Every module communicates through **typed messages** defined in `src/utils/types.ts`.
Content ↔ Service worker use `chrome.runtime.sendMessage` / `chrome.tabs.sendMessage`.
No module imports directly from another layer (no content importing from background).

```
┌─────────────┐  chrome.runtime.sendMessage  ┌─────────────────┐
│   Content   │ ─────────────────────────── ▶│ Service Worker  │
│   scripts   │                              │  (AI adapter)   │
│             │ ◀───────────────────────────  │                 │
└─────────────┘  chrome.tabs.sendMessage    └─────────────────┘
  (STREAM_CHUNK, STREAM_END, NOTE_CREATED)
```

---

## Token optimisation — decision order

```
Query arrives
  1. cropId in LRU cache?         → send cropId reference only   (~0 image tokens)
  2. Chart detected (SVG/canvas)? → send JSON data               (~120 tokens)
  3. OCR confidence ≥ 0.85?       → send OCR text                (~200 tokens)
  4. Child chat?                  → send child crop + text summary (~600 tokens)
  5. Low-res first pass           → send 512px JPEG               (~800 tokens)
  6. Detail requested             → upgrade to 1024px JPEG        (~3,000 tokens)
  7. Turn 7+ history              → compress to summary           (~200 vs 4,000 tokens)
```

---

## File index

| File | Responsibility |
|------|---------------|
| `manifest.json` | Chrome MV3 manifest |
| `src/utils/types.ts` | **All** shared TypeScript types |
| `src/utils/hash.ts` | SHA-256 cropId, UUID generation |
| `src/utils/storage.ts` | Typed chrome.storage wrappers |
| `src/utils/noise.ts` | 2D simplex noise (Siri blobs) |
| `src/background/service-worker.ts` | Message bus, orchestration |
| `src/background/crop-cache.ts` | LRU cache (50 entries) |
| `src/background/context-compressor.ts` | History compression at turn 7 |
| `src/background/parent-ref-injector.ts` | Child chat summary generation |
| `src/ai/adapter.ts` | Unified `callAI()` generator |
| `src/ai/claude.ts` | Anthropic SSE streaming |
| `src/ai/openai.ts` | OpenAI SSE streaming |
| `src/ai/gemini.ts` | Gemini SSE streaming |
| `src/ai/grok.ts` | xAI (Grok) SSE streaming |
| `src/intelligence/chart-classifier.ts` | Chart detection + JSON extraction |
| `src/intelligence/ocr-worker.ts` | Tesseract.js Web Worker |
| `src/intelligence/ocr-client.ts` | Promise API for OCR worker |
| `src/content/index.ts` | Content script entry, orchestrator |
| `src/content/sidebar-button.ts` | Floating trigger button |
| `src/content/lasso-overlay.ts` | SVG freehand selection |
| `src/content/crop.ts` | html2canvas + OffscreenCanvas |
| `src/content/chat-panel.ts` | Panel DOM + streaming renderer |
| `src/content/siri-highlight.ts` | Blob canvas animation |
| `src/popup/popup.ts` | Model selector + notes viewer |
| `tests/unit/` | Vitest unit tests |

---

## Environment variables / secrets

API keys are entered by the user in the popup and stored in `chrome.storage.local`.
They are **never** sent to any LensAI server — all API calls go directly to provider endpoints.

Do not commit API keys. Do not add them to `.env` files.

---

## Adding a new AI provider

1. Create `src/ai/yourprovider.ts` — implement `async function* streamYourProvider(params: AICallParams)`
2. Add the provider to `AIProvider` type in `src/utils/types.ts`
3. Add a case in `src/ai/adapter.ts` → `callAI()`
4. Add the provider card in `src/popup/popup.ts` → `PROVIDERS` array

---

## Sprint status

| Sprint | Status | Features |
|--------|--------|---------|
| 1 — Scaffold + lasso | 🟡 In progress | F-01, F-02, F-03 |
| 2 — Chat + AI | ⬜ Planned | F-04, F-05, F-06, F-07 |
| 3 — Child chats + optimisation | ⬜ Planned | F-08, F-09, F-10, F-11 |
| 4 — Siri + notes + PDF | ⬜ Planned | F-07, F-09, F-11 |
