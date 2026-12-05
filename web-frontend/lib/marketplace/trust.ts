import SellerReview from '@/lib/models/SellerReview';

export * from './trustFields';

export type SellerRating = { average: number | null; count: number };

/** Average rating and count per seller, from visible reviews only. */
export async function getSellerRatings(sellerIds: string[]): Promise<Record<string, SellerRating>> {
  const ids = Array.from(new Set(sellerIds.filter(Boolean).map(String)));
  const out: Record<string, SellerRating> = Object.fromEntries(ids.map((id) => [id, { average: null, count: 0 }]));
  if (ids.length === 0) return out;
  const rows = await SellerReview.aggregate<{ _id: string; avg: number; count: number }>([
    { $match: { sellerId: { $in: ids }, hidden: false } },
    { $group: { _id: '$sellerId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  for (const r of rows) out[r._id] = { average: Math.round(r.avg * 10) / 10, count: r.count };
  return out;
}

export async function getSellerRating(sellerId: string): Promise<SellerRating> {
  return (await getSellerRatings([sellerId]))[String(sellerId)] || { average: null, count: 0 };
}
