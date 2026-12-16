'use client';

import { useState, type FormEvent } from 'react';
import type { EventVerification } from '@/lib/cmsEventTypes';
import { EVENT_STATUSES } from '@/lib/events/eventVerification';

type Props = {
  event: { _id: string; title: string; verification?: EventVerification };
  onClose: () => void;
  onSaved: () => void;
};

const FIELDS: { key: keyof EventVerification; label: string; type?: string; placeholder?: string; required?: boolean }[] = [
  { key: 'officialSourceUrl', label: 'Where you checked (link)', type: 'url', placeholder: 'https://… organiser, university or government page', required: true },
  { key: 'organiserName', label: 'Organiser', placeholder: 'e.g. Punjab Agricultural University' },
  { key: 'registrationUrl', label: 'Registration link', type: 'url', placeholder: 'https://…' },
  { key: 'entryFee', label: 'Entry fee', placeholder: 'e.g. Free entry' },
  { key: 'hours', label: 'Hours', placeholder: 'e.g. 9 am – 5 pm' },
  { key: 'contactPhone', label: 'Organiser phone', type: 'tel' },
  { key: 'contactEmail', label: 'Organiser email', type: 'email' },
];

/**
 * Records what an editor checked about one event. The server stamps the date and the editor,
 * so the public page can say "Last checked on …" truthfully.
 */
export function VerifyEventDialog({ event, onClose, onSaved }: Props) {
  const v = event.verification ?? {};
  const [form, setForm] = useState<EventVerification>({
    eventStatus: v.eventStatus ?? 'confirmed',
    datesConfirmed: v.datesConfirmed ?? false,
    officialSourceUrl: v.officialSourceUrl ?? '',
    organiserName: v.organiserName ?? '',
    registrationUrl: v.registrationUrl ?? '',
    entryFee: v.entryFee ?? '',
    hours: v.hours ?? '',
    contactPhone: v.contactPhone ?? '',
    contactEmail: v.contactEmail ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/cms/events/${event._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { verification: form } }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not save');
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="verify-title">
      <form onSubmit={save} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
        <h2 id="verify-title" className="text-lg font-semibold text-gray-900">
          Verify: {event.title}
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Fill this in after checking with the organiser or an official page. Saving records today&apos;s date and your account as the check.
          {v.lastVerified && ` Last checked ${new Date(v.lastVerified).toLocaleDateString('en-IN')}.`}
        </p>

        <label className="mt-4 block text-sm font-medium text-gray-700">
          Status
          <select
            value={form.eventStatus}
            onChange={(e) => setForm({ ...form, eventStatus: e.target.value })}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
          >
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={!!form.datesConfirmed}
            onChange={(e) => setForm({ ...form, datesConfirmed: e.target.checked })}
          />
          The start and end dates saved on this event are confirmed
        </label>

        {FIELDS.map((f) => (
          <label key={f.key} className="mt-3 block text-sm font-medium text-gray-700">
            {f.label}
            {f.required && <span className="text-red-600"> *</span>}
            <input
              type={f.type ?? 'text'}
              required={f.required}
              placeholder={f.placeholder}
              value={(form[f.key] as string) ?? ''}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
            />
          </label>
        ))}

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-gray-300 px-4 py-2 text-sm">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? 'Saving…' : 'Save verification'}
          </button>
        </div>
      </form>
    </div>
  );
}
