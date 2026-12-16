import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LivestockAnimalCard, type LivestockListingCard } from '@/components/marketplace/livestock';

type SellerInfo = {
  id: string;
  name: string;
  rating: number | null;
  ratingCount: number;
  memberSince: string | null;
  totalListings: number;
};
type Review = { rating: number; comment: string; buyerName: string; createdAt: string };
type ApiData = { seller: SellerInfo; listings: LivestockListingCard[]; reviews: Review[] };

async function getSellerProfile(sellerId: string): Promise<ApiData | null> {
  try {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const res = await fetch(`${base}/api/marketplace/livestock/seller/${encodeURIComponent(sellerId)}`, {
      next: { revalidate: 120 },
    });
    if (!res.ok) return null;
    const j = await res.json();
    return j.success ? (j.data as ApiData) : null;
  } catch {
    return null;
  }
}

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id } = await params;
  const data = await getSellerProfile(id);
  if (!data) return { title: 'Seller not found — KisaanMela' };
  const { seller } = data;
  return {
    title: `${seller.name} — Livestock Seller | KisaanMela`,
    description: `${seller.totalListings} livestock listings by ${seller.name} on KisaanMela.`,
    alternates: { canonical: `/marketplace/livestock/seller/${id}` },
  };
}

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span aria-label={`${value} out of 5`} className="text-amber-500">
      {'★'.repeat(full)}<span className="text-gray-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

export default async function SellerProfilePage(
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const data = await getSellerProfile(id);

  if (!data || data.listings.length === 0) notFound();

  const { seller, listings, reviews } = data;

  const memberYear = seller.memberSince
    ? new Date(seller.memberSince).getFullYear()
    : null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50/60 to-gray-50 pb-16">
      {/* Header */}
      <div className="border-b border-green-100 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <Link href="/marketplace/livestock" className="text-sm font-medium text-green-800 hover:underline">
            ← Livestock marketplace
          </Link>

          <div className="mt-4 flex flex-wrap items-center gap-5">
            {/* Avatar placeholder */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-green-100 text-3xl">
              🧑‍🌾
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-gray-900">{seller.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-gray-600">
                {seller.rating != null && seller.ratingCount > 0 ? (
                  <span>
                    <Stars value={seller.rating} /> {seller.rating.toFixed(1)} ({seller.ratingCount} ratings)
                  </span>
                ) : (
                  <span className="text-gray-400">No ratings yet</span>
                )}
                {memberYear && <span>Member since {memberYear}</span>}
                <span>{seller.totalListings} listing{seller.totalListings !== 1 ? 's' : ''}</span>
              </div>
            </div>
          </div>

          {/* Trust nudge */}
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800 ring-1 ring-green-200">
              ✓ KisaanMela seller
            </span>
            {seller.ratingCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                ★ Rated by {seller.ratingCount} buyer{seller.ratingCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Listings grid */}
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          Animals for sale ({listings.length})
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((item) => (
            <LivestockAnimalCard key={item._id} item={item} />
          ))}
        </div>

        {/* Reviews */}
        {reviews.length > 0 && (
          <section className="mt-12">
            <h2 className="text-lg font-semibold text-gray-900">
              Buyer reviews ({reviews.length})
            </h2>
            <div className="mt-4 space-y-4">
              {reviews.map((r, i) => (
                <div key={i} className="rounded-xl border border-gray-100 bg-white p-4">
                  <div className="flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="text-sm font-medium text-gray-700">{r.buyerName}</span>
                    <span className="ml-auto text-xs text-gray-400">
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  {r.comment && <p className="mt-2 text-sm text-gray-600">{r.comment}</p>}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
