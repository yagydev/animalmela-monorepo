/**
 * Telugu: every fixed Kisaan AI message has a Telugu entry, and Telugu questions route like the
 * Hindi and Punjabi ones. Telugu text is machine-written and needs native-speaker review.
 */
import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { TELUGU, telugu } from '../../lib/kisaan/telugu';
import { cropLabel, localCalendar, mentionedCrop, regionIn, stateLabel, topic, translator } from '../../lib/kisaan/language';
import { respond } from '../../lib/kisaan/respond';
import { SCHEME_GUIDES } from '../../lib/schemes/schemeGuides';
import { passages } from '../../lib/kisaan/guides';
import { isSupportQuestion, supportMatch } from '../../lib/ai/support';
import { languageSchema } from '../../src/modules/ai/contracts';

const ROOT = path.join(__dirname, '../..');
const DIRS = ['src/app/kisaan-ai', 'lib/kisaan', 'lib/ai', 'src/app/api/ai', 'src/app/api/assistant'];
const TELUGU_SCRIPT = /[\u0C00-\u0C7F]/;
const OTHER_INDIC = /[\u0900-\u097F\u0A00-\u0A7F]/;

/** Every t('en', 'hi', 'pa') call whose English is fixed text and that passes no Telugu of its own. */
function fixedMessages() {
  const files: string[] = [];
  const walk = (d: string) =>
    fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name)) files.push(p);
    });
  DIRS.forEach((d) => walk(path.join(ROOT, d)));
  const found: { where: string; en: string }[] = [];
  for (const f of files) {
    const src = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 't' && n.arguments.length === 3) {
        const a = n.arguments[0];
        if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a))
          found.push({ where: path.relative(ROOT, f) + ':' + (src.getLineAndCharacterOfPosition(n.getStart()).line + 1), en: a.text });
      }
      ts.forEachChild(n, visit);
    };
    visit(src);
  }
  return found;
}

describe('Telugu text', () => {
  it('has a Telugu entry for every fixed message', () => {
    const messages = fixedMessages();
    expect(messages.length).toBeGreaterThan(150);
    expect(messages.filter((m) => !(m.en in TELUGU)).map((m) => m.where + ' ' + m.en)).toEqual([]);
  });

  it('is written in Telugu script, without Hindi or Punjabi letters', () => {
    for (const [en, te] of Object.entries(TELUGU)) {
      if (!en.trim()) continue;
      expect(OTHER_INDIC.test(te)).toBe(false);
      expect(TELUGU_SCRIPT.test(te) || te === en).toBe(true);
    }
  });

  it('uses the fourth argument when text is built from values, else the dictionary', () => {
    const t = translator('te');
    expect(t('Ask', 'पूछें', 'ਪੁੱਛੋ')).toBe('అడగండి');
    expect(t('x 5', 'x 5', 'x 5', 'y 5')).toBe('y 5');
    expect(telugu('Not a known message')).toBe('Not a known message');
    expect(translator('pa')('Ask', 'पूछें', 'ਪੁੱਛੋ', 'అడగండి')).toBe('ਪੁੱਛੋ');
  });

  it('accepts te wherever a language is checked', () => {
    expect(languageSchema.parse('te')).toBe('te');
  });

  it('names crops and states in Telugu and finds them in questions', () => {
    expect(cropLabel('rice', 'te')).toBe('వరి');
    expect(stateLabel('PB', 'te')).toBe('పంజాబ్');
    expect(mentionedCrop('వరిలో పురుగు')).toBe('rice'); // with a case ending
    expect(mentionedCrop('పత్తి ధర')).toBe('cotton');
    expect(regionIn('పంజాబ్‌లో గోధుమ')).toBe('PB');
  });

  it('puts the crop calendar into Telugu', () => {
    const text = localCalendar('Punjab · Rabi · Sow Oct–Nov · Harvest Apr–May', 'te');
    expect(text).toBe('పంజాబ్ · రబీ · విత్తడం అక్టోబర్–నవంబర్ · కోత ఏప్రిల్–మే');
  });
});

describe('Telugu routing', () => {
  it.each([
    ['హర్యానాలో గోధుమ ధర ఎంత?', 'wheat'],
    ['రేపు వర్షం పడుతుందా?', 'weather'],
    ['ట్రాక్టర్ అద్దెకు కావాలి', 'rentals'],
    ['పీఎం కిసాన్ వాయిదా', 'pm-kisan'],
    ['పంట బీమా ఎలా పొందాలి', 'pmfby'],
    ['రైతులకు ప్రభుత్వ పథకాలు', 'schemes'],
    ['నా ఆవు నిలబడలేకపోతోంది', 'vet'],
    ['పత్తికి ఏ పురుగుమందు వాడాలి', 'expert'],
    ['నా ఖాతాలో లాగిన్ కావడం లేదు', 'support'],
  ])('%s → %s', (q, expected) => {
    expect(topic(q)).toBe(expected);
  });

  it('answers Telugu support questions from the help pages', () => {
    expect(supportMatch('ఓటీపీ రావడం లేదు')?.id).toBe('sign-in');
    expect(supportMatch('నాకు రీఫండ్ కావాలి')?.id).toBe('refund');
    expect(isSupportQuestion('నా ఖాతా తొలగించండి')).toBe(true);
  });
});

describe('Telugu guide answers', () => {
  it('never shows Hindi or Punjabi text', async () => {
    for (const [intent, q] of [
      ['weather', 'వాతావరణం'],
      ['rentals', 'ట్రాక్టర్ అద్దె'],
      ['support', 'సహాయం'],
      [undefined, 'ఏదో'],
    ] as const) {
      const r = await respond(intent, q, '', '', 'te', false);
      expect(OTHER_INDIC.test(r.text + r.label)).toBe(false);
    }
  });

  it('labels English scheme facts as an English summary', () => {
    const g = SCHEME_GUIDES.find((s) => s.slug === 'pm-kisan')!;
    const lines = passages(g, 'అర్హత', 'te');
    expect(lines[0]).toMatch(TELUGU_SCRIPT);
    expect(lines.slice(1).join(' ')).not.toMatch(OTHER_INDIC);
  });
});
