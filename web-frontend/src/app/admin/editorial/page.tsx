'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { cropKeys, crops, topics } from '@/lib/crops';
import { SPECIES, careTopics } from '@/lib/editorial';
import type { z } from 'zod';
import type { draft } from '@/lib/editorial';

type Content = z.infer<typeof draft>;
type Entry = {
  slug: string;
  title: string;
  revision?: number;
  status: string;
  snapshot?: Content;
  history?: Content[];
  audit?: { action: string; at: string; revision: number }[];
};
const endpoint = '/api/cms/editorial';
const field = 'mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2';
const button = 'rounded-md bg-green-800 px-4 py-2 font-medium text-white disabled:opacity-50';
const next: Record<string, string> = {
  draft: 'review', review: 'approve', approved: 'publish', published: 'archive'
};

async function request(path: string, body?: unknown) {
  const response = await fetch(endpoint + path, {
    cache: 'no-store',
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load content.');
  return result;
}

export default function Editorial() {
  const [kind, setKind] = useState<Content['kind']>('news');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entry, setEntry] = useState<Entry>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const data = entry?.snapshot;
  const news = data?.kind === 'news' ? data : undefined;
  const guide = data?.kind === 'crop' ? data : undefined;
  const course = data?.kind === 'workshop' ? data : undefined;
  const care = data?.kind === 'livestock' ? data : undefined;
  const status = entry?.status || '';
  const locked = status === 'published';

  async function load(type: Content['kind'], slug?: string, body?: unknown) {
    setError('');
    setBusy(true);
    try {
      if (body) await request('', body);
      const query = '?kind=' + type;
      const list = await request(query);
      const selected = slug ? await request(query + '&slug=' + encodeURIComponent(slug)) : null;
      setKind(type);
      setEntries(list.data);
      setEntry(selected?.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load content.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { void load('news'); }, []);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (key: string) => String(form.get(key) || '').trim();
    const slug = value('slug');
    const content = {
      ...Object.fromEntries(form), kind, slug,
      publishedAt: new Date(value('publishedAt')).toISOString(),
      expiresAt: new Date(value('expiresAt')).toISOString(),
      ...(kind === 'news' ? {
        author: { name: value('author') },
        tags: value('tags').split(',').map(t => t.trim()).filter(Boolean),
        featured: form.has('featured'),
        image: value('image') ? { url: value('image'), alt: value('alt') } : undefined,
      } : kind === 'workshop' ? {
        price: Number(value('price')), durationDays: Number(value('durationDays')),
        recording: value('recording') || undefined, location: value('location') || undefined
      } : {})
    };
    void load(kind, slug, { action: 'save', revision: entry?.revision || 0, content });
  }
  function change(action: string) {
    const confirmedReview = (kind === 'crop' || kind === 'livestock') && action === 'approve';
    const reviewer = kind === 'crop' ? 'agronomist' : 'veterinarian';
    if (confirmedReview && !window.confirm(`Have you verified that the named qualified ${reviewer} reviewed this exact revision?`)) return;
    if (entry) void load(kind, entry.slug, { action, confirmedReview, kind, slug: entry.slug, revision: entry.revision || 0 });
  }
  function control(name: string, label: string, value?: string | number, type = 'text', optional = false) {
    return <label>{label}<input className={field} name={name} type={type} required={!optional}
      readOnly={name === 'slug' && !!entry} defaultValue={value}
      min={type === 'number' ? (name === 'price' ? 0 : 1) : undefined}
      step={name === 'price' ? '0.01' : undefined} /></label>;
  }
  function localDate(value?: string) {
    if (!value) return '';
    const date = new Date(value);
    return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  }
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-10 text-gray-900">
    <h1 className="text-3xl font-bold">Editorial desk</h1>
    {error && <p role="alert" className="rounded bg-amber-100 p-3">{error}</p>}
    <fieldset disabled={busy} className="grid min-w-0 gap-6 md:grid-cols-[16rem_1fr]">
      <aside className="space-y-3">
        <select className={field} aria-label="Collection" value={kind}
          onChange={e => load(e.target.value as Content['kind'])}>
          <option value="crop">Crop guides</option><option value="livestock">Livestock care guides</option><option value="news">News</option><option value="workshop">Workshops</option>
        </select>
        <button className={button} onClick={() => setEntry(undefined)}>New {kind}</button>
        {entries.map(row => <button key={row.slug} onClick={() => load(kind, row.slug)}
          className="block w-full rounded border p-3 text-left hover:bg-green-50">
          {row.title}<span className="block text-sm text-green-800">{row.status}</span>
        </button>)}
      </aside>
      <section className="space-y-4">
        {entry && <div className="space-y-3 rounded-lg bg-green-50 p-4">
          <p>Revision {entry.revision || 0} · {status}</p>
          <p>Review the saved revision before advancing it. A different administrator must approve it.</p>
          {next[status] && <button className={button} onClick={() => change(next[status])}>
            {status === 'draft' ? 'Submit for review' : next[status].toUpperCase()}
          </button>}
          {!locked && !!entry.history?.length && <button className="ml-4 underline" onClick={() => change('rollback')}>Restore prior draft</button>}
          <details><summary>Activity</summary>{entry.audit?.map(a =>
            <p key={a.revision}>{a.revision} · {a.action} · {new Date(a.at).toLocaleString()}</p>)}</details>
        </div>}
        <form key={kind + (entry?.slug || '') + (entry?.revision || 0)} onSubmit={save}>
          <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
            {control('title','Title', data?.title || entry?.title)}
            {kind === 'crop' && !entry ? <label>Crop<select className={field} name="slug" required defaultValue="">
              <option value="">Choose crop</option>
              {cropKeys.map(k => <option key={k} value={k}>{crops[k][0]}</option>)}
            </select></label> : control('slug','Slug (lowercase letters, digits and hyphens)', entry?.slug)}
            {control('source','Source (HTTPS)',data?.source,'url')}
            {control('checkedOn','Checked on',data?.checkedOn,'date')}
            {control('publishedAt','Publish from (local time)',localDate(data?.publishedAt),'datetime-local')}
            {control('expiresAt','Remove at (local time)',localDate(data?.expiresAt),'datetime-local')}
            {kind === 'crop' ? <>
              {control('region','Applicable region',guide?.region)}
              {control('agronomist','Reviewing agronomist',guide?.agronomist)}
              {control('credentials','Credentials or affiliation',guide?.credentials)}
              {Object.entries(topics).map(([key, label]) => <label key={key} className="sm:col-span-2">
                {label}<textarea className={field} name={key} required rows={3} maxLength={4000}
                  defaultValue={guide?.[key as keyof typeof topics]} />
              </label>)}
            </> : kind === 'livestock' ? <>
              <label>Species<select className={field} name="species" required defaultValue={care?.species ?? ''}>
                <option value="">Choose species</option>
                {SPECIES.map(k => <option key={k} value={k}>{k}</option>)}
              </select></label>
              {control('region','Applicable region',care?.region)}
              {control('veterinarian','Reviewing veterinarian',care?.veterinarian)}
              {control('credentials','Credentials or affiliation',care?.credentials)}
              {Object.entries(careTopics).map(([key, label]) => <label key={key} className="sm:col-span-2">
                {label}<textarea className={field} name={key} required rows={3} maxLength={4000}
                  defaultValue={care?.[key as keyof typeof careTopics]} />
              </label>)}
            </> : kind === 'news' ? <>
              {control('author','Author',news?.author.name)}
              <label>Category<select name="category" className={field} defaultValue={news?.category}>
                {['agriculture','technology','policy','market','weather','events','livestock','export','farmer-stories'].map(v => <option key={v}>{v}</option>)}
              </select></label>
              {control('tags','Tags (comma separated)',news?.tags.join(', '),'text',true)}
              {control('readTime','Reading time',news?.readTime)}
              {control('image','Image URL (optional)',news?.image?.url,'url',true)}
              {control('alt','Image description if using an image',news?.image?.alt,'text',true)}
              <label><input name="featured" type="checkbox" defaultChecked={news?.featured}/> Feature article</label>
              <label className="sm:col-span-2">Summary<textarea className={field} name="excerpt" required defaultValue={news?.excerpt}/></label>
            </> : <>
              {control('category','Category',course?.category)}
              {control('instructor','Instructor',course?.instructor)}
              {control('date','Start date (India)',course?.date,'date')}
              {control('durationDays','Duration in days',course?.durationDays,'number')}
              {control('price','Fee in rupees',course?.price,'number')}
              <label>Mode<select className={field} name="mode" defaultValue={course?.mode}>
                <option>Online</option><option>Offline</option><option>Hybrid</option>
              </select></label>
              {control('location','Location',course?.location,'text',true)}
              {control('registration','Registration URL',course?.registration,'url')}
              {control('recording','Recording URL (optional)',course?.recording,'url',true)}
            </>}
            <label className="sm:col-span-2">{kind === 'crop' || kind === 'livestock' ? 'Overview' : 'Full text'}<textarea className={field} rows={9} required
              name={kind === 'news' ? 'content' : 'description'} defaultValue={news?.content || course?.description || guide?.description || care?.description}/></label>
            {!locked && <button className={button}>Save as draft</button>}
          </fieldset>
        </form>
      </section>
    </fieldset>
  </main>;
}
