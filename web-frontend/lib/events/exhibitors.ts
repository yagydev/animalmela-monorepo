import mongoose from 'mongoose';
import { z } from 'zod';
import { Event } from '../models/CMSModels';
import type { CmsEventListItem } from '../cmsEventTypes';
import { calendarDates } from './calendar';

const id = z.string().regex(/^[a-f0-9]{24}$/);
const fee = z.number().int().min(0).max(10000000);
const stall = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/)
  .max(30);
export const command = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('apply'),
    event: id,
    schedule: z.string().max(400),
    business: z.string().trim().min(2).max(120),
    exhibit: z.string().trim().min(3).max(700),
    consent: z.literal(true),
  }),
  z.object({ action: z.literal('offer'), id, stall, fee, terms: z.string().trim().min(3).max(600) }),
  z.object({ action: z.literal('accept'), id, stall, fee }),
  z.object({ action: z.literal('cancel'), id }),
  z.object({ action: z.literal('decline'), id }),
]);
type Application = {
  _id: mongoose.Types.ObjectId;
  event: string;
  schedule: string;
  title: string;
  owner: string;
  contact: string;
  business: string;
  exhibit: string;
  created: Date;
  active: boolean;
  status: 'pending' | 'offered' | 'confirmed' | 'cancelled' | 'declined';
  stall?: string;
  terms?: string;
  fee?: number;
  reviewer?: string;
};
const collection = () => mongoose.connection.db!.collection<Application>('mela_exhibitors');
export async function openMelas() {
  const docs = await Event.find({ status: 'published', 'verification.eventStatus': 'confirmed' })
    .select('title date endDate verification location slug')
    .sort({ date: 1 })
    .lean();
  const events: CmsEventListItem[] = JSON.parse(JSON.stringify(docs));
  return events.flatMap((e) => {
    const dates = calendarDates(e);
    if (!dates || !e._id) return [];
    const place = [e.location?.name, e.location?.city, e.location?.state].filter(Boolean).join(', ');
    const format = (value: string) =>
      new Date(value).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    const title = [
      e.title,
      place,
      format(e.date!) +
        (e.endDate && format(e.endDate) !== format(e.date!) ? ' – ' + format(e.endDate) : ''),
    ]
      .filter(Boolean)
      .join(' · ');
    return [{ id: e._id, title, schedule: JSON.stringify([dates, place]) }];
  });
}
export async function applications(user: string, review: boolean) {
  const rows = await collection()
    .find(review ? { active: true } : { owner: user })
    .sort({ created: -1 })
    .toArray();
  return rows.map(({ _id, owner, reviewer, contact, ...row }) => ({
    ...row,
    id: String(_id),
    contact: review ? contact : undefined,
    own: user === owner,
  }));
}
export async function changeApplication(
  c: z.infer<typeof command>,
  user: { id: string; isAdmin?: boolean; mobile?: string | null; email?: string | null },
) {
  const db = collection();
  await db.createIndex(
    { event: 1, owner: 1 },
    { unique: true, partialFilterExpression: { active: true } },
  );
  await db.createIndex(
    { event: 1, stall: 1 },
    { unique: true, partialFilterExpression: { active: true, stall: { $type: 'string' } } },
  );
  try {
    if (c.action === 'apply') {
      const contact = user.mobile || user.email;
      const mela = (await openMelas()).find((m) => m.id === c.event && m.schedule === c.schedule);
      if (!contact || !mela) return false;
      await db.insertOne({
        _id: new mongoose.Types.ObjectId(),
        event: mela.id,
        title: mela.title,
        schedule: mela.schedule,
        owner: user.id,
        contact,
        business: c.business,
        exhibit: c.exhibit,
        created: new Date(),
        status: 'pending',
        active: true,
      });
      return true;
    }
    const _id = new mongoose.Types.ObjectId(c.id);
    const row = await db.findOne({ _id, active: true });
    if (!row) return false;
    const update = async (patch: Partial<Application>) =>
      !!(await db.updateOne({ _id, active: true, status: row.status }, { $set: patch })).modifiedCount;
    if (c.action === 'cancel')
      return row.owner === user.id && update({ active: false, status: 'cancelled' });
    if (c.action === 'decline')
      return (
        !!user.isAdmin &&
        row.owner !== user.id &&
        row.status !== 'confirmed' &&
        update({ active: false, status: 'declined', reviewer: user.id })
      );
    if (!(await openMelas()).some((m) => m.id === row.event && m.schedule === row.schedule))
      return false;
    if (c.action === 'offer')
      return (
        !!user.isAdmin &&
        row.owner !== user.id &&
        row.status === 'pending' &&
        await update({ status: 'offered', stall: c.stall, fee: c.fee, terms: c.terms, reviewer: user.id })
      );
    return (
      row.owner === user.id &&
      row.status === 'offered' &&
      row.fee === c.fee &&
      row.stall === c.stall &&
      update({ status: 'confirmed' })
    );
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return false;
    throw e;
  }
}
