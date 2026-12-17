import { cropKeys, regions, seasons } from '../../lib/crops';
import { checkSentence } from '../../lib/ai/chat';
import { EMPTY_PROFILE, type ProfileFields } from '../../lib/ai/profile';
import { clarifyText, isPersonal, personalFacts, planPersonal, seasonStatus } from '../../lib/ai/personal';
import * as respondModule from '../../lib/kisaan/respond';

const wheatPB: ProfileFields = {
  ...EMPTY_PROFILE,
  state: 'PB',
  district: 'Ludhiana',
  crops: ['wheat'],
  stages: { wheat: 'growing' },
  water: 'irrigated',
};
afterEach(() => jest.restoreAllMocks());

test('only questions about the farmer’s own farm are personalized', () => {
  expect(isPersonal('When to sow wheat in Punjab?')).toBe(false);
  expect(isPersonal('What should I do for my wheat this week?')).toBe(true);
  expect(isPersonal('मेरी फसल के लिए क्या करूँ?')).toBe(true);
  expect(isPersonal('ਮੇਰੀ ਕਣਕ ਲਈ ਕੀ ਕਰਾਂ?')).toBe(true);
  expect(planPersonal('PM-KISAN status', wheatPB)).toBeUndefined();
});

test('uses confirmed values; the question wins over the profile (EV-236, EV-252)', () => {
  expect(planPersonal('What should I do for my crop?', wheatPB)).toEqual({
    crops: ['wheat'],
    state: 'PB',
    district: 'Ludhiana',
    missing: [],
    blocking: false,
  });
  expect(planPersonal('Is it time to sow my maize in Haryana?', wheatPB)).toMatchObject({
    crops: ['maize'],
    state: 'HR',
    missing: ['stage'],
    blocking: false,
  });
});

test('asks for missing details: crop and region block, stage, water, district and area do not (AC-64)', () => {
  expect(planPersonal('What should I do on my farm?', undefined)).toMatchObject({
    missing: ['crop', 'state', 'district'],
    blocking: true,
  });
  const noStage = { ...wheatPB, stages: {}, water: '' as const, district: '' };
  expect(planPersonal('How often should I irrigate my 5 bigha field?', noStage)).toMatchObject({
    missing: ['stage', 'water', 'district', 'area'],
    blocking: false,
  });
  const text = clarifyText(planPersonal('How often should I irrigate my 5 bigha field?', noStage)!, 'en');
  expect(text).toMatch(/What stage is your Wheat at/);
  expect(text).toMatch(/irrigated or rain-fed/);
  expect(text).toMatch(/Bigha and kanal sizes differ/);
  expect(clarifyText(planPersonal('मेरे खेत में क्या करूँ?', undefined)!, 'hi')).toMatch(/किस फसल/);
});

test('season status matches crop, state and month, and says when the calendar has no season (AC-66, EV-251)', () => {
  expect(seasonStatus('wheat', 'PB', 11, 'en')).toBe('This month is in the Rabi sowing window (Rabi: Oct–Dec / Apr–May).');
  expect(seasonStatus('wheat', 'PB', 4, 'en')).toMatch(/Rabi harvest window/);
  expect(seasonStatus('wheat', 'PB', 7, 'en')).toMatch(/outside the Rabi sowing and harvest windows/);
  const gap = cropKeys.flatMap((c) => regions.map((r) => [c, r] as const)).find(([c, r]) => !seasons.some((s) => s.crop === c && s.state === r));
  expect(gap).toBeDefined();
  expect(seasonStatus(gap![0], gap![1], 6, 'en')).toMatch(/has no .* season for/);
});

test('weather: a dated forecast carries its fetch time; without one the facts say so (AC-65)', async () => {
  const now = Date.parse('2026-12-17T06:30:00Z'); // 12:00 IST
  const plan = planPersonal('What should I do for my crop?', wheatPB)!;
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('offline'));
  const offline = await personalFacts(plan, 'en', now);
  expect(offline.map((f) => f.label)).toEqual(['Wheat', 'Weather']);
  expect(offline[0].text).toMatch(/Punjab · Rabi · Sow Oct–Dec[\s\S]*sowing window/);
  expect(offline[1].text).toBe('No current forecast is available for Ludhiana, so this advice does not use weather.');

  const real = respondModule.respond;
  jest.spyOn(respondModule, 'respond').mockImplementation(async (intent, ...rest) =>
    intent === 'weather'
      ? { matched: true, label: 'Weather', href: '/weather', text: 'Rain looks unlikely in Ludhiana tomorrow.' }
      : real(intent, ...rest),
  );
  const live = await personalFacts(plan, 'en', now);
  expect(live[1]).toMatchObject({ text: 'Rain looks unlikely in Ludhiana tomorrow.', checked: '2026-12-17 12:00 IST' });
  expect(await personalFacts({ ...plan, district: '' }, 'en', now)).toHaveLength(1);
});

test('answers may not promise yield, profit or weather (AC-68)', () => {
  const allowed = new Set<string>();
  expect(checkSentence('This will guarantee a good harvest.', allowed)).toEqual({ ok: false, reason: 'promise' });
  expect(checkSentence('Your profit is assured this season.', allowed)).toEqual({ ok: false, reason: 'promise' });
  expect(checkSentence('It will definitely rain tomorrow.', allowed)).toEqual({ ok: false, reason: 'promise' });
  expect(checkSentence('पैदावार की गारंटी है।', allowed)).toEqual({ ok: false, reason: 'promise' });
  expect(checkSentence('No one can guarantee the yield; it depends on weather.', allowed)).toEqual({ ok: true });
  expect(checkSentence('उपज की गारंटी नहीं दी जा सकती।', allowed)).toEqual({ ok: true });
});

test('profiles saved before stages existed get defaults; stages only for listed crops', async () => {
  const { normalizeProfile } = await import('../../lib/ai/profile');
  const old = { state: 'PB' as const, district: '', crops: ['wheat' as const], landAcres: null };
  expect(normalizeProfile(old)).toMatchObject({ stages: {}, water: '', personalize: true });
  expect(normalizeProfile({ ...old, stages: { wheat: 'sown', rice: 'growing' } }).stages).toEqual({ wheat: 'sown' });
});

test('crop names match whole words and romanized spellings; non-farm questions are not personalized', async () => {
  const { mentionedCrop } = await import('../../lib/kisaan/language');
  expect(mentionedCrop('मुझे खाद बेचना है')).toBeUndefined(); // "बेचना" (to sell) contains "चना" (gram)
  expect(mentionedCrop('चना का भाव')).toBe('gram');
  expect(mentionedCrop('gehu ki buvai kab karein')).toBe('wheat');
  expect(mentionedCrop('sarson ka bhav')).toBe('mustard');
  expect(isPersonal('PM-KISAN status, my bank account is [number removed]')).toBe(false);
  expect(isPersonal('What is the price of my wheat?')).toBe(true);
});
