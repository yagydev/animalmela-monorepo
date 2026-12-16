import { z } from 'zod';
import mongoose, { Schema, Model } from 'mongoose';

const label = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(new RegExp(String.raw`^[\p{L}\p{M}\d ()/.,-]+$`, 'u'))
  .refine(s => s.replace(/\D/g, '').length < 9);
const price = z
  .number()
  .positive()
  .max(1e9)
  .refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 0.0001);
const id = z.string().regex(/^[a-f0-9]{24}$/);
const bid = { id, offer: id };
export const command = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('post'),
    crop: label,
    grade: label,
    location: label,
    quantity: price,
    unit: z.enum(['kg', 'quintal', 'tonne', 'piece']),
    budget: price,
    deadline: z.string().regex(/^\d{4}-\d\d-\d\d$/),
    consent: z.literal(true)
  }),
  z.object({ action: z.literal('quote'), id, amount: price, consent: z.literal(true) }),
  z.object({ action: z.literal('counter'), ...bid, amount: price }),
  z.object({ action: z.literal('accept'), ...bid, amount: price }),
  z.object({ action: z.literal('close'), id })
]);
export function deadline(value: string, now = new Date()) {
  const date = new Date(value + 'T23:59:59.999+05:30');
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value ||
    date <= now ||
    +date - +now > 90 * 86400000
  )
    return null;
  return date;
}
type Offer = { key: string; seller: string; contact: string; amount: number; counter?: number };
type RequestDoc = {
  buyer: string;
  contact: string;
  crop: string;
  grade: string;
  location: string;
  quantity: number;
  unit: string;
  budget: number;
  expires: Date;
  offers: Offer[];
  winner?: string;
  closed: boolean;
};
const schema = new Schema<RequestDoc>(
  {
    buyer: String,
    contact: String,
    crop: String,
    grade: String,
    location: String,
    quantity: Number,
    unit: String,
    budget: Number,
    expires: Date,
    offers: [
      { _id: false, key: String, seller: String, contact: String, amount: Number, counter: Number }
    ],
    winner: String,
    closed: { type: Boolean, default: false }
  },
  { timestamps: true }
);
schema.index({ closed: 1, expires: 1 });
schema.index({ buyer: 1 });
schema.index({ 'offers.seller': 1 });
export const Requests =
  (mongoose.models.BuyerRequest as Model<RequestDoc>) ||
  mongoose.model<RequestDoc>('BuyerRequest', schema);

export function visible(r: RequestDoc, user: string) {
  const mine = r.buyer === user;
  const offers = r.offers
    .filter(o => mine || o.seller === user)
    .map(o => ({
      key: o.key,
      amount: o.amount,
      counter: o.counter,
      accepted: r.winner === o.key,
      contact: r.winner === o.key ? (mine ? o.contact : r.contact) : undefined
    }));
  return {
    mine,
    crop: r.crop,
    location: r.location,
    grade: r.grade,
    quantity: r.quantity,
    unit: r.unit,
    budget: r.budget,
    deadline: r.expires.toISOString().slice(0, 10),
    closed: r.closed || r.expires <= new Date(),
    offers
  };
}
export async function applyRequest(c: z.infer<typeof command>, user: string, contact: string) {
  if (c.action === 'post') {
    const expires = deadline(c.deadline);
    if (!expires || !contact) return false;
    await Requests.create({
      buyer: user,
      contact,
      expires,
      crop: c.crop,
      location: c.location,
      grade: c.grade,
      unit: c.unit,
      quantity: c.quantity,
      budget: c.budget
    });
    return true;
  }
  const open = { _id: c.id, closed: false, expires: { $gt: new Date() } };
  if (c.action === 'close')
    return !!(await Requests.updateOne({ ...open, buyer: user }, { $set: { closed: true } }))
      .modifiedCount;
  if (c.action === 'quote') {
    if (!contact) return false;
    const offer = {
      key: new mongoose.Types.ObjectId().toString(),
      seller: user,
      contact,
      amount: c.amount
    };
    return !!(
      await Requests.updateOne(
        {
          ...open,
          buyer: { $ne: user },
          'offers.seller': { $ne: user },
          'offers.49': { $exists: false }
        },
        { $push: { offers: offer } }
      )
    ).modifiedCount;
  }
  if (c.action === 'counter') {
    return !!(
      await Requests.updateOne(
        { ...open, buyer: user, offers: { $elemMatch: { key: c.offer, counter: { $exists: false } } } },
        { $set: { 'offers.$.counter': c.amount } }
      )
    ).modifiedCount;
  }
  // A buyer accepts the original offer, or its seller accepts the buyer's counter.
  // The amount and open state are compared in the same write that closes the request.
  const accepted = await Requests.updateOne(
    {
      ...open,
      $or: [
        {
          buyer: user,
          offers: { $elemMatch: { key: c.offer, amount: c.amount, counter: { $exists: false } } }
        },
        { offers: { $elemMatch: { key: c.offer, seller: user, counter: c.amount } } }
      ]
    },
    { $set: { winner: c.offer, closed: true } }
  );
  return !!accepted.modifiedCount;
}
