import type { LlmProvider } from '../../src/modules/ai/contracts';
import { openAIEmbedder, openAIProvider } from '../kisaan/openai';
import { mongoUsageStore, type UsageStore } from './budget';
import { getAiConfig } from './config';
import type { Corpus } from './knowledge/corpus';
import { currentCorpus } from './knowledge/load';
import type { Vector } from './knowledge/search';
import { mongoKnowledgeStore } from './knowledge/store';
import { mongoListingSource, mongoOwnListingSource, mongoRentalSource } from './listingStore';
import type { RentalSource } from './rentals';
import type { ListingSource } from './listings';
import type { OwnListingSource } from './support';
import { mongoMemoryStore, type MemoryStore } from './memory';

/** Live dependencies of /api/ai/chat. Tests replace them so no test calls OpenAI or MongoDB. */
export const aiDeps: {
  store: UsageStore;
  memory: MemoryStore;
  provider: () => LlmProvider;
  corpus: () => Promise<Corpus>;
  /** Vector search, only when AI_VECTOR_SEARCH=true. */
  vector: () => Vector | undefined;
  /** Approved marketplace listings (read-only). */
  listings: ListingSource;
  /** Equipment offered for rent (read-only). */
  rentals: RentalSource;
  /** The caller's own listings, for listing status (read-only, owner only). */
  ownListings: OwnListingSource;
} = {
  store: mongoUsageStore,
  memory: mongoMemoryStore,
  listings: mongoListingSource,
  rentals: mongoRentalSource,
  ownListings: mongoOwnListingSource,
  provider: () => {
    const c = getAiConfig();
    return openAIProvider(c.OPENAI_MODEL, c.OPENAI_API_KEY, { transcribe: c.OPENAI_TRANSCRIBE_MODEL, tts: c.OPENAI_TTS_MODEL });
  },
  corpus: () => currentCorpus(),
  vector: () => {
    const c = getAiConfig();
    if (c.AI_VECTOR_SEARCH !== 'true') return undefined;
    return { store: mongoKnowledgeStore, embedder: openAIEmbedder(c.OPENAI_EMBEDDING_MODEL, c.AI_EMBEDDING_DIMENSIONS) };
  },
};
