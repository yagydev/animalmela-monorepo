import { z } from 'zod';

const schema = z.object({
  /** The streaming AI chat stays off unless this is exactly "true". */
  AI_FEATURE_ENABLED: z.enum(['true', 'false']).catch('false').default('false'),
  OPENAI_API_KEY: z.string().trim().min(1).optional(),
  OPENAI_MODEL: z.string().trim().min(1).default('gpt-4.1-mini'),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(32).max(2000).catch(400).default(400),
  /** Chat answers per signed-in user per India day. */
  AI_DAILY_QUERY_LIMIT: z.coerce.number().int().min(1).max(1000).catch(10).default(10),
  /** Chat answers for the whole site per India day. */
  AI_GLOBAL_DAILY_QUERY_LIMIT: z.coerce.number().int().min(1).max(100000).catch(200).default(200),
  /** Input + output tokens for the whole site per India day. New answers stop once it is used up. */
  AI_GLOBAL_DAILY_TOKEN_BUDGET: z.coerce.number().int().min(1000).catch(200000).default(200000),
  /** Vector search over the published knowledge base. Needs embeddings published and an Atlas vector index. */
  AI_VECTOR_SEARCH: z.enum(['true', 'false']).catch('false').default('false'),
  OPENAI_EMBEDDING_MODEL: z.string().trim().min(1).default('text-embedding-3-small'),
  /** Must match the Atlas vector index (numDimensions). */
  AI_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(64).max(3072).catch(512).default(512),
  /** Crop photo check in the chat. Off unless exactly "true", and only with the chat on. */
  AI_PHOTO_ENABLED: z.enum(['true', 'false']).catch('false').default('false'),
  /** Voice input (speech to text) and spoken answers. Off unless exactly "true", and only with the chat on. */
  AI_VOICE_ENABLED: z.enum(['true', 'false']).catch('false').default('false'),
  OPENAI_TRANSCRIBE_MODEL: z.string().trim().min(1).default('gpt-4o-mini-transcribe'),
  OPENAI_TTS_MODEL: z.string().trim().min(1).default('gpt-4o-mini-tts'),
  /** Kisaan AI answers admins only unless this is exactly "true" (set it at release). */
  AI_OPEN_TO_ALL: z.enum(['true', 'false']).catch('false').default('false'),
  /** The protected MCP endpoint /api/ai/mcp (admins only). Off unless exactly "true". */
  AI_MCP_ENABLED: z.enum(['true', 'false']).catch('false').default('false'),
  /** The LangGraph workflow for gathering facts in the chat (lib/ai/agent). Off unless exactly "true". */
  AI_AGENT_GRAPH: z.enum(['true', 'false']).catch('false').default('false'),
});
export type AiConfig = z.infer<typeof schema>;

export function getAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  if (typeof window !== 'undefined') throw new Error('Server-only AI configuration');
  return schema.parse(env);
}

/** The chat is offered only when switched on and a key is present. */
export function aiChatEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const c = getAiConfig(env);
  return c.AI_FEATURE_ENABLED === 'true' && Boolean(c.OPENAI_API_KEY);
}

/** Voice needs the chat switched on as well as its own switch. */
export function aiVoiceEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return aiChatEnabled(env) && getAiConfig(env).AI_VOICE_ENABLED === 'true';
}

/** The photo check needs the chat switched on as well as its own switch. */
export function aiPhotoEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return aiChatEnabled(env) && getAiConfig(env).AI_PHOTO_ENABLED === 'true';
}

/** Whether signed-in users who are not admins may use the AI routes. Off until release. */
export function aiOpenToAll(env: NodeJS.ProcessEnv = process.env): boolean {
  return getAiConfig(env).AI_OPEN_TO_ALL === 'true';
}

/**
 * The LangGraph chat workflow. Never while LangSmith/LangChain tracing is switched on in the
 * environment: that would send farmers' questions to an outside service.
 */
export function aiAgentGraph(env: NodeJS.ProcessEnv = process.env): boolean {
  const tracing = ['LANGSMITH_TRACING', 'LANGCHAIN_TRACING_V2', 'LANGCHAIN_TRACING'].some((k) => env[k] === 'true');
  return getAiConfig(env).AI_AGENT_GRAPH === 'true' && !tracing;
}

/** The MCP endpoint. Independent of the chat: its tools make no paid calls. */
export function aiMcpEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return getAiConfig(env).AI_MCP_ENABLED === 'true';
}
