import { z } from 'zod';
const amount = z.number().positive().max(1e8).multipleOf(0.01);
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d);
export const rentalTerms = z
  .object({
    dailyRate: amount,
    radius: z.number().positive().max(2000),
    operator: z.enum(['Included', 'Not included']),
    fuel: z.enum(['Included', 'Not included']),
    from: day,
    until: day,
    terms: z.string().trim().min(5).max(500),
  })
  .refine((t) => t.from <= t.until);
export type Terms = z.infer<typeof rentalTerms>;
