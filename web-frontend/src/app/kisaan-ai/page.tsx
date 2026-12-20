'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { translator, stateLabel, cropLabel, type Language } from '@/lib/kisaan/language';
import { regions } from '@/lib/crops';
import type { Reply } from '@/lib/kisaan/respond';
import type { ChatEvent } from '@/modules/ai/contracts';
import { sseEvents } from '@/modules/ai/sse';
import type { Crop, Region } from '@/lib/crops';
import type { Turn as SavedTurn } from '@/lib/ai/memory';
import { EMPTY_PROFILE, type ProfileFields } from '@/lib/ai/profile';
import FarmProfile from './FarmProfile';
import { useAuth } from '@/components/providers/AuthProvider';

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
type Turn = Reply & {
  related?: Reply;
  question: string;
  language: Language;
  mode: string;
  unavailable: boolean;
  context: { intent?: string; state: string; city: string; market: boolean };
  /** Shown under an AI answer, e.g. why the guide text is shown instead. */
  note?: string;
  /** Extra checked facts the AI looked up for this answer. */
  lookups?: { label: string; href: string; source?: string; checked?: string }[];
  /** A state or crop from the question the farmer may add to their profile. */
  suggest?: { state?: Region; crops?: Crop[] };
  /** Personalized for this farm; details the farmer has not given yet. */
  personal?: { label: string; missing: string[]; blocking: boolean };
  /** The stored answer this turn shows, for playing it aloud (signed-in chat only). */
  requestId?: string;
};
const field = 'min-w-0 rounded-xl border border-gray-300 bg-white p-2.5 sm:p-3'; // 16px text: no zoom on focus in iPhone Safari
const examples = [
  ['Wheat in Punjab', 'पंजाब में गेहूँ', 'ਪੰਜਾਬ ਵਿੱਚ ਕਣਕ'],
  ['PM-KISAN', 'फसल बीमा', 'ਫ਼ਸਲ ਬੀਮਾ'],
  ['Rain in Ludhiana tomorrow?', 'कल लुधियाना में बारिश?', 'ਕੱਲ ਲੁਧਿਆਣਾ ਵਿੱਚ ਮੀਂਹ?'],
  ['Wheat price in Haryana', 'हरियाणा में गेहूँ का भाव', 'ਹਰਿਆਣਾ ਵਿੱਚ ਕਣਕ ਦਾ ਭਾਅ'],
] as const;
function KisaanAI() {
  const [language, setLanguage] = useState<Language>('en');
  const t = translator(language);
  const [question, setQuestion] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [history, setHistory] = useState<Turn[]>([]);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [services, setServices] = useState<{ ai: boolean; mandi: boolean; chat?: boolean; voice?: boolean; photo?: boolean }>();
  /** Shown under the question box after voice input: check the transcript before sending. */
  const [voiceNote, setVoiceNote] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  /** Signed-in chat only: the stored conversation and the farmer's confirmed profile. */
  const [conversationId, setConversationId] = useState<string>();
  const [profile, setProfile] = useState<(ProfileFields & { version: number }) | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const chat = useRef<HTMLElement>(null);
  const [chatHeight, setChatHeight] = useState<number>();
  // Fit the chat card between where it starts and the bottom of the screen (above the phone tab bar),
  // so the question box is always on screen and only the messages scroll.
  useLayoutEffect(() => {
    const fit = () => {
      const box = chat.current;
      if (!box) return;
      const top = box.getBoundingClientRect().top + window.scrollY;
      const below = window.innerWidth < 1024 ? 56 + 12 : 16;
      setChatHeight(Math.max(420, Math.round(window.innerHeight - top - below)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [services?.chat]);
  const recognizer = useRef<(Speech & { abort?: () => void }) | null>(null);
  useEffect(() => {
    fetch('/api/assistant', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : undefined))
      .then(setServices)
      .catch(() => {});
    return () => {
      window.speechSynthesis?.cancel();
      recognizer.current?.abort?.();
    };
  }, []);
  // Signed-in chat: load the farmer's profile and restore their latest saved conversation (AC-43).
  useEffect(() => {
    if (!services?.chat) return;
    const json = (url: string) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : undefined));
    json('/api/ai/profile')
      .then((p) => {
        if (!p) return;
        setProfile(p);
        // Open in the language the farmer chose in their profile; they can still switch per chat.
        if (p.language) setLanguage(p.language);
      })
      .catch(() => {});
    json('/api/ai/conversations')
      .then((list) => list?.conversations?.[0] && json('/api/ai/conversations/' + list.conversations[0].id))
      .then((saved?: { conversation: { id: string; language: Language }; turns: SavedTurn[] }) => {
        if (!saved?.turns.length) return;
        setConversationId(saved.conversation.id);
        setHistory((current) =>
          current.length
            ? current
            : saved.turns.slice(-10).map((turn) => ({
                question: turn.question,
                text: turn.answer,
                language: saved.conversation.language,
                label: turn.sources[0]?.label ?? 'Kisaan AI',
                href: turn.sources[0]?.href ?? '/kisaan-ai',
                source: turn.sources[0]?.source,
                checked: turn.sources[0]?.checked,
                matched: true,
                lookups: turn.sources.slice(1),
                mode: turn.ai ? 'AI answer' : 'Guide search',
                unavailable: false,
                context: turn.context,
                requestId: turn.requestId,
              })),
        );
      })
      .catch(() => {});
  }, [services?.chat]);
  /** Saves the profile the farmer entered or confirmed. Returns an error message, if any. */
  async function saveProfile(fields: ProfileFields): Promise<string | undefined> {
    const res = await fetch('/api/ai/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: fields, version: profile?.version ?? 0 }),
    }).catch(() => undefined);
    const data = await res?.json().catch(() => undefined);
    if (!res?.ok) return data?.error ?? t('Could not save. Try again.', 'सहेज नहीं सके। फिर कोशिश करें।', 'ਸੰਭਾਲ ਨਹੀਂ ਸਕੇ। ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ।');
    setProfile(data);
  }
  async function acceptSuggestion(index: number, suggest: NonNullable<Turn['suggest']>) {
    const base: ProfileFields = profile ?? EMPTY_PROFILE;
    const error = await saveProfile({
      ...base,
      state: base.state || suggest.state || '',
      crops: Array.from(new Set([...base.crops, ...(suggest.crops ?? [])])).slice(0, 5),
    });
    setHistory((old) =>
      old.map((turn, i) =>
        i === index ? { ...turn, suggest: undefined, note: error ?? t('Added to your farm profile.', 'आपकी खेती की जानकारी में जोड़ा गया।', 'ਤੁਹਾਡੀ ਖੇਤੀ ਦੀ ਜਾਣਕਾਰੀ ਵਿੱਚ ਜੋੜਿਆ ਗਿਆ।') } : turn,
      ),
    );
  }
  useEffect(() => {
    // Scroll the message list (not the page) to the start of the newest answer.
    const box = log.current;
    const turn = last.current;
    if (history.length && box && turn) box.scrollTo({ top: Math.max(0, turn.offsetTop - 8), behavior: 'smooth' });
  }, [history]);
  /**
   * Signed-in voice input (/api/ai/transcribe): records up to 30 seconds, then puts the transcript in
   * the question box for the farmer to check and edit before sending (AC-03). Needs consent.
   */
  async function record() {
    if (recorder.current?.state === 'recording') return recorder.current.stop();
    setError('');
    setVoiceNote('');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError(t('Microphone unavailable. Type your question.', 'माइक्रोफ़ोन उपलब्ध नहीं। सवाल लिखें।', 'ਮਾਈਕ੍ਰੋਫੋਨ ਉਪਲਬਧ ਨਹੀਂ। ਸਵਾਲ ਲਿਖੋ।'));
    }
    const media = new MediaRecorder(stream);
    recorder.current = media;
    const chunks: Blob[] = [];
    const started = Date.now();
    const limit = setTimeout(() => media.state === 'recording' && media.stop(), 30000);
    media.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    media.onstop = async () => {
      clearTimeout(limit);
      stream.getTracks().forEach((track) => track.stop());
      setListening(false);
      const mime = (media.mimeType || 'audio/webm').split(';')[0];
      const blob = new Blob(chunks, { type: mime });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + 0x8000)));
      setBusy(true);
      try {
        const res = await fetch('/api/ai/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audio: btoa(binary), mime, durationMs: Date.now() - started, consent, language }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw Error(data.error || t('Please try again.', 'फिर कोशिश करें।', 'ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ।'));
        if (data.transcript) setQuestion(data.transcript);
        setVoiceNote(data.message ?? '');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Connection error');
      } finally {
        setBusy(false);
      }
    };
    media.start();
    setListening(true);
  }
  function dictate() {
    if (services?.voice && consent && typeof MediaRecorder !== 'undefined') return void record();
    const browser = window as unknown as {
      SpeechRecognition?: new () => Speech;
      webkitSpeechRecognition?: new () => Speech;
    };
    const Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    const fail = () => {
      setListening(false);
      setError(
        t(
          'Voice unavailable. Check microphone access or type instead.',
          'माइक्रोफ़ोन जाँचें या लिखें।',
          'ਮਾਈਕ੍ਰੋਫੋਨ ਵੇਖੋ ਜਾਂ ਲਿਖੋ।',
        ),
      );
    };
    if (!Recognizer) return fail();
    try {
      const voice = (recognizer.current = new Recognizer());
      voice.lang = language + '-IN';
      voice.onresult = (e) => setQuestion(e.results[0][0].transcript.slice(0, 500));
      voice.onend = () => setListening(false);
      voice.onerror = fail;
      setError('');
      setListening(true);
      voice.start();
    } catch {
      fail();
    }
  }
  /** Plays the caller's own stored answer through /api/ai/speak; the written answer stays as it is (AC-04). */
  async function play(index: number, turn: Turn) {
    const res = await fetch('/api/ai/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, requestId: turn.requestId, language: turn.language }),
    }).catch(() => undefined);
    if (res?.ok) {
      const audio = new Audio(URL.createObjectURL(await res.blob()));
      return audio.play().catch(() => undefined);
    }
    const data = await res?.json().catch(() => undefined);
    const note =
      data?.error ??
      t(
        'Spoken answer is not available right now. The written answer is unchanged.',
        'बोलकर सुनाना अभी उपलब्ध नहीं। लिखा हुआ जवाब वैसा ही है।',
        'ਬੋਲ ਕੇ ਸੁਣਾਉਣਾ ਹੁਣ ਉਪਲਬਧ ਨਹੀਂ। ਲਿਖਿਆ ਜਵਾਬ ਉਵੇਂ ਹੀ ਹੈ।',
      );
    setHistory((old) => old.map((item, i) => (i === index ? { ...item, note } : item)));
  }
  function read(turn: Turn, index = -1) {
    if (services?.voice && conversationId && turn.requestId && index >= 0) return void play(index, turn);
    if (!window.speechSynthesis)
      return setError(t('Speech unavailable.', 'आवाज़ उपलब्ध नहीं।', 'ਆਵਾਜ਼ ਉਪਲਬਧ ਨਹੀਂ।'));
    const utterance = new SpeechSynthesisUtterance(
      [turn.text, turn.related?.text].filter(Boolean).join('. '),
    );
    utterance.lang = turn.language + '-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }
  /**
   * Streamed AI answer for signed-in users when the chat is switched on (/api/ai/chat).
   * Returns false when the caller should use the normal guide search instead.
   */
  async function streamAnswer(prompt: string): Promise<boolean> {
    const requestId = crypto.randomUUID();
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: prompt, language, state, city, conversationId, requestId }),
    }).catch(() => undefined);
    if (!res?.ok || !res.body) {
      if (res?.status === 429) {
        const data = await res.json().catch(() => ({}));
        if (data.error) setError(data.error);
      }
      return false;
    }
    let started = false;
    const update = (change: (turn: Turn) => Turn) =>
      setHistory((old) => old.map((turn, i) => (i === old.length - 1 ? change(turn) : turn)));
    for await (const raw of sseEvents(res.body)) {
      const e = raw as ChatEvent;
      if (e.type === 'meta') {
        started = true;
        const { type: _type, ...meta } = e;
        setHistory((old) => [
          ...old.slice(-9),
          {
            ...meta,
            text: '',
            question: prompt,
            language,
            // Unmatched questions get the plain guide reply, not an AI answer.
            mode: e.matched ? 'AI answer' : 'Guide search',
            unavailable: false,
            requestId,
          },
        ]);
        if (e.context.state) setState(e.context.state);
        if (e.context.city) setCity(e.context.city);
        if (e.conversationId) setConversationId(e.conversationId);
      } else if (e.type === 'personal') {
        const { type: _type, ...personal } = e;
        update((turn) => ({ ...turn, personal }));
      } else if (e.type === 'suggest') {
        update((turn) => ({ ...turn, suggest: { state: e.state as Region | undefined, crops: e.crops as Crop[] | undefined } }));
      } else if (e.type === 'source') {
        const { type: _type, ...lookup } = e;
        update((turn) => ({ ...turn, lookups: [...(turn.lookups ?? []), lookup] }));
      } else if (e.type === 'delta') update((turn) => ({ ...turn, text: turn.text + e.text }));
      else if (e.type === 'error')
        update((turn) => ({ ...turn, text: e.fallback ?? turn.text, mode: 'Guide search', note: e.message }));
      else if (e.type === 'done' && e.remainingToday >= 0)
        update((turn) => ({
          ...turn,
          note: t(
            `AI answers left today: ${e.remainingToday}`,
            `आज के बचे AI जवाब: ${e.remainingToday}`,
            `ਅੱਜ ਦੇ ਬਾਕੀ AI ਜਵਾਬ: ${e.remainingToday}`,
            `ఈ రోజు మిగిలిన AI జవాబులు: ${e.remainingToday}`,
          ),
        }));
    }
    return started;
  }
  /**
   * Crop photo check for signed-in users when the chat is switched on (/api/ai/photo). The photo is
   * sent once for this check and not stored. Returns false when the guide photo check should be used.
   */
  async function photoAnswer(prompt: string, image: string): Promise<boolean> {
    const requestId = crypto.randomUUID();
    const res = await fetch('/api/ai/photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image,
        mime: 'image/jpeg',
        consent,
        question: question.trim(),
        language,
        conversationId,
        requestId,
      }),
    }).catch(() => undefined);
    if (!res || res.status === 404) return false;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || t('Please try again.', 'फिर कोशिश करें।', 'ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ।'));
    setHistory((old) => [
      ...old.slice(-9),
      {
        text: data.text,
        label: t('Photo check', 'फोटो जाँच', 'ਫੋਟੋ ਜਾਂਚ'),
        href: '/kisaan-ai',
        matched: true,
        question: prompt,
        language,
        mode: 'Photo check',
        unavailable: false,
        context: { intent: 'photo', state, city, market: false },
        lookups: data.sources,
        requestId,
        note:
          data.remainingToday >= 0
            ? t(
                `AI answers left today: ${data.remainingToday}`,
                `आज के बचे AI जवाब: ${data.remainingToday}`,
                `ਅੱਜ ਦੇ ਬਾਕੀ AI ਜਵਾਬ: ${data.remainingToday}`,
                `ఈ రోజు మిగిలిన AI జవాబులు: ${data.remainingToday}`,
              )
            : undefined,
      },
    ]);
    if (data.conversationId) setConversationId(data.conversationId);
    return true;
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const file = fileRef.current?.files?.[0];
      const image = file && consent ? await resize(file) : undefined;
      if (image && image.length > 1400000)
        throw Error(t('Choose a smaller image.', 'छोटी तस्वीर चुनें।', 'ਛੋਟੀ ਤਸਵੀਰ ਚੁਣੋ।'));
      const prompt = question.trim() || (image ? t('Crop photo', 'फसल की फोटो', 'ਫ਼ਸਲ ਦੀ ਫੋਟੋ') : '');
      if (!prompt) throw Error(t('Enter a question.', 'सवाल लिखें।', 'ਸਵਾਲ ਲਿਖੋ।'));
      if (services?.chat && !image && (await streamAnswer(prompt))) {
        setQuestion('');
        return;
      }
      if (services?.photo && image && (await photoAnswer(prompt, image))) {
        setQuestion('');
        if (fileRef.current) fileRef.current.value = '';
        return;
      }
      const previous = history[history.length - 1]?.context;
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: prompt,
          state,
          city,
          language,
          consent,
          image,
          context: previous ? { ...previous, city } : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw Error(data.error || t('Please try again.', 'फिर कोशिश करें।', 'ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ।'));
      setHistory((old) => [...old.slice(-9), { ...data, question: prompt, language }]);
      setQuestion('');
      setVoiceNote('');
      if (data.context?.state) setState(data.context.state);
      if (data.context?.city) setCity(data.context.city);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection error');
    } finally {
      setBusy(false);
    }
  }
  const farmProfile = (
    <FarmProfile
            language={language}
            profile={profile}
            onSave={saveProfile}
            onDelete={async () => {
              await fetch('/api/ai/profile', { method: 'DELETE' }).catch(() => undefined);
              setProfile(null);
            }}
            onDeleteHistory={async () => {
              await fetch('/api/ai/conversations', { method: 'DELETE' }).catch(() => undefined);
              setConversationId(undefined);
              setHistory([]);
            }}
          />
  );
  const notes = (
    <footer className="space-y-2 px-1 text-sm text-gray-600">
        <p>{services?.chat
              ? t(
                  'Your chats are saved for 30 days so follow-up questions work. Delete them any time below.',
                  'आगे के सवालों के लिए आपकी बातचीत 30 दिन सहेजी जाती है। नीचे कभी भी हटाएँ।',
                  'ਅਗਲੇ ਸਵਾਲਾਂ ਲਈ ਤੁਹਾਡੀ ਗੱਲਬਾਤ 30 ਦਿਨ ਸੰਭਾਲੀ ਜਾਂਦੀ ਹੈ। ਹੇਠਾਂ ਕਦੇ ਵੀ ਮਿਟਾਓ।',
                )
              : t(
                  'Last 10 exchanges on this page. Reload to forget.',
                  'इस पेज पर आखिरी 10 सवाल। रीलोड पर हटेंगे।',
                  'ਇਸ ਪੰਨੇ ਉੱਤੇ ਆਖਰੀ 10 ਸਵਾਲ। ਰੀਲੋਡ ਕਰਨ ਤੇ ਮਿਟ ਜਾਣਗੇ।',
                )}</p>
          <p>
            {t(
              'Avoid personal details. Dictation may use browser services. Weather and prices use location filters.',
              'निजी जानकारी न दें। आवाज़ के लिए ब्राउज़र सेवा और मौसम व भाव के लिए स्थान का उपयोग होता है।',
              'ਨਿੱਜੀ ਜਾਣਕਾਰੀ ਨਾ ਦਿਓ। ਆਵਾਜ਼ ਲਈ ਬ੍ਰਾਊਜ਼ਰ ਸੇਵਾ ਅਤੇ ਮੌਸਮ ਤੇ ਭਾਅ ਲਈ ਥਾਂ ਵਰਤੀ ਜਾਂਦੀ ਹੈ।',
            )}
          </p>
          <p>
            <Link className="underline" href="/ai-disclaimer">
              {t('AI limits', 'AI की सीमाएँ', 'AI ਦੀਆਂ ਹੱਦਾਂ')}
            </Link>{' '}
            · <a href="https://www.geonames.org/">GeoNames</a> +{' '}
            <a href="https://api.met.no/">MET Norway</a> (summarised,{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)
          </p>
        </footer>
  );
  const exampleButtons = (
    <div className="flex flex-wrap justify-center gap-2">
      {examples.map((words) => (
        <button
          type="button"
          key={words[0]}
          disabled={busy || listening}
          className="rounded-full bg-green-50 px-3 py-1.5 text-sm text-green-900 hover:bg-green-100"
          onClick={() => {
            setQuestion(t(words[0], words[1], words[2]));
            setCity('');
            setState('');
          }}
        >
          {t(words[0], words[1], words[2])}
        </button>
      ))}
    </div>
  );
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 px-3 py-3 text-gray-900 sm:px-4 lg:flex-row lg:items-start lg:py-5">
      {/* Profile and saved chats: above the chat on phones, a sidebar that stays put on large screens. */}
      <aside className="space-y-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:w-80 lg:shrink-0 lg:overflow-y-auto">
        {services?.chat && farmProfile}
        <div className="hidden lg:block">{notes}</div>
      </aside>
      <section
        ref={chat}
        style={chatHeight ? { height: chatHeight } : undefined}
        className="flex h-[calc(100dvh-10rem)] min-h-[26rem] w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm lg:w-auto lg:flex-1"
      >
      <header className="shrink-0 bg-green-900 px-4 py-2 text-white sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold sm:text-2xl">Kisaan AI</h1>
          <div className="flex items-center gap-3">
            <button
              className="shrink-0 text-sm font-semibold text-white underline"
              disabled={busy || listening}
              onClick={() => {
                setHistory([]);
                // The next question starts a new saved conversation; earlier ones stay until deleted.
                setConversationId(undefined);
                setCity('');
                setState('');
                setQuestion('');
                setConsent(false);
                setError('');
                window.speechSynthesis?.cancel();
              }}
            >
              {t('Clear chat', 'चैट साफ करें', 'ਗੱਲਬਾਤ ਮਿਟਾਓ')}
            </button>
            <select
              aria-label="Language"
              disabled={busy || listening}
              className="rounded-lg bg-white p-2 text-gray-900"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="pa">ਪੰਜਾਬੀ</option>
              <option value="te">తెలుగు</option>
            </select>
          </div>
        </div>
        <p className="mt-1 hidden text-sm text-green-50 sm:block">
          {t(
            'Ask about crops, schemes, weather and mandi prices.',
            'फसल, योजना, मौसम और मंडी भाव पूछें।',
            'ਫ਼ਸਲ, ਯੋਜਨਾ, ਮੌਸਮ ਅਤੇ ਮੰਡੀ ਭਾਅ ਪੁੱਛੋ।',
          )}
        </p>
      </header>
      <div ref={log} role="log" className="relative min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        {!history.length && (
          <div className="space-y-3 py-6 text-center text-gray-700">
            <p>{t('Try one of these, or type your own question below.', 'इनमें से कोई चुनें, या नीचे अपना सवाल लिखें।', 'ਇਹਨਾਂ ਵਿੱਚੋਂ ਕੋਈ ਚੁਣੋ, ਜਾਂ ਹੇਠਾਂ ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ।')}</p>
            {exampleButtons}
          </div>
        )}
        {history.map((turn, index) => (
          <div key={index} ref={index === history.length - 1 ? last : null}>
            <p className="ml-auto w-fit max-w-[90%] break-words rounded-2xl bg-green-800 px-4 py-3 text-white">
              {turn.question}
            </p>
            <article className="mt-2 space-y-3 rounded-2xl border border-green-200 bg-green-50 p-4">
              <small className="font-medium text-green-800">
                {turn.provider ||
                  (turn.mode === 'Guide search'
                    ? t('Guide search', 'गाइड खोज', 'ਗਾਈਡ ਖੋਜ')
                    : turn.mode === 'Market report'
                      ? t('Market report', 'मंडी रिपोर्ट', 'ਮੰਡੀ ਰਿਪੋਰਟ')
                      : turn.mode === 'Photo observation'
                        ? t('Photo observation', 'फोटो के संकेत', 'ਫੋਟੋ ਦੇ ਸੰਕੇਤ')
                        : turn.mode === 'Photo check'
                          ? t('AI photo check · not a diagnosis', 'AI फोटो जाँच · निदान नहीं', 'AI ਫੋਟੋ ਜਾਂਚ · ਨਿਦਾਨ ਨਹੀਂ')
                        : turn.mode === 'AI answer'
                          ? t('AI answer from checked guides', 'जाँची गई गाइड से AI जवाब', 'ਜਾਂਚੀ ਗਾਈਡ ਤੋਂ AI ਜਵਾਬ')
                          : t('AI-assisted search', 'AI खोज', 'AI ਖੋਜ'))}{' '}
                {turn.checked && ' · ' + turn.checked}
              </small>
              <p className="whitespace-pre-line break-words leading-7">{turn.text}</p>
              {turn.note && <p className="text-sm text-green-800">{turn.note}</p>}
              {turn.personal && (
                <div className="flex flex-wrap items-center gap-3 text-sm text-green-900">
                  {!turn.personal.blocking && turn.personal.label && (
                    <span>
                      {t('Personalized for', 'आपके खेत के लिए', 'ਤੁਹਾਡੇ ਖੇਤ ਲਈ')}: <strong>{turn.personal.label}</strong>
                    </span>
                  )}
                  {turn.personal.missing.length > 0 && (
                    <button
                      className="font-semibold underline"
                      onClick={() => {
                        const panel = document.getElementById('farm-profile') as HTMLDetailsElement | null;
                        if (!panel) return;
                        panel.open = true;
                        panel.scrollIntoView({ behavior: 'smooth' });
                      }}
                    >
                      {t('Update farm profile', 'खेती की जानकारी भरें', 'ਖੇਤੀ ਦੀ ਜਾਣਕਾਰੀ ਭਰੋ')}
                    </button>
                  )}
                </div>
              )}
              {turn.suggest && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 text-sm">
                  <span>
                    {t('Add to your farm profile?', 'अपनी खेती की जानकारी में जोड़ें?', 'ਆਪਣੀ ਖੇਤੀ ਦੀ ਜਾਣਕਾਰੀ ਵਿੱਚ ਜੋੜੋ?')}{' '}
                    <strong>
                      {[
                        turn.suggest.state ? stateLabel(turn.suggest.state, language) : '',
                        ...(turn.suggest.crops ?? []).map((c) => cropLabel(c, language)),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </strong>
                  </span>
                  <button
                    className="rounded-lg bg-green-800 px-3 py-1 font-semibold text-white"
                    onClick={() => acceptSuggestion(index, turn.suggest!)}
                  >
                    {t('Yes, add', 'हाँ, जोड़ें', 'ਹਾਂ, ਜੋੜੋ')}
                  </button>
                  <button
                    className="underline"
                    onClick={() => setHistory((old) => old.map((x, i) => (i === index ? { ...x, suggest: undefined } : x)))}
                  >
                    {t('No', 'नहीं', 'ਨਹੀਂ')}
                  </button>
                </div>
              )}
              {turn.unavailable && (
                <p>
                  {t(
                    'AI unavailable. Showing local results.',
                    'AI उपलब्ध नहीं। स्थानीय जानकारी दिखाई गई है।',
                    'AI ਉਪਲਬਧ ਨਹੀਂ। ਸਥਾਨਕ ਜਾਣਕਾਰੀ ਦਿਖਾਈ ਹੈ।',
                  )}
                </p>
              )}
              <div className="flex flex-wrap gap-4 font-medium text-green-900 underline">
                <Link href={turn.href}>{turn.label} →</Link>
                {turn.source && (
                  <a href={turn.source} target="_blank" rel="noreferrer">
                    {t('Source', 'स्रोत', 'ਸਰੋਤ')} ↗
                  </a>
                )}
                {turn.extraSource && (
                  <a href={turn.extraSource} target="_blank" rel="noreferrer">
                    MSP ↗
                  </a>
                )}
                <button onClick={() => read(turn, index)}>{t('Read aloud', 'सुनें', 'ਸੁਣੋ')}</button>
              </div>
              {!!turn.lookups?.length && (
                <div className="space-y-1 border-t border-green-200 pt-3 text-sm">
                  <p className="text-green-800">{t('Also checked', 'यह भी देखा गया', 'ਇਹ ਵੀ ਵੇਖਿਆ')}</p>
                  {turn.lookups.map((lookup, i) => (
                    <p key={i} className="flex flex-wrap gap-x-4 text-green-900 underline">
                      <Link href={lookup.href}>{lookup.label} →</Link>
                      {lookup.source && (
                        <a href={lookup.source} target="_blank" rel="noreferrer">
                          {t('Source', 'स्रोत', 'ਸਰੋਤ')} ↗
                        </a>
                      )}
                      {lookup.checked && <span className="no-underline">{lookup.checked}</span>}
                    </p>
                  ))}
                </div>
              )}
              {turn.related && (
                <div className="mt-3 space-y-2 border-t border-green-200 pt-3">
                  <p className="whitespace-pre-line">{turn.related.text}</p>
                  <div className="flex flex-wrap gap-4 text-green-900 underline">
                    <Link href={turn.related.href}>{turn.related.label} →</Link>
                    {turn.related.source && (
                      <a href={turn.related.source}>{t('Source', 'स्रोत', 'ਸਰੋਤ')} ↗</a>
                    )}
                    {turn.related.extraSource && <a href={turn.related.extraSource}>MSP ↗</a>}
                  </div>
                </div>
              )}
            </article>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="max-h-[60%] shrink-0 space-y-2 overflow-y-auto border-t bg-white p-3">
        <fieldset className="space-y-2" disabled={busy || listening}>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="State"
              className={field}
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setCity('');
              }}
            >
              <option value="">{t('All calendar states', 'सभी राज्य', 'ਸਾਰੇ ਸੂਬੇ')}</option>
              {regions.map((k) => (
                <option key={k} value={k}>
                  {stateLabel(k, language)}
                </option>
              ))}
            </select>
            <input
              className={field}
              maxLength={70}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Town or district"
              placeholder={t(
                'Town for weather / district for prices',
                'मौसम का शहर / मंडी का जिला',
                'ਮੌਸਮ ਦਾ ਸ਼ਹਿਰ / ਮੰਡੀ ਦਾ ਜ਼ਿਲ੍ਹਾ',
              )}
            />
          </div>
          <textarea
            rows={2}
            className={field + ' w-full resize-none'}
            maxLength={500}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            aria-label="Question"
            placeholder={t(
              'Ask a question or follow up…',
              'सवाल या अगला सवाल लिखें…',
              'ਸਵਾਲ ਜਾਂ ਅਗਲਾ ਸਵਾਲ ਲਿਖੋ…',
            )}
          />
          <div className="flex items-center justify-between gap-2">
            <button type="button" className="text-green-800 underline" onClick={dictate}>
              {listening
                ? recorder.current?.state === 'recording'
                  ? t('Stop recording', 'रिकॉर्डिंग रोकें', 'ਰਿਕਾਰਡਿੰਗ ਰੋਕੋ')
                  : '…'
                : t('Dictate question', 'बोलें', 'ਬੋਲੋ')}
            </button>
            <button className="rounded-xl bg-green-800 px-6 py-2.5 font-bold text-white disabled:opacity-50">
              {busy ? '…' : t('Ask', 'पूछें', 'ਪੁੱਛੋ')}
            </button>
          </div>
          {services?.ai ? (
            <label className="block text-xs leading-snug text-gray-700 sm:text-sm">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
              {services.voice
                ? t(
                    'Allow OpenAI to process this chat’s questions, voice recordings or crop photos. Recordings and photos are not stored. Leave off for guide search only.',
                    'इस चैट के सवाल, आवाज़ रिकॉर्डिंग या फसल की फोटो OpenAI को भेजने की अनुमति दें। रिकॉर्डिंग और फोटो सहेजे नहीं जाते।',
                    'ਇਸ ਗੱਲਬਾਤ ਦੇ ਸਵਾਲ, ਆਵਾਜ਼ ਰਿਕਾਰਡਿੰਗ ਜਾਂ ਫ਼ਸਲ ਦੀਆਂ ਤਸਵੀਰਾਂ OpenAI ਨੂੰ ਭੇਜਣ ਦੀ ਸਹਿਮਤੀ ਦਿਓ। ਰਿਕਾਰਡਿੰਗ ਅਤੇ ਤਸਵੀਰਾਂ ਸੰਭਾਲੀਆਂ ਨਹੀਂ ਜਾਂਦੀਆਂ।',
                  )
                : t(
                    'Allow OpenAI to process this chat’s questions or crop photos. Leave off for guide search only.',
                    'इस चैट के सवाल या फसल की फोटो OpenAI को भेजने की अनुमति दें।',
                    'ਇਸ ਗੱਲਬਾਤ ਦੇ ਸਵਾਲ ਜਾਂ ਫ਼ਸਲ ਦੀਆਂ ਤਸਵੀਰਾਂ OpenAI ਨੂੰ ਭੇਜਣ ਦੀ ਸਹਿਮਤੀ ਦਿਓ।',
                  )}
            </label>
          ) : (
            services && (
              <p className="text-xs text-gray-700 sm:text-sm">
                {t(
                  'Guide search available. AI and photo processing are offline.',
                  'गाइड खोज उपलब्ध है। AI और फोटो जाँच अभी बंद हैं।',
                  'ਗਾਈਡ ਖੋਜ ਉਪਲਬਧ ਹੈ। AI ਅਤੇ ਫੋਟੋ ਜਾਂਚ ਬੰਦ ਹਨ।',
                )}
              </p>
            )
          )}
          {consent && (
            <label className="block text-sm">
              {t(
                'Crop photo · visible signs only, no diagnosis · 6 MB',
                'फसल की फोटो · केवल दृश्य संकेत, निदान नहीं · 6 MB',
                'ਫ਼ਸਲ ਦੀ ਤਸਵੀਰ · ਸਿਰਫ਼ ਦਿਖਦੇ ਲੱਛਣ, ਨਿਦਾਨ ਨਹੀਂ · 6 MB',
              )}
              <input
                ref={fileRef}
                type="file"
                className="block w-full py-2"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
          )}
          {voiceNote && (
            <p className="text-sm text-gray-700" role="status">
              {voiceNote}
            </p>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
      </form>
      </section>
      <div className="lg:hidden">{notes}</div>
    </main>
  );
}

/**
 * Kisaan AI is open to admins only while it is being checked before release.
 * Guests are sent to /login by the middleware; other signed-in users see a notice.
 */
export default function KisaanAIAdminOnly() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <p className="mx-auto max-w-3xl px-4 py-10 text-gray-700">Loading…</p>;
  if (user?.authRole !== 'ADMIN')
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-10 text-gray-900">
        <h1 className="text-2xl font-bold">This page isn&apos;t available yet</h1>
        <p>The farm assistant is being tested and will open soon.</p>
        <Link href="/" className="inline-block rounded-lg bg-green-800 px-4 py-2 font-semibold text-white">
          Back to home
        </Link>
      </main>
    );
  return <KisaanAI />;
}
