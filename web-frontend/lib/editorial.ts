import { cropKeys, type Crop } from './crops';
import { z } from 'zod';

const short = z
  .string()
  .trim()
  .min(1)
  .max(180);
const url = z
  .string()
  .url()
  .max(1500)
  .regex(/^https:\/\//i);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(s => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s);
const common = {
  title: short,
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  source: url,
  checkedOn: date,
  expiresAt: z.string().datetime(),
  publishedAt: z.string().datetime()
};
export const workshop = z.object({
  ...common,
  kind: z.literal('workshop'),
  date,
  durationDays: z
    .number()
    .int()
    .min(1)
    .max(365),
  instructor: short,
  category: short,
  description: z
    .string()
    .trim()
    .min(1)
    .max(4000),
  mode: z.enum(['Online', 'Offline', 'Hybrid']),
  location: short.optional(),
  price: z
    .number()
    .nonnegative()
    .max(1e7),
  recording: url.optional(),
  registration: url
});
export type Workshop = z.infer<typeof workshop>;
export function pastWorkshop(w: Workshop, now = Date.now()) {
  return Date.parse(w.date + 'T00:00:00+05:30') + w.durationDays * 86400000 <= now;
}
const news = z.object({
  ...common,
  kind: z.literal('news'),
  author: z.object({ name: short }),
  excerpt: z
    .string()
    .trim()
    .min(1)
    .max(600),
  category: z.enum([
    'agriculture',
    'technology',
    'policy',
    'market',
    'weather',
    'events',
    'livestock',
    'export',
    'farmer-stories'
  ]),
  content: z
    .string()
    .trim()
    .min(1)
    .max(50000),
  tags: z
    .array(short)
    .max(20)
    .default([]),
  image: z.object({ url, alt: short }).optional(),
  featured: z.boolean().default(false),
  readTime: short
});
const section = z.string().trim().min(1).max(4000);
export const cropGuide = z.object({
  ...common, kind: z.literal('crop'), slug: z.enum(cropKeys as [Crop, ...Crop[]]),
  region: short, agronomist: short, credentials: short, description: section,
  climate: section, varieties: section, sowing: section, water: section,
  health: section, harvest: section, economics: section,
});
/** Species a livestock care guide can cover (plan EP-18). */
export const SPECIES = ['cow', 'buffalo', 'goat', 'sheep', 'poultry'] as const;
export type Species = (typeof SPECIES)[number];
/** Sections of a livestock care guide, in display order. */
export const careTopics = {
  feeding: 'Feeding and water',
  housing: 'Housing and shelter',
  hygiene: 'Hygiene and milking',
  health: 'General health and vaccination',
  seasonal: 'Seasonal care',
} as const;
/** General care written for one species and region, reviewed by a named veterinarian before approval. */
export const livestockGuide = z.object({
  ...common, kind: z.literal('livestock'), species: z.enum(SPECIES),
  region: short, veterinarian: short, credentials: short, description: section,
  feeding: section, housing: section, hygiene: section, health: section, seasonal: section,
});
export type LivestockGuide = z.infer<typeof livestockGuide>;
export const draft = z.discriminatedUnion('kind', [workshop, news, cropGuide, livestockGuide]).refine(d => {
  const checked = Date.parse(d.checkedOn + 'T00:00:00+05:30');
  return (
    checked <= Date.now() && Date.parse(d.expiresAt) > Math.max(Date.now(), Date.parse(d.publishedAt))
  );
});
export function publicContent(now = new Date()) {
  return {
    status: 'published',
    publishedAt: { $lte: now },
    expiresAt: { $gt: now },
    source: { $regex: '^https://' },
    checkedOn: { $type: 'string', $ne: '' }
  };
}
