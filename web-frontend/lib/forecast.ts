import { z } from 'zod';

const coordinates = { lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) };
export const place = z.object({
  ...coordinates,
  name: z.string(),
  state: z.string().optional(),
  country: z.literal('IN'),
});
export const locationQuery = z.union([
  z.object({
    city: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[^0-9,<>]+$/),
  }),
  z.object(coordinates),
]);
const intervals = z.array(
  z.object({
    dt: z.number().int().positive().max(1e10),
    main: z.object({ temp: z.number(), humidity: z.number().min(0).max(100) }),
    wind: z.object({ speed: z.number().nonnegative() }),
    pop: z.number().min(0).max(1),
    rain: z.object({ '3h': z.number().nonnegative() }).optional(),
    weather: z.array(z.object({ description: z.string() })).min(1),
  }),
);
export function forecast(input: unknown, now = Date.now()) {
  const seen = new Set<number>();
  return intervals
    .parse(input)
    .filter((r) => {
      if (seen.has(r.dt) || r.dt * 1000 < now || r.dt * 1000 > now + 120 * 3600000) return false;
      seen.add(r.dt);
      return true;
    })
    .sort((a, b) => a.dt - b.dt)
    .map((r) => ({
      at: r.dt * 1000,
      day: new Date(r.dt * 1000 + 19800000).toISOString().slice(0, 10),
      temp: r.main.temp,
      humidity: r.main.humidity,
      wind: Math.round(r.wind.speed * 3.6),
      probability: Math.round(r.pop * 100),
      rain: r.rain?.['3h'] ?? 0,
      description: r.weather[0].description,
    }));
}
export type Slot = Omit<ReturnType<typeof forecast>[number], 'probability'> & {probability:number|null};
export function notices(slots: Slot[], rain: number, wind: number, heat: number) {
  const output: string[] = [];
  if (slots.some((r) => r.probability !== null && r.probability >= rain))
    output.push('Precipitation chance reaches your target. Review irrigation plans.');
  if (slots.some((r) => r.wind >= wind))
    output.push('Wind reaches your target. Check field conditions before work.');
  if (slots.some((r) => r.temp >= heat))
    output.push('Temperature reaches your target. Check local heat advisories.');
  return output;
}
