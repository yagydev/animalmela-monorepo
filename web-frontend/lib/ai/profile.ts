import { z } from 'zod';
import { cropKeys, crops, regions, states, type Crop, type Region } from '../crops';

/**
 * The farmer's confirmed farm profile: schema and helpers with no server dependencies, so the
 * /kisaan-ai page can use them too. Storage is in memory.ts.
 */

export const STAGES = ['not-sown', 'sown', 'growing', 'harvest'] as const;
export type Stage = (typeof STAGES)[number];
const STAGE_TEXT: Record<Stage, string> = {
  'not-sown': 'not sown yet',
  sown: 'recently sown',
  growing: 'growing',
  harvest: 'ready for harvest',
};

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
    /** Growth stage of each listed crop, as the farmer gave it. */
    stages: z.record(z.enum(cropKeys as [Crop, ...Crop[]]), z.enum(STAGES)).default({}),
    /** Irrigated or rain-fed, as the farmer gave it; '' when not given. */
    water: z.enum(['', 'irrigated', 'rainfed']).default(''),
    /** The farmer can keep the profile but switch off its use in answers (AC-63). */
    personalize: z.boolean().default(true),
    /** Language the farmer chose in the profile form; '' when not chosen. Never inferred (AC-42, EV-145). */
    language: z.enum(['', 'en', 'hi', 'pa', 'te']).default(''),
  })
  .strict();
export type ProfileFields = z.output<typeof profileSchema>;
export type Profile = ProfileFields & { version: number; updatedAt: Date };
export const EMPTY_PROFILE: ProfileFields = {
  state: '',
  district: '',
  crops: [],
  landAcres: null,
  stages: {},
  water: '',
  personalize: true,
  language: '',
};

/** Profiles saved before a field existed get its default; stages only for listed crops. */
export function normalizeProfile<T extends Partial<ProfileFields>>(p: T): T & ProfileFields {
  const out = { ...EMPTY_PROFILE, ...p } as T & ProfileFields;
  out.language ??= '';
  out.stages = Object.fromEntries(Object.entries(out.stages ?? {}).filter(([c]) => out.crops.includes(c as Crop)));
  return out;
}


/** A readable description of the confirmed profile for the model, or '' when empty. */
export function describeProfile(p?: ProfileFields): string {
  if (!p) return '';
  const parts = [
    p.state ? 'State: ' + states[p.state] : '',
    p.district ? 'District: ' + p.district : '',
    p.crops.length
      ? 'Crops: ' + p.crops.map((c) => crops[c][0] + (p.stages?.[c] ? ' (' + STAGE_TEXT[p.stages[c]!] + ')' : '')).join(', ')
      : '',
    p.landAcres ? 'Land: ' + p.landAcres + ' acres' : '',
    p.water ? 'Water: ' + (p.water === 'irrigated' ? 'irrigated' : 'rain-fed') : '',
  ].filter(Boolean);
  return parts.join('. ');
}
