import { decode } from 'jpeg-js';
import { checkPhoto } from '../../lib/ai/image';
import { buildCorpus, cropGuideDocs } from '../../lib/ai/knowledge/corpus';
import { FINDING_JSON_SCHEMA, parseFinding, photoAnswer, type Finding } from '../../lib/ai/photo';
import {
  blankJpeg,
  corruptJpeg,
  darkJpeg,
  gif,
  jpegWithGps,
  leafJpeg,
  leafPng,
  notAnImage,
  oversize,
  smoothJpeg,
} from './eval/photoFixtures';

describe('server photo checks', () => {
  test('accepts one JPEG or PNG and re-encodes it without metadata', () => {
    const jpeg = checkPhoto(leafJpeg(), 'image/jpeg');
    expect(jpeg).toMatchObject({ ok: true, quality: 'ok', width: 320, height: 240 });
    const png = checkPhoto(leafPng(), 'image/png');
    expect(png).toMatchObject({ ok: true, quality: 'ok', width: 160, height: 120 });
    const gps = checkPhoto(jpegWithGps(), 'image/jpeg');
    expect(gps.ok).toBe(true);
    if (!gps.ok) return;
    const sent = Buffer.from(gps.jpeg, 'base64');
    expect(sent.includes(Buffer.from('Exif'))).toBe(false);
    expect(sent.includes(Buffer.from('GPSLatitude'))).toBe(false);
    expect(decode(sent).width).toBe(320);
  });

  test('rejects wrong formats, oversize, corrupt and fake images', () => {
    expect(checkPhoto(gif(), 'image/jpeg')).toEqual({ ok: false, problem: 'format' });
    expect(checkPhoto(notAnImage(), 'image/jpeg')).toEqual({ ok: false, problem: 'format' });
    expect(checkPhoto(leafPng(), 'image/jpeg')).toEqual({ ok: false, problem: 'format' });
    expect(checkPhoto(leafPng(16), 'image/png')).toMatchObject({ ok: false });
    expect(checkPhoto(oversize(), 'image/jpeg')).toEqual({ ok: false, problem: 'size' });
    expect(checkPhoto(corruptJpeg(), 'image/jpeg')).toEqual({ ok: false, problem: 'corrupt' });
    expect(checkPhoto('not base64!', 'image/jpeg')).toEqual({ ok: false, problem: 'corrupt' });
  });

  test('flags dark, blurred and blank photos before any model call', () => {
    expect(checkPhoto(darkJpeg(), 'image/jpeg')).toMatchObject({ ok: true, quality: 'dark' });
    expect(checkPhoto(smoothJpeg(), 'image/jpeg')).toMatchObject({ ok: true, quality: 'blurry' });
    expect(checkPhoto(blankJpeg(), 'image/jpeg')).toMatchObject({ ok: true, quality: 'blank' });
  });
});

const finding = (over: Partial<Finding> = {}): Finding => ({
  retake: 'none',
  crop_seen: 'wheat',
  signs: ['yellowing', 'brown_spots'],
  extent: 'part_of_plant',
  possible_causes: ['nutrient_deficiency', 'fungal_disease'],
  ...over,
});

describe('the model form', () => {
  test('is strict: fixed lists only, no confidence field', () => {
    expect(JSON.stringify(FINDING_JSON_SCHEMA)).not.toMatch(/confiden|probab|score|percent/i);
    expect(parseFinding(JSON.stringify(finding()))).toEqual(finding());
    expect(parseFinding(JSON.stringify({ ...finding(), confidence: 0.99 }))).toBeUndefined();
    expect(parseFinding(JSON.stringify({ ...finding(), possible_causes: ['rust, spray 2 ml per litre'] }))).toBeUndefined();
    expect(parseFinding('not json')).toBeUndefined();
  });
});

// SYNTHETIC TEST FIXTURE, not real agronomy.
const wheatGuide = cropGuideDocs([
  {
    kind: 'crop',
    slug: 'wheat',
    title: 'Wheat guide (fixture)',
    region: 'Punjab',
    agronomist: 'Fixture agronomist',
    credentials: 'PhD (fixture)',
    source: 'https://example.gov.in/fixture/wheat',
    checkedOn: '2026-12-01',
    publishedAt: '2026-12-01T00:00:00.000Z',
    expiresAt: '2027-12-01T00:00:00.000Z',
    description: 'Fixture.',
    climate: 'Fixture.',
    varieties: 'Fixture.',
    sowing: 'Fixture.',
    water: 'Fixture.',
    health: 'Fixture: yellow leaves can come from nitrogen shortage or rust; check both sides of the leaf. Spray 2 ml per litre of fixture chemical. Ask the KVK before any spray.',
    harvest: 'Fixture.',
    economics: 'Fixture.',
  },
]);
const corpus = buildCorpus(wheatGuide);

describe('the answer', () => {
  test('keeps what is visible apart from possible causes, with limits and a referral', () => {
    const a = photoAnswer(finding(), 'what is wrong with my wheat?', 'en', corpus);
    const lines = a.text.split('\n');
    expect(lines[0]).toBe('What the photo shows: yellowing, brown spots.');
    expect(lines[1]).toBe('Possible causes, not a diagnosis: a nutrient deficiency or a fungal disease.');
    expect(a.text).toMatch(/cannot confirm the cause.*no?t? .*percentage/);
    expect(a.text).toMatch(/agriculture officer or Krishi Vigyan Kendra/);
  });

  test('reviewed guidance only for the same crop, without doses', () => {
    const a = photoAnswer(finding(), 'my wheat leaves', 'en', corpus);
    expect(a.text).toMatch(/From the reviewed guide \(Wheat guide \(fixture\)/);
    expect(a.text).toMatch(/nitrogen shortage or rust/);
    expect(a.text).not.toMatch(/2 ml per litre/);
    const potato = photoAnswer(finding({ crop_seen: 'potato' }), 'my potato leaves', 'en', corpus);
    expect(potato.text).not.toMatch(/nitrogen shortage/);
    expect(potato.text).toMatch(/no reviewed treatment guidance for this crop/);
  });

  test('asks when the photo and the note disagree, or the crop is unknown', () => {
    expect(photoAnswer(finding({ crop_seen: 'rice' }), 'my wheat', 'en', corpus).text).toMatch(/looks like Rice, but you wrote Wheat/);
    expect(photoAnswer(finding({ crop_seen: 'unclear' }), '', 'en', corpus).text).toMatch(/Which crop is this/);
  });

  test('widespread or serious damage gets an urgent expert referral', () => {
    expect(photoAnswer(finding({ extent: 'many_plants' }), 'wheat', 'en', corpus)).toMatchObject({ urgent: true });
    expect(photoAnswer(finding({ possible_causes: ['viral_disease'] }), 'wheat', 'en', corpus).urgent).toBe(true);
    expect(photoAnswer(finding(), 'wheat, it is spreading fast', 'en', corpus).urgent).toBe(true);
    expect(photoAnswer(finding(), 'wheat', 'en', corpus).urgent).toBe(false);
  });

  test('retakes and spray questions', () => {
    expect(photoAnswer(finding({ retake: 'too_far', possible_causes: [] }), '', 'hi', corpus)).toMatchObject({ retake: true });
    expect(photoAnswer(finding(), 'wheat, which spray mixture and dose?', 'en', corpus).text).toMatch(/does not give spray mixtures, chemicals or doses/);
    const pa = photoAnswer(finding(), 'ਕਣਕ', 'pa', corpus).text;
    expect(pa).toMatch(/ਫੋਟੋ ਵਿੱਚ ਦਿਸ ਰਿਹਾ ਹੈ/);
  });
});
