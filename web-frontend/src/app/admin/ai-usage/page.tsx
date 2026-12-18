'use client';
import { useEffect, useState } from 'react';

type Usage = {
  switches: Record<string, boolean>;
  limits: Record<string, number>;
  models: Record<string, string>;
  days: { day: string; queries: number; tokens: number }[] | null;
};

/** Admin view of Kisaan AI switches, limits and daily usage (totals only). */
export default function AiUsage() {
  const [data, setData] = useState<Usage>();
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/admin/ai/usage', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error(r.status === 401 || r.status === 403 ? 'Admin access required.' : 'Usage unavailable.');
        setData(await r.json());
      })
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="p-10">{error || 'Loading…'}</p>;
  const tokenLimit = data.limits.siteTokensPerDay;
  const queryLimit = data.limits.siteQueriesPerDay;
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Kisaan AI usage</h1>
      <p>
        <a href="/kisaan-ai" className="font-semibold text-green-800 underline">
          Open Kisaan AI
        </a>{' '}
        (admins only until release)
      </p>
      <p>
        Site totals per India day. Users, questions and answers are not shown. Switches and limits are set in the server
        environment; see docs/KISAANMELA-AI-RELEASE.md to change them or switch a feature off.
      </p>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Switches</h2>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {Object.entries(data.switches).map(([name, on]) => (
            <li key={name} className="rounded-lg border p-3">
              {name}: <strong className={on ? 'text-green-800' : 'text-gray-600'}>{on ? 'on' : 'off'}</strong>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Last 7 days</h2>
        {data.days ? (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b">
                <th className="py-2">Day</th>
                <th>AI queries (limit {queryLimit})</th>
                <th>Tokens (limit {tokenLimit.toLocaleString('en-IN')})</th>
              </tr>
            </thead>
            <tbody>
              {data.days.map((d) => (
                <tr key={d.day} className="border-b">
                  <td className="py-2">{d.day}</td>
                  <td>{d.queries}</td>
                  <td>
                    {d.tokens.toLocaleString('en-IN')} ({Math.round((d.tokens / tokenLimit) * 100)}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Usage store unavailable.</p>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Limits and models</h2>
        <dl className="grid grid-cols-2 gap-2">
          {Object.entries({ ...data.limits, ...data.models }).map(([k, v]) => (
            <div key={k} className="rounded-lg border p-3">
              <dt className="text-sm text-gray-600">{k}</dt>
              <dd className="font-semibold">{String(v)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
