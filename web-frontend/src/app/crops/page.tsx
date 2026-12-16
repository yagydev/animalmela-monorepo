import Link from 'next/link';
import { calendarSource, cropKeys, crops, describe, includesMonth, matches, months, regions, seasons, states } from '@/lib/crops';

export const metadata = {
  title: 'Crop knowledge centre and seasonal calendar | Kisaan Mela',
  description: 'Compare sowing and harvest months for ten Indian crops across five states.',
  alternates: { canonical: '/crops' },
};
const field = 'mt-1 block w-full rounded-lg border bg-white p-3 text-gray-900';
type Query = Record<string, string | string[] | undefined>;

export default async function Crops({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const state = regions.find(k => k === query.state) || '';
  const month = months.findIndex(m => m === query.month) + 1;
  const activity = ['sow', 'harvest'].find(k => k === query.activity) || '';
  const term = typeof query.q === 'string' ? query.q.trim().slice(0, 60) : '';
  const current = months[new Date(Date.now() + 19800000).getUTCMonth()];
  const cards = cropKeys.map(key => ({
    key, rows: seasons.filter(r => r.crop === key && (!state || r.state === state) && matches(r, month, activity))
  })).filter(c => c.rows.length && crops[c.key].join(' ').toLowerCase().includes(term.toLowerCase()));

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-gray-900">
    <header className="rounded-2xl bg-green-900 p-6 text-white sm:p-9">
      <p className="mb-2 font-medium text-green-100">Crop knowledge centre · फसल ज्ञान केंद्र</p>
      <h1 className="text-3xl font-bold sm:text-4xl">Seasonal crop calendar</h1>
      <p className="mt-3 max-w-2xl">Find sowing and harvest months by state. Select a crop to compare the full year and check market prices.</p>
      <Link className="mt-4 inline-block rounded-lg bg-white px-4 py-3 font-semibold text-green-900"
        href={'/crops?month=' + current + (state ? '&state=' + state : '')}>See this month · {current} →</Link>
    </header>
    <form className="grid items-end gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
      <label>Crop or group<input className={field} type="search" name="q" defaultValue={term} maxLength={60} placeholder="Wheat, गेहूँ, pulse" /></label>
      <label>State<select className={field} name="state" defaultValue={state}>
        <option value="">All five states</option>{regions.map(k => <option key={k} value={k}>{states[k]}</option>)}
      </select></label>
      <label>Month<select className={field} name="month" defaultValue={months[month - 1] || ''}>
        <option value="">Full year</option>{months.map(m => <option key={m}>{m}</option>)}
      </select></label>
      <label>Activity<select className={field} name="activity" defaultValue={activity}>
        <option value="">Both activities</option><option value="sow">Sowing</option><option value="harvest">Harvest</option>
      </select></label>
      <button className="rounded-lg bg-green-800 px-5 py-3 font-semibold text-white">Show calendar</button>
    </form>
    <div className="flex justify-between">
      <h2 className="text-xl font-semibold">{cards.length} {cards.length === 1 ? 'crop' : 'crops'}{state && ' in ' + states[state]}{month > 0 && ' · ' + months[month - 1]}</h2>
      <Link href="/crops" className="text-green-800 underline">Reset filters</Link>
    </div>
    {!cards.length && <p>No matching calendar entries. Try another month or a broader search.</p>}
    <div className="grid gap-5 md:grid-cols-2">
      {cards.map(({ key, rows }) => <article key={key} className="rounded-xl border bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link className="py-2 text-xl font-bold text-green-900 hover:underline" href={'/crops/' + key}>
            {crops[key][0]} · <span lang="hi">{crops[key][1]}</span> →
          </Link>
          <span className="text-sm text-gray-600">{crops[key][3]}</span>
        </div>
        <table className="w-full text-left text-sm">
          <thead><tr><th className="py-2">State / season</th><th>Sowing</th><th>Harvest</th></tr></thead>
          <tbody>{rows.map(r => <tr className="border-t" key={r.state + r.season}>
            <th className="py-2 font-medium">{states[r.state]}<span className="block text-xs text-gray-600">{r.season}</span></th>
            <td className={includesMonth(r.sow, month) ? 'bg-emerald-50 font-bold text-emerald-900' : ''}>{describe(r.sow)}</td>
            <td className={includesMonth(r.harvest, month) ? 'bg-amber-50 font-bold text-amber-900' : ''}>{describe(r.harvest)}</td>
          </tr>)}</tbody>
        </table>
      </article>)}
    </div>
    <p className="text-sm text-gray-700">Source · <a href={calendarSource + '#page=443'} className="underline">Agricultural Statistics at a Glance 2024–25, appendices V and VII</a>. Windows are rounded to whole months. Coverage varies by crop. Check local weather, variety and district guidance before choosing field dates.</p>
  </main>;
}
