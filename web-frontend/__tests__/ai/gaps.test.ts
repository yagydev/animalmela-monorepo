import { ground } from '../../lib/ai/chat';
import { EMPTY_PROFILE } from '../../lib/ai/profile';
import { corpus } from './eval/checks';

const ask = (question: string, extra: Record<string, unknown> = {}) =>
  ground({ question, language: 'en', state: '', city: '', ...extra } as never, corpus(), extra.memory as never);

describe('crop timing without a state (EV-084)', () => {
  test('asks which state, in the farmer’s language, with no model needed', async () => {
    const g = await ask('When should I sow wheat?');
    expect(g.reply).toMatchObject({ matched: false, href: '/crops' });
    expect(g.reply.text).toMatch(/Which state is your farm in/);
    expect((await ask('गेहूं की बुवाई कब करें?', { language: 'hi' })).reply.text).toMatch(/किस राज्य/);
  });
  test('answers once a state is known from the question, the form, the profile or the previous turn', async () => {
    expect((await ask('When should I sow wheat in Punjab?')).reply.matched).toBe(true);
    expect((await ask('When should I sow wheat?', { state: 'PB' })).reply.matched).toBe(true);
    const profile = { profile: { ...EMPTY_PROFILE, state: 'HR' }, optedOut: false, recent: [], topics: '' };
    expect((await ask('When should I sow wheat?', { memory: profile })).reply.matched).toBe(true);
    // The farmer answers the state question with just the state.
    const reply = await ask('Punjab', { memory: { recent: [], topics: '', optedOut: false, previous: { intent: 'wheat', state: '', city: '', market: false } } });
    expect(reply.reply.matched).toBe(true);
    expect(reply.context).toMatchObject({ intent: 'wheat', state: 'PB' });
  });
  test('does not ask for questions that are not about timing', async () => {
    expect((await ask('How should I irrigate rice paddy?')).reply.text).not.toMatch(/Which state/);
  });
});

describe('scheme names (EV-098)', () => {
  test('a made-up name is not answered with a scheme that only shares common words', async () => {
    const g = await ask('Sunrise Krishi Samriddhi Yojana benefits');
    expect(g.reply).toMatchObject({ matched: false, label: 'Scheme not found', href: '/schemes' });
    expect(g.reply.text).toMatch(/Do not pay anyone to apply/);
  });
  test('real scheme names still match', async () => {
    for (const q of ['Paramparagat Krishi Vikas Yojana benefits', 'Pradhan Mantri Fasal Bima Yojana claim', 'PM Kisan Samman Nidhi benefits'])
      expect((await ask(q)).reply.matched).toBe(true);
  });
});
