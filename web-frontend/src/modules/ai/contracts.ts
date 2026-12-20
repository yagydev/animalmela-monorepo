import { z } from 'zod';

/** Same languages as the rest of Kisaan AI (lib/kisaan/language.ts). Telugu is planned, not built. */
export const languageSchema = z.enum(['en', 'hi', 'pa', 'te']);
export type Language = z.infer<typeof languageSchema>;

const place = z
  .string()
  .trim()
  .max(70)
  .regex(/^[\p{L}\p{M} .'-]*$/u);

export const chatRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(500),
    language: languageSchema.default('en'),
    /** Two-letter state code from lib/crops `regions`, or empty. */
    state: z.string().max(2).default(''),
    city: place.default(''),
    /** Continue this conversation (must be the caller's own). Omit to start a new one. */
    conversationId: z.string().uuid().optional(),
    /** Client-made id for this question; a repeat of a stored one is refused (409). */
    requestId: z.string().uuid().optional(),
  })
  .strict();
export type ChatRequest = z.infer<typeof chatRequestSchema>;

/**
 * Events of the /api/ai/chat SSE stream, in order: one `meta` (the site's own answer), then perhaps one
 * `suggest`, a `source` for each extra fact the AI looked up, any `delta`s, then `done` or `error`.
 */
export type ChatEvent =
  | {
      type: 'meta';
      label: string;
      href: string;
      source?: string;
      checked?: string;
      matched: boolean;
      context: { intent?: string; state: string; city: string; market: boolean };
      /** The conversation this turn is stored in. */
      conversationId?: string;
    }
  | { type: 'source'; label: string; href: string; source?: string; checked?: string }
  | { type: 'delta'; text: string }
  | { type: 'done'; remainingToday: number }
  /** A state or crop from the question that the farm profile lacks; saved only if the farmer confirms. */
  | { type: 'suggest'; state?: string; crops?: string[] }
  /** The answer is personalized for this farm (`label`), and these details are still missing. */
  | { type: 'personal'; label: string; missing: string[]; blocking: boolean }
  /** `fallback` is the checked guide text, shown when the AI answer could not be completed. */
  | { type: 'error'; message: string; fallback?: string };

export type LlmEvent =
  | { type: 'delta'; text: string }
  | { type: 'usage'; inputTokens: number; outputTokens: number };

/** A function the model may call; `parameters` is a strict JSON schema. */
export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };
/** A call the model asked for. `arguments` is the model's JSON text: validate before use. */
export type ToolCall = { name: string; arguments: string };

/** Server-only text model. Implementations: lib/kisaan/openai.ts (live) and fakes in tests. */
export interface LlmProvider {
  /** One short, non-streamed call in which the model may ask for tools. Optional: without it no tools run. */
  chooseTools?(input: {
    system: string;
    user: string;
    tools: ToolSpec[];
    maxCalls: number;
    signal?: AbortSignal;
  }): Promise<{ calls: ToolCall[]; inputTokens: number; outputTokens: number }>;
  stream(input: {
    system: string;
    user: string;
    maxOutputTokens: number;
    signal?: AbortSignal;
  }): AsyncIterable<LlmEvent>;
  /**
   * One photo, one call, answered as JSON matching `schema` (strict). Optional: without it there is no
   * photo check. `jpeg` is base64 of an image the server re-encoded (no metadata).
   */
  inspectImage?(input: {
    system: string;
    user: string;
    jpeg: string;
    schema: Record<string, unknown>;
    maxOutputTokens: number;
    signal?: AbortSignal;
  }): Promise<{ json: string; inputTokens: number; outputTokens: number }>;
  /** Speech to text for one short recording. Optional: without it there is no voice input. */
  transcribe?(input: {
    audio: Buffer;
    mime: string;
    language: Language;
    signal?: AbortSignal;
  }): Promise<{ text: string; tokens: number }>;
  /** Text to speech for an answer the user already saw. Returns MP3 bytes. Optional. */
  speak?(input: { text: string; language: Language; voice: string; signal?: AbortSignal }): Promise<{ audio: Buffer; tokens: number }>;
}

/** Server-only embedding model. Implementations: lib/kisaan/openai.ts (live) and fakes in tests. */
export interface Embedder {
  embed(texts: string[], signal?: AbortSignal): Promise<{ vectors: number[][]; tokens: number }>;
}
