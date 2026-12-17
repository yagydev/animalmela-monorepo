import type { LlmProvider } from '../../src/modules/ai/contracts';
import { openAIProvider } from '../kisaan/openai';
import { mongoUsageStore, type UsageStore } from './budget';
import { getAiConfig } from './config';

/** Live dependencies of /api/ai/chat. Tests replace them so no test calls OpenAI or MongoDB. */
export const aiDeps: { store: UsageStore; provider: () => LlmProvider } = {
  store: mongoUsageStore,
  provider: () => openAIProvider(getAiConfig().OPENAI_MODEL),
};
