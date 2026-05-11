// ─────────────────────────────────────────────────────────────────────────────
// LensAI — Shared Type Definitions
// Every module imports from here. No types defined inline in components.
// ─────────────────────────────────────────────────────────────────────────────

// ── AI Provider ───────────────────────────────────────────────────────────────

export type AIProvider = 'claude' | 'openai' | 'gemini' | 'grok' | 'mock' | 'ollama' | 'huggingface'

export type ClaudeModel   = 'claude-opus-4-5-20251101' | 'claude-sonnet-4-5-20251101'
export type OpenAIModel   = 'gpt-4o' | 'gpt-4-turbo'
export type GeminiModel   = 'gemini-1.5-pro' | 'gemini-2.0-flash'
export type GrokModel     = 'grok-2' | 'grok-vision-beta'
export type MockModel     = 'mock'
// Ollama model names are user/host dependent; keep it stringly-typed.
export type OllamaModel   = string
export type AIModel       = ClaudeModel | OpenAIModel | GeminiModel | GrokModel | MockModel | OllamaModel

export interface ProviderConfig {
  provider: AIProvider
  model:    AIModel
  apiKey:   string
}

// ── Bounding Rectangle ────────────────────────────────────────────────────────

export interface BoundingRect {
  x:      number
  y:      number
  width:  number
  height: number
}

// ── Crop ─────────────────────────────────────────────────────────────────────

export type Resolution = 'low' | 'high'

export interface Crop {
  cropId:      string          // SHA-256 hash of url+rect
  base64:      string          // JPEG base64, no data: prefix
  mimeType:    'image/jpeg'
  resolution:  Resolution
  boundingRect: BoundingRect
  pageUrl:     string
  capturedAt:  number          // Date.now()
}

// ── Conversation ──────────────────────────────────────────────────────────────

export type MessageRole = 'user' | 'assistant' | 'system'

export interface ChatMessage {
  id:        string
  role:      MessageRole
  content:   string
  timestamp: number
  cropId?:   string            // present only on first user message
}

export interface Conversation {
  id:           string
  panelId:      string
  pageUrl:      string
  parentId?:    string         // undefined = primary chat
  messages:     ChatMessage[]
  cropId:       string
  /** Low-res JPEG base64 kept to survive cache misses/restarts (no data: prefix). */
  cropBase64?:  string
  cropMimeType?: 'image/jpeg'
  parentSummary?: string       // injected for child chats
  createdAt:    number
  closedAt?:    number
}

// ── Note ──────────────────────────────────────────────────────────────────────

export interface Note {
  id:           string
  conversationId: string
  pageUrl:      string
  pageTitle:    string
  title:        string
  findings:     string[]
  openQuestions: string[]
  createdAt:    number
}

// ── Panel ─────────────────────────────────────────────────────────────────────

export type PanelState = 'opening' | 'open' | 'closing' | 'closed'

export interface Panel {
  id:            string
  conversationId: string
  parentPanelId?: string
  depth:         number        // 0 = primary, 1 = child, 2 = grandchild
  state:         PanelState
  cropThumbnail: string        // low-res base64 for panel header
}

// ── Siri Highlight ────────────────────────────────────────────────────────────

export interface HighlightConfig {
  panelId:     string
  boundingRect: BoundingRect
}

// ── OCR Result ────────────────────────────────────────────────────────────────

export interface OcrResult {
  text:       string
  confidence: number           // 0–1
  isTextDominant: boolean      // confidence >= 0.85 AND coverage >= 0.6
}

// ── Chart Data (graph-to-JSON) ────────────────────────────────────────────────

export interface ChartAxis {
  label:  string
  ticks:  string[]
}

export interface ChartSeries {
  name:   string
  values: number[]
}

export interface ChartData {
  title:   string
  xAxis:   ChartAxis
  yAxis:   ChartAxis
  series:  ChartSeries[]
  chartType: 'bar' | 'line' | 'pie' | 'scatter' | 'unknown'
}

// ── Message Bus (content ↔ service worker) ────────────────────────────────────

export type MessageType =
  | 'LASSO_COMPLETE'
  | 'CHAT_MESSAGE'
  | 'CHAT_CLOSE'
  | 'GET_NOTES'
  | 'GET_PROVIDER'
  | 'SET_PROVIDER'
  | 'STREAM_CHUNK'
  | 'STREAM_END'
  | 'STREAM_ERROR'
  | 'NOTE_CREATED'
  | 'PROVIDER_UPDATED'

export interface BaseMessage {
  type: MessageType
  tabId?: number
}

export interface LassoCompleteMessage extends BaseMessage {
  type: 'LASSO_COMPLETE'
  boundingRect: BoundingRect
  pageUrl: string
  /** The cropId created by the content script for this selection. */
  cropId: string
  /** Low-res JPEG crop (raw base64, no data: prefix). Sent to avoid storage/cache issues. */
  cropBase64: string
  mimeType: 'image/jpeg'
  parentPanelId?: string
  parentConversationId?: string
}

export interface ChatMessageRequest extends BaseMessage {
  type: 'CHAT_MESSAGE'
  conversationId: string
  content: string
  cropId: string
}

export interface ChatCloseMessage extends BaseMessage {
  type: 'CHAT_CLOSE'
  conversationId: string
}

export interface GetNotesMessage extends BaseMessage {
  type: 'GET_NOTES'
  pageUrl: string
}

export interface GetProviderMessage extends BaseMessage {
  type: 'GET_PROVIDER'
}

export interface SetProviderMessage extends BaseMessage {
  type: 'SET_PROVIDER'
  config: ProviderConfig
}

export interface StreamChunkMessage extends BaseMessage {
  type: 'STREAM_CHUNK'
  conversationId: string
  chunk: string
}

export interface StreamEndMessage extends BaseMessage {
  type: 'STREAM_END'
  conversationId: string
}

export interface StreamErrorMessage extends BaseMessage {
  type: 'STREAM_ERROR'
  conversationId: string
  error: string
}

export interface NoteCreatedMessage extends BaseMessage {
  type: 'NOTE_CREATED'
  note: Note
}

export interface ProviderUpdatedMessage extends BaseMessage {
  type: 'PROVIDER_UPDATED'
  config: ProviderConfig
}

export type ExtensionMessage =
  | LassoCompleteMessage
  | ChatMessageRequest
  | ChatCloseMessage
  | GetNotesMessage
  | GetProviderMessage
  | SetProviderMessage
  | StreamChunkMessage
  | StreamEndMessage
  | StreamErrorMessage
  | NoteCreatedMessage
  | ProviderUpdatedMessage

// ── Storage Schema ────────────────────────────────────────────────────────────

export interface StorageSchema {
  // chrome.storage.local (persistent)
  providerConfig: ProviderConfig | null
  buttonY: number                    // sidebar button Y position
  // chrome.storage.session (cleared on browser close)
  notes: Note[]
  conversations: Record<string, Conversation>
}

// ── Cache Entry ───────────────────────────────────────────────────────────────

export interface CacheEntry {
  crop:       Crop
  accessedAt: number
}
