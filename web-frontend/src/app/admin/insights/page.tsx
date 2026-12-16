'use client';
import { useState, useEffect } from 'react';
type Metrics = Record<string, string | number>;
export default function Insights() {
  const [data, setData] = useState<{ first: string; recent: Metrics; current: Metrics }>();
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/insights', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok)
          throw Error(
            r.status === 403 || r.status === 401 ? 'Admin access required.' : 'Metrics unavailable.',
          );
        setData(await r.json());
      })
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="p-10">{error || 'Loading metrics…'}</p>;
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Marketplace and service metrics</h1>
      <p>
        Recent activity covers records created since {data.first} IST. Usage counts reflect requests
        since tracking began and may include repeat visits. Assistant matching does not measure accuracy.
      </p>
      {(['recent', 'current'] as const).map((k) => (
        <section key={k}>
          <h2 className="mb-4 text-xl font-semibold">
            {k === 'recent' ? 'Last 30 calendar days' : 'Current inventory and review queue'}
          </h2>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Object.entries(data[k]).map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-green-50 p-4">
                <dt>{label}</dt>
                <dd className="text-2xl font-bold text-green-900">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </main>
  );
}
