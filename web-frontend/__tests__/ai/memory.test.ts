import {
  DuplicateRequest,
  EMPTY_PROFILE,
  HISTORY_TURNS,
  TOPICS_CHARS,
  TURN_CHARS,
  buildMemoryContext,
  describeProfile,
  memoryMemoryStore,
  profileSuggestion,
  type Turn,
} from '../../lib/ai/memory';

const turn = (i: number, over: Partial<Turn> = {}): Turn => ({
  requestId: 'r' + i,
  question: 'Question ' + i,
  answer: 'Answer ' + i,
  ai: true,
  sources: [],
  context: { intent: 'wheat', state: 'PB', city: '', market: false },
  createdAt: new Date(2026, 11, 17, 10, i),
  ...over,
});

test('context is bounded: last turns only, each cut, earlier ones as a capped topic list (AC-41)', () => {
  const turns = Array.from({ length: 12 }, (_, i) => turn(i, i === 11 ? { answer: 'x'.repeat(5000) } : {}));
  const m = buildMemoryContext(turns, null);
  expect(m.history).toHaveLength(HISTORY_TURNS);
  expect(m.history[0].question).toBe('Question 9');
  expect(m.history[2].answer.length).toBe(TURN_CHARS);
  expect(m.topics).toMatch(/^Question 0; Question 1/);
  expect(m.topics.length).toBeLessThanOrEqual(TOPICS_CHARS);
  expect(m.previous).toEqual(turns[11].context);
  const long = buildMemoryContext(Array.from({ length: 40 }, (_, i) => turn(i, { question: 'q'.repeat(100) + i })), null);
  expect(long.topics.length).toBeLessThanOrEqual(TOPICS_CHARS);
});

test('suggestions only offer what the profile lacks, and the profile reads plainly', () => {
  expect(profileSuggestion('When to sow wheat in Punjab?', undefined)).toEqual({ state: 'PB', crops: ['wheat'] });
  const p = { ...EMPTY_PROFILE, state: 'PB' as const, district: 'Ludhiana', crops: ['wheat' as const], landAcres: 4.5 };
  expect(profileSuggestion('When to sow wheat in Punjab?', p)).toBeUndefined();
  expect(profileSuggestion('mustard price in Rajasthan', p)).toEqual({ crops: ['mustard'] });
  expect(profileSuggestion('PM-KISAN status', p)).toBeUndefined();
  expect(describeProfile(p)).toBe('State: Punjab. District: Ludhiana. Crops: Wheat. Land: 4.5 acres');
  expect(describeProfile(undefined)).toBe('');
});

test('store: owners are isolated, conversations expire, repeated requests are refused (AC-39)', async () => {
  const s = memoryMemoryStore();
  const now = new Date('2026-12-17T10:00:00Z');
  const c = await s.createConversation('alice', 'en', 'Wheat', now);
  await s.appendTurn('alice', c.id, turn(1), now);
  expect(await s.getConversation('bob', c.id, now)).toBeNull();
  expect(await s.recentTurns('bob', c.id, 10)).toEqual([]);
  expect(await s.deleteConversation('bob', c.id)).toBe(false);
  expect(await s.listConversations('bob', 10, now)).toEqual([]);
  await expect(s.appendTurn('alice', c.id, turn(1), now)).rejects.toBeInstanceOf(DuplicateRequest);
  expect(await s.hasRequest('alice', c.id, 'r1')).toBe(true);
  // 30 days after the last message it is gone, even before any cleanup runs.
  expect(await s.getConversation('alice', c.id, new Date('2027-01-17T10:00:01Z'))).toBeNull();
  expect(await s.deleteAllConversations('alice')).toBe(1);
  expect(await s.recentTurns('alice', c.id, 10)).toEqual([]);
});

test('store: profile saves need the current version; deletes are immediate (AC-40)', async () => {
  const s = memoryMemoryStore();
  const fields = { ...EMPTY_PROFILE, state: 'PB' as const, district: '', crops: [], landAcres: null };
  const v1 = await s.saveProfile('alice', fields, 0);
  expect(v1).toMatchObject({ state: 'PB', version: 1 });
  expect(await s.saveProfile('alice', { ...fields, state: 'HR' }, 0)).toBeNull();
  expect(await s.saveProfile('alice', { ...fields, state: 'HR' }, 1)).toMatchObject({ state: 'HR', version: 2 });
  expect(await s.getProfile('bob')).toBeNull();
  expect(await s.deleteProfile('alice')).toBe(true);
  expect(await s.getProfile('alice')).toBeNull();
});
