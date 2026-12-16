import mongoose from 'mongoose';
import { z } from 'zod';
import MarketplaceListing from './models/MarketplaceListing';
import { activeListing } from './marketplace/listingInput';
import { containsRegex } from './security/input';
import { indiaDay } from './mandi';

const id = z.string().regex(/^[a-f0-9]{24}$/);
const amount = z.number().positive().max(1e8).multipleOf(0.01);
import { day, rentalTerms, type Terms } from './rentalTerms';
export const rentalCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('request'), id, from: day, until: day, consent: z.literal(true) }),
  z.object({ action: z.literal('quote'), id, amount, consent: z.literal(true) }),
  z.object({ action: z.literal('confirm'), id, amount }),
  z.object({ action: z.literal('cancel'), id }),
  z.object({ action: z.literal('complete'), id }),
  z.object({
    action: z.literal('feedback'),
    id,
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(500),
  }),
]);
export function rentalDays(from: string, until: string, today = indiaDay()) {
  if (!day.safeParse(from).success || !day.safeParse(until).success || from < today || until < from)
    return [];
  const count = (Date.parse(until) - Date.parse(from)) / 86400000 + 1;
  if (count > 30) return [];
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.parse(from) + i * 86400000).toISOString().slice(0, 10),
  );
}
type Booking = {
  _id: mongoose.Types.ObjectId;
  listing: string;
  name: string;
  location: string;
  terms: Terms;
  renter: string;
  owner: string;
  renterContact: string;
  ownerContact?: string;
  from: string;
  until: string;
  status: 'requested' | 'quoted' | 'confirmed' | 'completed' | 'cancelled';
  total?: number;
  reserved?: string[];
  rating?: number;
  comment?: string;
  createdAt: Date;
};
const collection = () => mongoose.connection.db!.collection<Booking>('equipment_bookings');
export async function rentalIndexes() {
  // A multikey unique index serializes competing confirmations even on different servers.
  await collection().createIndex(
    { listing: 1, reserved: 1 },
    { unique: true, partialFilterExpression: { reserved: { $exists: true } } },
  );
}
export function projectBooking(b: Booking, user: string) {
  if (user !== b.owner && user !== b.renter) return null;
  const owner = user === b.owner;
  const { name, location, from, until, status, total, terms, rating, comment } = b;
  return {
    id: String(b._id),
    name,
    location,
    from,
    until,
    status,
    total,
    terms,
    rating,
    comment,
    owner,
    contact: status === 'confirmed' ? (owner ? b.renterContact : b.ownerContact) : undefined,
  };
}
export async function myRentals(user: string) {
  const rows = await collection()
    .find({ $or: [{ owner: user }, { renter: user }] })
    .sort({ _id: -1 })
    .limit(100)
    .toArray();
  return rows.map((b) => projectBooking(b, user)!);
}
type Equipment = {
  _id: unknown;
  name: string;
  sellerId: string;
  location: string;
  specifications?: { rental?: Terms };
};
export async function available(search: string, location: string, from: string, until: string) {
  const reserved = rentalDays(from, until);
  if (!reserved.length) return [];
  const docs = await MarketplaceListing.find({
    ...activeListing(),
    category: 'equipment',
    'specifications.rental.from': { $lte: from },
    'specifications.rental.until': { $gte: until },
    ...(search ? { name: containsRegex(search) } : {}),
    ...(location ? { location: containsRegex(location) } : {}),
  })
    .select('name location specifications.rental')
    .sort({ _id: -1 })
    .limit(100)
    .lean<Equipment[]>();
  const busy = await collection().distinct('listing', {
    listing: { $in: docs.map((d) => String(d._id)) },
    reserved: { $in: reserved },
  });
  return docs.flatMap((d) => {
    const terms = rentalTerms.safeParse(d.specifications?.rental);
    return terms.success && !busy.includes(String(d._id))
      ? [
          {
            id: String(d._id),
            name: d.name,
            location: d.location,
            terms: terms.data,
            estimate: terms.data.dailyRate * reserved.length,
          },
        ]
      : [];
  });
}
async function machine(key: string) {
  return MarketplaceListing.findOne({
    _id: key,
    category: 'equipment',
    ...activeListing(),
  }).lean<Equipment>();
}
export async function applyRental(c: z.infer<typeof rentalCommand>, user: string, contact: string) {
  const db = collection();
  const today = indiaDay();
  if (c.action === 'request') {
    const item = await machine(c.id);
    const terms = rentalTerms.safeParse(item?.specifications?.rental);
    const days = rentalDays(c.from, c.until, today);
    if (
      !contact ||
      !item ||
      String(item.sellerId) === user ||
      !terms.success ||
      !days.length ||
      c.from < terms.data.from ||
      c.until > terms.data.until ||
      (await db.findOne({ listing: c.id, reserved: { $in: days } }))
    )
      return false;
    await db.insertOne({
      _id: new mongoose.Types.ObjectId(),
      listing: c.id,
      name: item.name,
      location: item.location,
      terms: terms.data,
      owner: String(item.sellerId),
      renter: user,
      renterContact: contact,
      from: c.from,
      until: c.until,
      status: 'requested',
      createdAt: new Date(),
    });
    return true;
  }
  const _id = new mongoose.Types.ObjectId(c.id);
  if (c.action === 'quote')
    return (
      !!contact &&
      !!(
        await db.updateOne(
          { _id, owner: user, status: 'requested', from: { $gte: today } },
          { $set: { total: c.amount, ownerContact: contact, status: 'quoted' } },
        )
      ).modifiedCount
    );
  if (c.action === 'confirm') {
    const filter = {
      _id,
      renter: user,
      status: 'quoted' as const,
      total: c.amount,
      from: { $gte: today },
    };
    const booking = await db.findOne(filter);
    if (!booking) return false;
    const item = await machine(booking.listing);
    const current = rentalTerms.safeParse(item?.specifications?.rental);
    if (
      !current.success ||
      String(item?.sellerId) !== booking.owner ||
      JSON.stringify(current.data) !== JSON.stringify(booking.terms)
    )
      return false;
    const reserved = rentalDays(booking.from, booking.until, today);
    if (!reserved.length) return false;
    await rentalIndexes();
    try {
      return !!(await db.updateOne(filter, { $set: { reserved, status: 'confirmed' } })).modifiedCount;
    } catch (e) {
      if ((e as { code?: number }).code === 11000) return false;
      throw e;
    }
  }
  if (c.action === 'cancel')
    return !!(
      await db.updateOne(
        {
          _id,
          $or: [{ owner: user }, { renter: user }],
          status: { $in: ['requested', 'quoted', 'confirmed'] },
        },
        { $set: { status: 'cancelled' }, $unset: { reserved: '' } },
      )
    ).modifiedCount;
  if (c.action === 'complete')
    return !!(
      await db.updateOne(
        { _id, renter: user, status: 'confirmed', until: { $lte: today } },
        { $set: { status: 'completed' } },
      )
    ).modifiedCount;
  return !!(
    await db.updateOne(
      { _id, renter: user, status: 'completed', rating: { $exists: false } },
      { $set: { rating: c.rating, comment: c.comment } },
    )
  ).modifiedCount;
}
