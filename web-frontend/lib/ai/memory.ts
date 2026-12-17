import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { cropKeys, crops, regions, states, type Crop, type Region } from '../crops';
import dbConnect from '../dbConnect';
import { mentionedCrop, regionIn } from '../kisaan/language';

/**
 * Kisaan AI memory (plan EP-17, ADR-013, AC-38–43).
 * - Conversations and messages belong to one signed-in user; every read and delete is filtered by owner.
 * - Context sent to the model is bounded: the last HISTORY_TURNS exchanges, each cut to TURN_CHARS,
 *   plus a list of earlier topics cut to TOPICS_CHARS. No AI-written summaries in this slice.
 * - Conversations expire CONVERSATION_DAYS after the last message (TTL index; expired ones are also
 *   refused on read, because TTL deletion is not immediate).
 * - The farm profile holds only what the farmer entered or confirmed. The chat may suggest a state or
 *   crop it noticed, but saving it always takes the farmer's own action.
 * Profiles and messages never go into the shared knowledge base or any cache.
 */

export const HISTORY_TURNS = 3;
export const TURN_CHARS = 600;
export const TOPICS_CHARS = 300;
export const CONVERSATION_DAYS = 30;
export const MAX_CONVERSATIONS = 20;

const place = z
  .string()
  .trim()
  .max(70)
  .regex(/^[\p{L}\p{M} .'-]*$/u);
export const profileSchema = z
  .object({
    state: z.union([z.enum(regions as [Region, ...Region[]]), z.literal('')]),
    district: place,
    crops: z.array(z.enum(cropKeys as [Crop, ...Crop[]])).max(5),
    /** Land the farmer works, in acres, as they gave it. */
    landAcres: z.number().positive().max(10000).nullable(),
  })
  .strict();
export type ProfileFields = z.infer<typeof profileSchema>;
export type Profile = ProfileFields & { version: number; updatedAt: Date };
export const EMPTY_PROFILE: ProfileFields = { state: '', district: '', crops: [], landAcres: null };

export type Source = { label: string; href: string; source?: string; checked?: string };
export type TurnContext = { intent?: string; state: string; city: string; market: boolean };
export type Conversation = { id: string; language: string; title: string; updatedAt: Date; expiresAt: Date };
export type Turn = {
  requestId: string;
  question: string;
  answer: string;
  /** True when the answer is AI text; false when it is the checked guide text. */
  ai: boolean;
  sources: Source[];
  context: TurnContext;
  createdAt: Date;
};

export class DuplicateRequest extends Error {}

export interface MemoryStore {
  /** The owner's conversation, or null if it is someone else's, missing or expired. */
  getConversation(owner: string, id: string, now?: Date): Promise<Conversation | null>;
  createConversation(owner: string, language: string, title: string, now?: Date): Promise<Conversation>;
  /** Most recent turns, oldest first. */
  recentTurns(owner: string, conversationId: string, limit: number): Promise<Turn[]>;
  hasRequest(owner: string, conversationId: string, requestId: string): Promise<boolean>;
  /** Stores a finished turn and extends the conversation's expiry. Throws DuplicateRequest on a repeated requestId. */
  appendTurn(owner: string, conversationId: string, turn: Turn, now?: Date): Promise<void>;
  listConversations(owner: string, limit: number, now?: Date): Promise<Conversation[]>;
  deleteConversation(owner: string, id: string): Promise<boolean>;
  deleteAllConversations(owner: string): Promise<number>;
  getProfile(owner: string): Promise<Profile | null>;
  /** Saves the profile if `version` matches the stored one (0 for none); returns null on a version conflict. */
  saveProfile(owner: string, fields: ProfileFields, version: number, now?: Date): Promise<Profile | null>;
  deleteProfile(owner: string): Promise<boolean>;
}

const expiry = (now: Date) => new Date(now.getTime() + CONVERSATION_DAYS * 864e5);
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** What the model sees from memory: bounded, owner's own data only. */
export type MemoryContext = {
  history: { question: string; answer: string }[];
  topics: string;
  previous?: TurnContext;
  profile?: ProfileFields;
};

export function buildMemoryContext(turns: Turn[], profile: Profile | null): MemoryContext {
  const recent = turns.slice(-HISTORY_TURNS);
  const earlier = turns.slice(0, -HISTORY_TURNS);
  const topics = cut(
    Array.from(new Set(earlier.map((t) => cut(t.question, 60)))).join('; '),
    TOPICS_CHARS,
  );
  return {
    history: recent.map((t) => ({ question: cut(t.question, TURN_CHARS), answer: cut(t.answer, TURN_CHARS) })),
    topics,
    previous: turns.at(-1)?.context,
    profile: profile ? { state: profile.state, district: profile.district, crops: profile.crops, landAcres: profile.landAcres } : undefined,
  };
}

/** A readable description of the confirmed profile for the model, or '' when empty. */
export function describeProfile(p?: ProfileFields): string {
  if (!p) return '';
  const parts = [
    p.state ? 'State: ' + states[p.state] : '',
    p.district ? 'District: ' + p.district : '',
    p.crops.length ? 'Crops: ' + p.crops.map((c) => crops[c][0]).join(', ') : '',
    p.landAcres ? 'Land: ' + p.landAcres + ' acres' : '',
  ].filter(Boolean);
  return parts.join('. ');
}

/**
 * A state or crop named in the question that the profile does not have yet. Only ever offered to the
 * farmer to confirm (AC-42); never saved by the chat.
 */
export function profileSuggestion(question: string, profile: ProfileFields | undefined): { state?: Region; crops?: Crop[] } | undefined {
  const p = profile ?? EMPTY_PROFILE;
  const region = regionIn(question);
  const crop = mentionedCrop(question);
  const out: { state?: Region; crops?: Crop[] } = {};
  if (region && !p.state) out.state = region;
  if (crop && !p.crops.includes(crop) && p.crops.length < 5) out.crops = [crop];
  return out.state || out.crops ? out : undefined;
}

export const newConversationTitle = (question: string) => cut(question.replace(/\s+/g, ' ').trim(), 80);

// ---------- MongoDB ----------

type ConversationDoc = { _id: string; owner: string; language: string; title: string; createdAt: Date; updatedAt: Date; expiresAt: Date };
type MessageDoc = Turn & { _id: string; owner: string; conversationId: string; expiresAt: Date };
type ProfileDoc = ProfileFields & { _id: string; version: number; updatedAt: Date };

let indexed: Promise<unknown> | undefined;
async function db() {
  await dbConnect();
  const d = mongoose.connection.db!;
  const c = {
    conversations: d.collection<ConversationDoc>('ai_conversations'),
    messages: d.collection<MessageDoc>('ai_messages'),
    profiles: d.collection<ProfileDoc>('ai_farmer_profiles'),
  };
  indexed ??= Promise.all([
    c.conversations.createIndex({ owner: 1, updatedAt: -1 }),
    c.conversations.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    c.messages.createIndex({ owner: 1, conversationId: 1, createdAt: 1 }),
    c.messages.createIndex({ conversationId: 1, requestId: 1 }, { unique: true }),
    c.messages.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  await indexed;
  return c;
}
const toConversation = (d: ConversationDoc): Conversation => ({
  id: d._id,
  language: d.language,
  title: d.title,
  updatedAt: d.updatedAt,
  expiresAt: d.expiresAt,
});
const toTurn = ({ requestId, question, answer, ai, sources, context, createdAt }: MessageDoc): Turn => ({
  requestId,
  question,
  answer,
  ai,
  sources,
  context,
  createdAt,
});

export const mongoMemoryStore: MemoryStore = {
  async getConversation(owner, id, now = new Date()) {
    const { conversations } = await db();
    const d = await conversations.findOne({ _id: id, owner, expiresAt: { $gt: now } });
    return d ? toConversation(d) : null;
  },
  async createConversation(owner, language, title, now = new Date()) {
    const { conversations } = await db();
    const d: ConversationDoc = { _id: randomUUID(), owner, language, title, createdAt: now, updatedAt: now, expiresAt: expiry(now) };
    await conversations.insertOne(d);
    return toConversation(d);
  },
  async recentTurns(owner, conversationId, limit) {
    const { messages } = await db();
    const rows = await messages.find({ owner, conversationId }).sort({ createdAt: -1 }).limit(limit).toArray();
    return rows.reverse().map(toTurn);
  },
  async hasRequest(owner, conversationId, requestId) {
    const { messages } = await db();
    return !!(await messages.findOne({ owner, conversationId, requestId }, { projection: { _id: 1 } }));
  },
  async appendTurn(owner, conversationId, turn, now = new Date()) {
    const { conversations, messages } = await db();
    const expiresAt = expiry(now);
    try {
      await messages.insertOne({ ...turn, _id: randomUUID(), owner, conversationId, expiresAt });
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new DuplicateRequest();
      throw e;
    }
    await Promise.all([
      conversations.updateOne({ _id: conversationId, owner }, { $set: { updatedAt: now, expiresAt } }),
      messages.updateMany({ owner, conversationId }, { $set: { expiresAt } }),
    ]);
  },
  async listConversations(owner, limit, now = new Date()) {
    const { conversations } = await db();
    const rows = await conversations.find({ owner, expiresAt: { $gt: now } }).sort({ updatedAt: -1 }).limit(limit).toArray();
    return rows.map(toConversation);
  },
  async deleteConversation(owner, id) {
    const { conversations, messages } = await db();
    const r = await conversations.deleteOne({ _id: id, owner });
    if (!r.deletedCount) return false;
    await messages.deleteMany({ owner, conversationId: id });
    return true;
  },
  async deleteAllConversations(owner) {
    const { conversations, messages } = await db();
    const r = await conversations.deleteMany({ owner });
    await messages.deleteMany({ owner });
    return r.deletedCount;
  },
  async getProfile(owner) {
    const { profiles } = await db();
    const d = await profiles.findOne({ _id: owner });
    if (!d) return null;
    const { _id, ...rest } = d;
    return rest;
  },
  async saveProfile(owner, fields, version, now = new Date()) {
    const { profiles } = await db();
    const next = { ...fields, version: version + 1, updatedAt: now };
    try {
      const r = await profiles.updateOne({ _id: owner, version }, { $set: next }, { upsert: version === 0 });
      if (!r.matchedCount && !r.upsertedCount) return null;
    } catch (e) {
      // A first save raced another first save: the upsert hit the existing _id.
      if ((e as { code?: number }).code === 11000) return null;
      throw e;
    }
    return next;
  },
  async deleteProfile(owner) {
    const { profiles } = await db();
    return (await profiles.deleteOne({ _id: owner })).deletedCount > 0;
  },
};

// ---------- In memory, same rules, for tests ----------

export function memoryMemoryStore(): MemoryStore {
  const conversations = new Map<string, ConversationDoc>();
  const messages: MessageDoc[] = [];
  const profiles = new Map<string, ProfileDoc>();
  return {
    async getConversation(owner, id, now = new Date()) {
      const d = conversations.get(id);
      return d && d.owner === owner && d.expiresAt > now ? toConversation(d) : null;
    },
    async createConversation(owner, language, title, now = new Date()) {
      const d: ConversationDoc = { _id: randomUUID(), owner, language, title, createdAt: now, updatedAt: now, expiresAt: expiry(now) };
      conversations.set(d._id, d);
      return toConversation(d);
    },
    async recentTurns(owner, conversationId, limit) {
      return messages
        .filter((m) => m.owner === owner && m.conversationId === conversationId)
        .slice(-limit)
        .map(toTurn);
    },
    async hasRequest(owner, conversationId, requestId) {
      return messages.some((m) => m.owner === owner && m.conversationId === conversationId && m.requestId === requestId);
    },
    async appendTurn(owner, conversationId, turn, now = new Date()) {
      if (messages.some((m) => m.conversationId === conversationId && m.requestId === turn.requestId)) throw new DuplicateRequest();
      const expiresAt = expiry(now);
      messages.push({ ...turn, _id: randomUUID(), owner, conversationId, expiresAt });
      const c = conversations.get(conversationId);
      if (c && c.owner === owner) Object.assign(c, { updatedAt: now, expiresAt });
    },
    async listConversations(owner, limit, now = new Date()) {
      return Array.from(conversations.values())
        .filter((c) => c.owner === owner && c.expiresAt > now)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, limit)
        .map(toConversation);
    },
    async deleteConversation(owner, id) {
      const c = conversations.get(id);
      if (!c || c.owner !== owner) return false;
      conversations.delete(id);
      for (let i = messages.length - 1; i >= 0; i--) if (messages[i].conversationId === id) messages.splice(i, 1);
      return true;
    },
    async deleteAllConversations(owner) {
      let n = 0;
      conversations.forEach((c, id) => {
        if (c.owner === owner) {
          conversations.delete(id);
          n++;
        }
      });
      for (let i = messages.length - 1; i >= 0; i--) if (messages[i].owner === owner) messages.splice(i, 1);
      return n;
    },
    async getProfile(owner) {
      const d = profiles.get(owner);
      if (!d) return null;
      const { _id, ...rest } = d;
      return { ...rest, crops: [...rest.crops] };
    },
    async saveProfile(owner, fields, version, now = new Date()) {
      const current = profiles.get(owner);
      if ((current?.version ?? 0) !== version) return null;
      const next = { ...fields, version: version + 1, updatedAt: now };
      profiles.set(owner, { _id: owner, ...next });
      return next;
    },
    async deleteProfile(owner) {
      return profiles.delete(owner);
    },
  };
}
