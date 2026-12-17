'use client';
import { useState } from 'react';
import { notices, type Slot } from '@/lib/forecast';

type Place = { name: string; state?: string; lat: number; lon: number };
type Result = { provider: string; slots: Slot[]; name: string; fetchedAt: number };
const button = 'rounded-lg bg-green-800 px-4 py-3 font-semibold text-white';
const stamp = (ms: number) =>
  new Date(ms).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export default function Weather() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [data, setData] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [limits, setLimits] = useState([60, 30, 38]);
  async function load(input: object) {
    setBusy(true);
    setError('');
    setData(undefined);
    setPlaces([]);
    try {
      const res = await fetch('/api/forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error);
      if (body.places) {
        if (!body.places.length) throw Error('Town not found. Try a nearby town.');
        setPlaces(body.places);
      } else setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Forecast unavailable');
    } finally {
      setBusy(false);
    }
  }
  function locate() {
    if (!navigator.geolocation) return setError('Location unavailable. Search by town.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        load({
          lat: Number(pos.coords.latitude.toFixed(2)),
          lon: Number(pos.coords.longitude.toFixed(2)),
        }),
      () => {
        setBusy(false);
        setError('Location unavailable. Search by town.');
      },
      { timeout: 10000 },
    );
  }
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Farm weather · मौसम</h1>
      <p>
        Hourly or three-hour outlook, up to five days. Search by town or share rounded coordinates with
        OpenWeather. Supported towns can use MET Norway forecasts.
      </p>
      <form
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void load({ city: new FormData(e.currentTarget).get('city') });
        }}
      >
        <input
          className="min-w-0 flex-1 rounded border p-3"
          aria-label="Town"
          name="city"
          required
          minLength={2}
          placeholder="Town or city in India"
        />
        <button disabled={busy} className={button}>
          Search
        </button>
        <button disabled={busy} className="rounded border p-3" type="button" onClick={locate}>
          Use my location
        </button>
      </form>
      {busy && <p role="status">Checking weather…</p>}
      {error && <p role="alert">{error}</p>}
      {places.map((p, i) => (
        <button
          key={i}
          className="mr-3 rounded border p-3"
          onClick={() => load({ lat: p.lat, lon: p.lon })}
        >
          {p.name}, {p.state} ({p.lat.toFixed(2)}, {p.lon.toFixed(2)})
        </button>
      ))}
      <p className="text-sm">
        Sources · <a href="https://api.met.no/">MET Norway</a> and{' '}
        <a href="https://www.geonames.org/">GeoNames</a> (summarised and rounded,{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) ·
        <a className="underline" href="https://openweathermap.org/api/forecast5">
          OpenWeather
        </a>
        . These on-page alerts use your thresholds. For official warnings check{' '}
        <a className="underline" href="https://mausam.imd.gov.in/">
          IMD
        </a>
        .
      </p>
      {data && (
        <>
          <h2 className="text-xl font-semibold">
            {data.name} · {data.provider} · Retrieved {stamp(data.fetchedAt)} IST
          </h2>
          {data.provider === 'MET Norway' && (
            <p>Hourly rainfall amounts only. Probability alerts unavailable.</p>
          )}
          <fieldset className="grid gap-3 rounded-lg bg-green-50 p-4 sm:grid-cols-3">
            <legend>Alert thresholds</legend>
            {['Precipitation (%)', 'Wind (km/h)', 'Heat (°C)'].map((label, i) => (
              <label key={label}>
                {label}
                <input
                  className="block w-full rounded border p-2"
                  type="number"
                  min={1}
                  max={[100, 200, 60][i]}
                  disabled={i === 0 && data.provider === 'MET Norway'}
                  value={limits[i]}
                  onChange={(e) =>
                    setLimits(
                      limits.map((v, n) =>
                        i === n ? Math.min([100, 200, 60][i], Math.max(1, Number(e.target.value))) : v,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
          {Array.from(new Set(data.slots.map((s) => s.day))).map((day) => {
            const slots = data.slots.filter((s) => s.day === day);
            const temps = slots.map((s) => s.temp);
            return (
              <article className="space-y-2 rounded-xl border bg-white p-4" key={day}>
                <h3 className="text-lg font-bold">
                  {day} · {Math.min(...temps)}–{Math.max(...temps)}°C
                </h3>
                <p>
                  {slots.reduce((n, s) => n + s.rain, 0).toFixed(1)} mm forecast rain across{' '}
                  {slots.length} intervals
                </p>
                {notices(slots, limits[0], limits[1], limits[2]).map((n) => (
                  <p key={n} className="rounded bg-amber-50 p-2">
                    {n}
                  </p>
                ))}
                <details>
                  <summary className="cursor-pointer text-green-800">Forecast details (IST)</summary>
                  {slots.map((s) => (
                    <p className="border-t py-2 text-sm" key={s.at}>
                      {stamp(s.at)} · {s.description} · {s.temp}°C ·{' '}
                      {s.probability === null ? s.rain + ' mm' : 'Precipitation ' + s.probability + '%'}{' '}
                      · Wind {s.wind} km/h · Humidity {s.humidity}%
                    </p>
                  ))}
                </details>
              </article>
            );
          })}
        </>
      )}
    </main>
  );
}
