'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { regions, states } from '@/lib/crops';
import type { Answer } from '@/lib/assistant';

type Speech = {
  lang: string;
  start: () => void;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
};
async function resize(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 6000000)
    throw Error('Choose a JPEG, PNG or WebP under 6 MB.');
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Photo processing unavailable.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
}
export default function KisaanAI() {
  const [question, setQuestion] = useState('');
  const [hindi, setHindi] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Answer & { mode: string }>();
  function dictate() {
    const browser = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognizer)
      return setError('Voice input unavailable in this browser. Type a question instead.');
    const voice = new Recognizer();
    voice.lang = hindi ? 'hi-IN' : 'en-IN';
    voice.onresult = (e) => setQuestion(e.results[0][0].transcript);
    voice.onend = () => setListening(false);
    voice.onerror = () =>
      setError('Could not hear a question. Type instead or check microphone permission.');
    setError('');
    setListening(true);
    try {
      voice.start();
    } catch {
      setListening(false);
      setError('Voice input unavailable.');
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setResult(undefined);
    setError('');
    const fields = new FormData(e.currentTarget);
    try {
      const file = fields.get('image');
      const image = file instanceof File && file.size ? await resize(file) : undefined;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim() || (image ? 'Crop photo' : ''),
          hindi,
          state: fields.get('state'),
          consent: fields.has('consent'),
          image,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again later.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-10 text-gray-900">
      <h1 className="text-3xl font-bold">Kisaan AI · किसान सहायक</h1>
      <p>
        Find a sourced crop calendar, scheme or farming service. Avoid entering IDs, phone numbers and
        private documents.
      </p>
      <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap gap-3">
          <select
            className="rounded border p-2"
            aria-label="Language"
            value={hindi ? 'hi' : 'en'}
            onChange={(e) => setHindi(e.target.value === 'hi')}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>
          <select name="state" aria-label="Calendar region" className="rounded border p-2">
            <option value="">All calendar states</option>
            {regions.map((k) => (
              <option key={k} value={k}>
                {states[k]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {(hindi
            ? ['गेहूँ की बुवाई', 'मौसम', 'फसल बीमा']
            : ['Wheat in Punjab', 'PM-KISAN', 'Rent a tractor']
          ).map((q) => (
            <button
              className="rounded-full bg-green-50 px-3 py-2 text-green-900"
              type="button"
              key={q}
              onClick={() => setQuestion(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <textarea
          aria-label="Question"
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full rounded border p-3"
          rows={3}
          placeholder={hindi ? 'अपना सवाल लिखें' : 'Ask about a crop, scheme or service'}
        />
        <button className="rounded border p-2" type="button" disabled={listening} onClick={dictate}>
          {listening ? 'Listening…' : hindi ? 'बोलें' : 'Dictate question'}
        </button>
        <p className="text-xs">
          Dictation may send audio to your browser’s speech provider. Review the text before submitting.
        </p>
        <label className="block">
          Optional crop photo · visible signs only
          <input
            className="mt-2 block w-full"
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
          />
        </label>
        <label className="block text-sm">
          <input type="checkbox" name="consent" /> Allow Anthropic to process my crop photo or classify
          an unmatched question. Leave unchecked for local guide search only.
        </label>
        <button
          disabled={busy || listening}
          className="rounded-lg bg-green-800 px-6 py-3 font-semibold text-white"
        >
          {busy ? '…' : hindi ? 'पूछें' : 'Ask Kisaan AI'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <article aria-live="polite" className="space-y-3 rounded-xl bg-green-50 p-5">
          <p className="text-sm">
            {result.mode} {result.checked && '· Checked ' + result.checked}
          </p>
          <p className="whitespace-pre-line leading-relaxed">{result.text}</p>
          <Link className="block font-semibold text-green-900 underline" href={result.href}>
            {result.label} →
          </Link>
          {result.source && (
            <a className="block underline" href={result.source}>
              Official source
            </a>
          )}
          <button
            type="button"
            className="underline"
            onClick={() => {
              if (!window.speechSynthesis) return setError('Read aloud is unavailable.');
              const speech = new SpeechSynthesisUtterance(result.text);
              speech.lang = hindi ? 'hi-IN' : 'en-IN';
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(speech);
            }}
          >
            Read aloud
          </button>
        </article>
      )}
      <p className="text-sm">
        Photo observations cannot diagnose disease.{' '}
        <Link className="underline" href="/ai-disclaimer">
          AI limits
        </Link>{' '}
        ·{' '}
        <Link className="underline" href="/contact">
          Contact support
        </Link>
      </p>
    </main>
  );
}
