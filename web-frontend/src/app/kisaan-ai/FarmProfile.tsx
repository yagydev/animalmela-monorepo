'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { cropKeys, regions, type Crop } from '@/lib/crops';
import { cropLabel, stateLabel, translator, type Language } from '@/lib/kisaan/language';
import { EMPTY_PROFILE, STAGES, type ProfileFields, type Stage } from '@/lib/ai/profile';

/**
 * The farmer's own farm profile for Kisaan AI answers. Everything here is entered or confirmed by the
 * farmer, and can be changed or deleted at any time; the next answer uses the change.
 */
export default function FarmProfile({
  language,
  profile,
  onSave,
  onDelete,
  onDeleteHistory,
}: {
  language: Language;
  profile: ProfileFields | null;
  onSave: (fields: ProfileFields) => Promise<string | undefined>;
  onDelete: () => Promise<void>;
  onDeleteHistory: () => Promise<void>;
}) {
  const t = translator(language);
  const [draft, setDraft] = useState<ProfileFields>(EMPTY_PROFILE);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDraft(profile ? { ...EMPTY_PROFILE, ...profile } : EMPTY_PROFILE);
  }, [profile]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const error = await onSave(draft);
    setMessage(error ?? t('Saved. Your next answers use it.', 'सहेजा गया। अगले जवाब इसका उपयोग करेंगे।', 'ਸੰਭਾਲਿਆ ਗਿਆ। ਅਗਲੇ ਜਵਾਬ ਇਸ ਨੂੰ ਵਰਤਣਗੇ।'));
    setBusy(false);
  }
  async function act(run: () => Promise<void>, done: string) {
    setBusy(true);
    await run();
    setMessage(done);
    setBusy(false);
  }
  const toggle = (c: Crop) =>
    setDraft((d) => ({ ...d, crops: d.crops.includes(c) ? d.crops.filter((x) => x !== c) : [...d.crops, c].slice(0, 5) }));
  const stageText: Record<Stage, string> = {
    'not-sown': t('Not sown yet', 'अभी बोई नहीं', 'ਹਾਲੇ ਬੀਜੀ ਨਹੀਂ'),
    sown: t('Recently sown', 'अभी बोई है', 'ਹੁਣੇ ਬੀਜੀ'),
    growing: t('Growing', 'बढ़ रही है', 'ਵਧ ਰਹੀ ਹੈ'),
    harvest: t('Ready for harvest', 'कटाई के लिए तैयार', 'ਵਾਢੀ ਲਈ ਤਿਆਰ'),
  };

  return (
    <details id="farm-profile" className="rounded-2xl border bg-white p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-green-900">
        {t('My farm profile and saved chats', 'मेरी खेती की जानकारी और सहेजी बातचीत', 'ਮੇਰੀ ਖੇਤੀ ਦੀ ਜਾਣਕਾਰੀ ਅਤੇ ਸੰਭਾਲੀ ਗੱਲਬਾਤ')}
      </summary>
      <form onSubmit={save} className="mt-3 space-y-3">
        <p className="text-gray-700">
          {t(
            'Only you can see this. AI answers use it when your question leaves out your state or crop.',
            'यह केवल आप देख सकते हैं। सवाल में राज्य या फसल न हो तो AI जवाब इसका उपयोग करते हैं।',
            'ਇਹ ਸਿਰਫ਼ ਤੁਸੀਂ ਵੇਖ ਸਕਦੇ ਹੋ। ਸਵਾਲ ਵਿੱਚ ਸੂਬਾ ਜਾਂ ਫ਼ਸਲ ਨਾ ਹੋਵੇ ਤਾਂ AI ਜਵਾਬ ਇਸ ਨੂੰ ਵਰਤਦੇ ਹਨ।',
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="block font-medium">{t('State', 'राज्य', 'ਸੂਬਾ')}</span>
            <select
              className="w-full rounded-lg border border-gray-300 p-2"
              value={draft.state}
              onChange={(e) => setDraft({ ...draft, state: e.target.value as ProfileFields['state'] })}
            >
              <option value="">—</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {stateLabel(r, language)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{t('District or town', 'ज़िला या शहर', 'ਜ਼ਿਲ੍ਹਾ ਜਾਂ ਸ਼ਹਿਰ')}</span>
            <input
              className="w-full rounded-lg border border-gray-300 p-2"
              maxLength={70}
              value={draft.district}
              onChange={(e) => setDraft({ ...draft, district: e.target.value })}
            />
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{t('Land (acres)', 'ज़मीन (एकड़)', 'ਜ਼ਮੀਨ (ਏਕੜ)')}</span>
            <input
              className="w-full rounded-lg border border-gray-300 p-2"
              type="number"
              min={0.1}
              max={10000}
              step={0.1}
              value={draft.landAcres ?? ''}
              onChange={(e) => setDraft({ ...draft, landAcres: e.target.value ? Number(e.target.value) : null })}
            />
          </label>
        </div>
        <fieldset className="space-y-1">
          <legend className="font-medium">{t('Crops (up to 5)', 'फसलें (5 तक)', 'ਫ਼ਸਲਾਂ (5 ਤੱਕ)')}</legend>
          <div className="flex flex-wrap gap-3">
            {cropKeys.map((c) => (
              <label key={c} className="flex items-center gap-1">
                <input type="checkbox" checked={draft.crops.includes(c)} onChange={() => toggle(c)} />
                {cropLabel(c, language)}
              </label>
            ))}
          </div>
        </fieldset>
        {draft.crops.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-3">
            {draft.crops.map((c) => (
              <label key={c} className="space-y-1">
                <span className="block font-medium">
                  {t('Stage', 'अवस्था', 'ਪੜਾਅ')}: {cropLabel(c, language)}
                </span>
                <select
                  className="w-full rounded-lg border border-gray-300 p-2"
                  value={draft.stages[c] ?? ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      stages: { ...draft.stages, [c]: (e.target.value || undefined) as Stage | undefined },
                    })
                  }
                >
                  <option value="">—</option>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {stageText[s]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-end gap-4">
          <label className="space-y-1">
            <span className="block font-medium">{t('Water', 'पानी', 'ਪਾਣੀ')}</span>
            <select
              className="rounded-lg border border-gray-300 p-2"
              value={draft.water}
              onChange={(e) => setDraft({ ...draft, water: e.target.value as ProfileFields['water'] })}
            >
              <option value="">—</option>
              <option value="irrigated">{t('Irrigated', 'सिंचित', 'ਸਿੰਜਿਆ')}</option>
              <option value="rainfed">{t('Rain-fed', 'बारिश पर निर्भर', 'ਮੀਂਹ ਉੱਤੇ ਨਿਰਭਰ')}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block font-medium">{t('Preferred language', 'पसंद की भाषा', 'ਪਸੰਦ ਦੀ ਭਾਸ਼ਾ')}</span>
            <select
              className="rounded-lg border border-gray-300 p-2"
              value={draft.language}
              onChange={(e) => setDraft({ ...draft, language: e.target.value as ProfileFields['language'] })}
            >
              <option value="">—</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="pa">ਪੰਜਾਬੀ</option>
              <option value="te">తెలుగు</option>
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2">
            <input
              type="checkbox"
              checked={draft.personalize}
              onChange={(e) => setDraft({ ...draft, personalize: e.target.checked })}
            />
            {t('Use my profile in answers', 'जवाबों में मेरी जानकारी इस्तेमाल करें', 'ਜਵਾਬਾਂ ਵਿੱਚ ਮੇਰੀ ਜਾਣਕਾਰੀ ਵਰਤੋ')}
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={busy} className="rounded-lg bg-green-800 px-4 py-2 font-semibold text-white disabled:opacity-60">
            {t('Save profile', 'जानकारी सहेजें', 'ਜਾਣਕਾਰੀ ਸੰਭਾਲੋ')}
          </button>
          <button
            type="button"
            disabled={busy || !profile}
            className="text-red-700 underline disabled:opacity-50"
            onClick={() => act(onDelete, t('Profile deleted.', 'जानकारी हटाई गई।', 'ਜਾਣਕਾਰੀ ਮਿਟਾਈ ਗਈ।'))}
          >
            {t('Delete profile', 'जानकारी हटाएँ', 'ਜਾਣਕਾਰੀ ਮਿਟਾਓ')}
          </button>
          <button
            type="button"
            disabled={busy}
            className="text-red-700 underline disabled:opacity-50"
            onClick={() =>
              act(onDeleteHistory, t('Saved chats deleted.', 'सहेजी बातचीत हटाई गई।', 'ਸੰਭਾਲੀ ਗੱਲਬਾਤ ਮਿਟਾਈ ਗਈ।'))
            }
          >
            {t('Delete all saved chats', 'सारी सहेजी बातचीत हटाएँ', 'ਸਾਰੀ ਸੰਭਾਲੀ ਗੱਲਬਾਤ ਮਿਟਾਓ')}
          </button>
        </div>
        {message && (
          <p role="status" className="text-green-800">
            {message}
          </p>
        )}
      </form>
    </details>
  );
}
