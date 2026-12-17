import { z } from 'zod';

const schema = z.object({
  AI_FEATURE_ENABLED: z.enum(['true', 'false']).default('false'),
  OPENAI_API_KEY: z.string().trim().min(1).optional(),
  OPENAI_MODEL: z.string().trim().min(1).default('gpt-4.1-mini'),
  SARVAM_API_KEY: z.string().trim().min(1).optional(),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(32).max(2000).default(500),
  AI_DAILY_QUERY_LIMIT: z.coerce.number().int().min(1).max(1000).default(10),
  AI_MAX_AUDIO_SECONDS: z.coerce.number().int().min(1).max(120).default(30),
});
export function getAiConfig(env: NodeJS.ProcessEnv = process.env) {
  if (typeof window !== 'undefined') throw new Error('Server-only AI configuration');
  const config = schema.parse(env);
  if (config.AI_FEATURE_ENABLED === 'true' && !config.OPENAI_API_KEY) {
    throw new Error('AI provider configuration is incomplete');
  }
  return config;
}
