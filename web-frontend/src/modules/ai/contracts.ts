import { z } from 'zod';

export const languageSchema = z.enum(['en-IN', 'hi-IN', 'te-IN']);
export type Language = z.infer<typeof languageSchema>;
export const chatRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  language: languageSchema.default('en-IN'),
  conversationId: z.string().uuid().optional(),
}).strict();
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export interface ChatResponse {
  requestId: string;
  answer: string;
  language: Language;
  sources: Array<{ title: string; url: string }>;
}
export interface LlmProvider {
  generate(input: { system: string; question: string; maxOutputTokens: number }): Promise<{ text: string; inputTokens?: number; outputTokens?: number }>;
}
export interface SpeechProvider {
  transcribe(audio: Blob, language: Language): Promise<{ text: string; language: Language }>;
  synthesize(text: string, language: Language): Promise<Blob>;
}
