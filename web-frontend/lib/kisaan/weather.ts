import { z } from 'zod';
import towns from './towns.json';
import { forecast, place } from '../forecast';
import { indiaDay } from '../mandi';

// GeoNames cities15000, India subset, rounded to three decimals. CC BY 4.0.
const places = Object.entries(towns)
  .map(([name, [state, lat, lon]]) => ({
    name,
    state: String(state),
    lat: Number(lat),
    lon: Number(lon),
    country: 'IN',
  }))
  .sort((a, b) => b.name.length - a.name.length);
export function townIn(q: string) {
  const names: Record<string, string> = {
    मथुरा: 'Mathura',
    ਮਥੁਰਾ: 'Mathura',
    लुधियाना: 'Ludhiana',
    ਲੁਧਿਆਣਾ: 'Ludhiana',
    अमृतसर: 'Amritsar',
    ਅੰਮ੍ਰਿਤਸਰ: 'Amritsar',
    दिल्ली: 'Delhi',
    ਦਿੱਲੀ: 'Delhi',
    जयपुर: 'Jaipur',
    लखनऊ: 'Lucknow',
    भोपाल: 'Bhopal',
    करनाल: 'Karnal',
    पटियाला: 'Patiala',
    ਪਟਿਆਲਾ: 'Patiala',
  };
  const alias = Object.keys(names).find((k) => q.includes(k));
  const text = ' ' + q.toLowerCase().replace(/[^a-z-]+/g, ' ') + ' ';
  return alias
    ? names[alias]
    : places.find((p) => text.includes(' ' + p.name.toLowerCase() + ' '))?.name;
}
const point = z.object({
  time: z.string(),
  data: z.object({
    instant: z.object({
      details: z.object({
        air_temperature: z.number(),
        wind_speed: z.number().nonnegative(),
        relative_humidity: z.number(),
      }),
    }),
    next_1_hours: z
      .object({ details: z.object({ precipitation_amount: z.number().nonnegative() }) })
      .optional(),
  }),
});
export function metSlots(times: unknown, now = Date.now()) {
  return point
    .array()
    .parse(times)
    .flatMap(({ time, data }) => {
      const at = Date.parse(time),
        d = data.instant.details;
      if (!Number.isFinite(at) || at < now || at > now + 120 * 3600000 || !data.next_1_hours) return [];
      return [
        {
          at,
          day: indiaDay(at),
          temp: d.air_temperature,
          humidity: d.relative_humidity,
          wind: Math.round(d.wind_speed * 3.6),
          probability: null,
          rain: data.next_1_hours.details.precipitation_amount,
          description: 'Hourly forecast',
        },
      ];
    });
}
async function openWeather(path: string, params: Record<string, string>) {
  const key = process.env.OPENWEATHER_API_KEY;
  if (!key) throw Error('No provider');
  const res = await fetch(
    'https://api.openweathermap.org/' + path + '?' + new URLSearchParams({ ...params, appid: key }),
    { cache: 'no-store', signal: AbortSignal.timeout(6500) },
  );
  if (!res.ok) throw Error('Provider unavailable');
  return res.json();
}
export async function findPlaces(city: string) {
  const candidates = places.filter((p) => p.name.toLowerCase() === city.trim().toLowerCase());
  if (candidates.length) return candidates;
  if (!process.env.OPENWEATHER_API_KEY) return [];
  const matches = await openWeather('geo/1.0/direct', { q: city + ',IN', limit: '5' });
  return place.array().parse(matches.filter((m: { country: string }) => m.country === 'IN'));
}
export async function outlook(lat: number, lon: number) {
  const known = places.find((p) => p.lat === lat && p.lon === lon);
  try {
    const data = await openWeather('data/2.5/forecast', {
      lat: String(lat),
      lon: String(lon),
      units: 'metric',
    });
    if (data.city?.country !== 'IN') throw Error('Outside coverage');
    const slots = forecast(data.list);
    if (!slots.length) throw Error('Empty');
    return {
      slots,
      name: known?.name || String(data.city.name),
      provider: 'OpenWeather',
      fetchedAt: Date.now(),
    };
  } catch {
    // Limit fallback requests to a finite set of town centres. Never forward device coordinates.
    if (!known) throw Error('Select a supported town');
    const res = await fetch(
      'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + lat + '&lon=' + lon,
      {
        headers: { 'User-Agent': 'KisaanMela/1.0 https://www.kisaanmela.com/contact' },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) throw Error('Forecast unavailable');
    const slots = metSlots((await res.json()).properties.timeseries);
    if (!slots.length) throw Error('Empty');
    return { slots, name: known.name, provider: 'MET Norway', fetchedAt: Date.now() };
  }
}
