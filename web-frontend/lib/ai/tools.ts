import { z } from 'zod';
import { cropKeys, regions, type Crop } from '../crops';
import { cropLabel } from '../kisaan/language';
import { respond, type Reply } from '../kisaan/respond';
import { SCHEME_GUIDES } from '../schemes/schemeGuides';
import type { Language, ToolCall, ToolSpec } from '../../src/modules/ai/contracts';

/**
 * Tools the chat model may ask for. Each one runs the site's existing, tested answer code
 * (`respond`): no new data source, no free-text queries. Arguments are fixed lists (crops, states,
 * schemes) except place names, which are letters only, like the town field on /kisaan-ai.
 */

const crop = z.enum(cropKeys as [Crop, ...Crop[]]);
const state = z.enum(regions as [string, ...string[]]);
const place = z
  .string()
  .trim()
  .max(70)
  .regex(/^[\p{L}\p{M} .'-]*$/u);
const schemeSlugs = SCHEME_GUIDES.map((g) => g.slug) as [string, ...string[]];

/** Searches the knowledge base; returns cited evidence, or nothing when it abstains. */
export type KnowledgeSearch = (query: string) => Promise<Reply[]>;
type Ctx = { question: string; language: Language; knowledge?: KnowledgeSearch };
type Tool<T extends z.ZodTypeAny> = {
  spec: ToolSpec;
  args: T;
  run(args: z.infer<T>, ctx: Ctx): Promise<Reply | Reply[]>;
};
const tool = <T extends z.ZodTypeAny>(t: Tool<T>) => t;

const strictObject = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

export const TOOLS = {
  search_knowledge: tool({
    spec: {
      name: 'search_knowledge',
      description:
        'Search the reviewed KisaanMela knowledge base (scheme guides, crop calendars, agronomist-reviewed crop guides). Use once, with a short rephrased English query, when FOUND is missing or does not answer the question.',
      parameters: strictObject({ query: { type: 'string', description: 'Short English search query.' } }),
    },
    args: z.object({ query: z.string().trim().min(3).max(200) }).strict(),
    run: async ({ query }, ctx) => (ctx.knowledge ? ctx.knowledge(query) : []),
  }),
  scheme_guide: tool({
    spec: {
      name: 'scheme_guide',
      description:
        'Checked guide to a central government farm scheme: purpose, benefits, eligibility, documents, how to apply, status check.',
      parameters: strictObject({ scheme: { type: 'string', enum: schemeSlugs } }),
    },
    args: z.object({ scheme: z.enum(schemeSlugs) }).strict(),
    // The question picks the relevant passages of the guide.
    run: ({ scheme }, ctx) => respond(scheme, ctx.question, '', '', ctx.language, false),
  }),
  crop_calendar: tool({
    spec: {
      name: 'crop_calendar',
      description: 'Sowing and harvest months for a crop in a state, from the state crop calendar.',
      parameters: strictObject({
        crop: { type: 'string', enum: cropKeys },
        state: { type: 'string', enum: regions },
      }),
    },
    args: z.object({ crop, state }).strict(),
    // The crop name alone as the question keeps respond on the calendar path, not the price path.
    run: ({ crop, state }, ctx) => respond(crop, cropLabel(crop, 'en'), state, '', ctx.language, false),
  }),
  mandi_prices: tool({
    spec: {
      name: 'mandi_prices',
      description:
        'Latest Agmarknet mandi (wholesale market) prices for a crop in a state, optionally one district, with the MSP where one exists.',
      parameters: strictObject({
        crop: { type: 'string', enum: cropKeys },
        state: { type: 'string', enum: regions },
        district: { type: 'string', description: 'District name, or empty for the whole state.' },
      }),
    },
    args: z.object({ crop, state, district: place }).strict(),
    run: ({ crop, state, district }, ctx) =>
      respond(crop, cropLabel(crop, 'en') + ' price', state, district, ctx.language, true),
  }),
  weather_forecast: tool({
    spec: {
      name: 'weather_forecast',
      description: 'Weather forecast summary for an Indian town: today, tomorrow, or the next days.',
      parameters: strictObject({
        town: { type: 'string' },
        state: { type: 'string', enum: [...regions, ''], description: 'State code, or empty if unknown.' },
        day: { type: 'string', enum: ['today', 'tomorrow', 'next_days'] },
      }),
    },
    args: z
      .object({
        town: place.min(2),
        state: z.union([state, z.literal('')]),
        day: z.enum(['today', 'tomorrow', 'next_days']),
      })
      .strict(),
    // A failed forecast is kept as a fact, so the answer says weather was not available instead of
    // leaving it out silently (plan EV-044).
    run: async ({ town, state, day }, ctx) => {
      const r = await respond('weather', day === 'next_days' ? 'forecast' : day, state, town, ctx.language, false);
      return { ...r, matched: true };
    },
  }),
};
export type ToolName = keyof typeof TOOLS;
export const TOOL_SPECS: ToolSpec[] = Object.values(TOOLS).map((t) => t.spec);

/** At most this many tool calls are run for one question. */
export const MAX_TOOL_CALLS = 3;
const TOOL_TIMEOUT_MS = 10000;

export type ToolResult = { name: ToolName; reply: Reply };
/** Reformulate the knowledge search at most once per question (plan: no free-form recursion). */
const ONCE: ToolName[] = ['search_knowledge'];

/**
 * Runs the model's tool calls: unknown tools, invalid arguments and repeated calls are dropped,
 * at most MAX_TOOL_CALLS run, each with a timeout. Failures and unmatched replies are left out,
 * so only checked facts reach the answer.
 */
export async function runTools(calls: ToolCall[], ctx: Ctx): Promise<ToolResult[]> {
  const seen = new Set<string>();
  const valid: { name: ToolName; args: unknown }[] = [];
  for (const call of calls) {
    if (valid.length >= MAX_TOOL_CALLS) break;
    if (!Object.prototype.hasOwnProperty.call(TOOLS, call.name)) continue;
    const name = call.name as ToolName;
    if (ONCE.includes(name) && valid.some((v) => v.name === name)) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(call.arguments);
    } catch {
      continue;
    }
    const parsed = TOOLS[name].args.safeParse(raw);
    if (!parsed.success) continue;
    const key = name + JSON.stringify(parsed.data);
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ name, args: parsed.data });
  }
  const settled = await Promise.all(
    valid.map(async ({ name, args }) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const run = TOOLS[name].run as (a: unknown, c: Ctx) => Promise<Reply | Reply[]>;
        const out = await Promise.race([
          run(args, ctx),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(Error('Tool timed out')), TOOL_TIMEOUT_MS);
          }),
        ]);
        return (Array.isArray(out) ? out : [out]).filter((r) => r.matched).map((reply) => ({ name, reply }));
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return settled.flat();
}
