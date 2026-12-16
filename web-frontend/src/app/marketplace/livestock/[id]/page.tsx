import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/seo/JsonLd';
import { absoluteUrl, breadcrumbJsonLd } from '@/lib/seo/site';
import { parseLivestockSpec } from '@/lib/livestock/livestockSpecifications';
import { LivestockAnimalCard, PashuGyanChat, type LivestockListingCard } from '@/components/marketplace/livestock';
import { ImageGallery, SaveButton, LeadForm, ReportSection, ReviewsList, ReviewForm, ChatButton } from './ListingDetailClient';

/* ── Types ──────────────────────────────────────────────────── */
type Seller = {
  _id: string; name: string; phone: string; location: string;
  rating: number | null; ratingCount: number; verifiedSeller?: boolean;
};
type Listing = {
  _id: string; name: string; description: string; price: number;
  images: string[]; location: string; specifications?: unknown;
  viewsCount?: number; sellerId: Seller;
};
type Review = { rating: number; comment?: string; buyerName: string; createdAt: string };
type ApiData = { listing: Listing; relatedListings: LivestockListingCard[]; reviews?: Review[] };

/* ── Server-side data fetch ─────────────────────────────────── */
async function getListing(id: string): Promise<ApiData | null> {
  try {
    // Use absolute URL for server-side fetch
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const res = await fetch(`${baseUrl}/api/marketplace/livestock/${id}`, {
      next: { revalidate: 60 }, // ISR — revalidate every 60s
    });
    if (!res.ok) return null;
    const j = await res.json();
    return j.success && j.data?.listing ? (j.data as ApiData) : null;
  } catch {
    return null;
  }
}

/* ── generateMetadata for SEO ───────────────────────────────── */
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> }
): Promise<Metadata> {
  const { id } = await params;
  const data = await getListing(id);
  if (!data) return { title: 'Listing not found — KisaanMela' };

  const L = data.listing;
  const spec = parseLivestockSpec(L.specifications);
  const title = `${L.name} — ₹${Number(L.price).toLocaleString('en-IN')} | KisaanMela`;
  const description = [
    spec.breed && `${spec.breed}`,
    spec.animalType && `${String(spec.animalType)}`,
    spec.milkYieldPerDay != null && `${spec.milkYieldPerDay} L/day milk`,
    spec.ageYears != null && `${spec.ageYears} years old`,
    `${L.location}`,
    `₹${Number(L.price).toLocaleString('en-IN')}`,
  ].filter(Boolean).join(' · ');

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/marketplace/livestock/${id}`,
      images: L.images?.[0] ? [{ url: L.images[0], width: 800, height: 600 }] : [],
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description },
    alternates: {
      canonical: `/marketplace/livestock/${id}`,
    },
  };
}

/* ── Helper ─────────────────────────────────────────────────── */
function money(n: number) { return `₹${Number(n).toLocaleString('en-IN')}`; }

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <span aria-label={`${value} out of 5`} className="text-amber-500">
      {'★'.repeat(full)}<span className="text-gray-300">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

/* ── Page (Server Component) ────────────────────────────────── */
export default async function LivestockDetailPage(
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const data = await getListing(id);

  if (!data) notFound();

  const L = data.listing;
  const spec = parseLivestockSpec(L.specifications);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm text-gray-500">
        <Link href="/marketplace/livestock" className="text-green-700 hover:underline">Livestock</Link>
        <span>/</span>
        {spec.animalType && <><Link href={`/marketplace/livestock?type=${spec.animalType}`} className="text-green-700 hover:underline capitalize">{String(spec.animalType)}</Link><span>/</span></>}
        <span className="truncate max-w-[200px]">{L.name}</span>
      </nav>

      {/* JSON-LD for search engines and AI assistants: the listing as a Product with an Offer, plus breadcrumbs */}
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            '@id': `${absoluteUrl(`/marketplace/livestock/${id}`)}#product`,
            name: L.name,
            description: L.description,
            url: absoluteUrl(`/marketplace/livestock/${id}`),
            image: (L.images ?? []).map((src) => absoluteUrl(src)),
            category: ['Livestock', spec.animalType && String(spec.animalType)].filter(Boolean).join(' > '),
            sku: id,
            additionalProperty: [
              spec.breed && { '@type': 'PropertyValue', name: 'Breed', value: String(spec.breed) },
              spec.ageYears != null && { '@type': 'PropertyValue', name: 'Age', value: spec.ageYears, unitText: 'years' },
              spec.milkYieldPerDay != null && { '@type': 'PropertyValue', name: 'Milk yield', value: spec.milkYieldPerDay, unitText: 'litres per day' },
            ].filter(Boolean),
            offers: {
              '@type': 'Offer',
              url: absoluteUrl(`/marketplace/livestock/${id}`),
              price: L.price,
              priceCurrency: 'INR',
              availability: 'https://schema.org/InStock',
              areaServed: L.location,
              seller: {
                '@type': 'Person',
                name: L.sellerId.name,
                url: absoluteUrl(`/marketplace/livestock/seller/${encodeURIComponent(String(L.sellerId._id))}`),
              },
            },
          },
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Livestock', path: '/marketplace/livestock' },
            { name: L.name, path: `/marketplace/livestock/${id}` },
          ]),
        ]}
      />

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {/* Image gallery — client component for interactivity */}
        <ImageGallery images={L.images} />

        <div className="p-5 sm:p-8">
          {/* Title + Price — server rendered */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              {spec.animalType && (
                <p className="text-sm font-bold uppercase tracking-wide text-green-700">{String(spec.animalType)}</p>
              )}
              <h1 className="text-2xl font-bold text-gray-900">{L.name}</h1>
              <p className="mt-2 text-3xl font-bold text-green-700">{money(L.price)}</p>
              {spec.negotiable && <p className="mt-1 text-sm text-gray-500">💬 Price negotiable</p>}
            </div>
            <div className="text-right text-sm text-gray-500">
              <p>📍 {L.location}</p>
              {(L.viewsCount ?? 0) > 0 && <p className="mt-1">{L.viewsCount} views</p>}
            </div>
          </div>

          {/* Animal specs — server rendered */}
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <section>
              <h2 className="font-semibold text-gray-900">Animal details</h2>
              <ul className="mt-3 space-y-2 text-sm text-gray-700">
                {spec.breed && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Breed</span><span className="font-medium">{spec.breed}</span></li>}
                {spec.ageYears != null && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Age</span><span className="font-medium">{spec.ageYears} years</span></li>}
                {spec.ageMonths != null && spec.ageYears == null && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Age</span><span className="font-medium">{spec.ageMonths} months</span></li>}
                {spec.milkYieldPerDay != null && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Milk yield</span><span className="font-medium text-green-700">~{spec.milkYieldPerDay} L/day</span></li>}
                {spec.lactationStatus && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Lactation</span><span className="font-medium">{spec.lactationStatus}</span></li>}
                {spec.pregnant === true && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Pregnant</span><span className="font-medium text-pink-600">🤰 Yes</span></li>}
                {spec.healthSummary && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Health</span><span className="font-medium">{spec.healthSummary}</span></li>}
                {spec.vaccinationSummary && <li className="flex gap-2"><span className="text-gray-400 w-24 shrink-0">Vaccination</span><span className="font-medium">{spec.vaccinationSummary}</span></li>}
              </ul>
            </section>

            {/* Seller card */}
            <section className="rounded-xl border border-gray-100 bg-gray-50 p-4">
              <h2 className="font-semibold text-gray-900">Seller</h2>
              <Link
                href={`/marketplace/livestock/seller/${encodeURIComponent(String(L.sellerId._id))}`}
                className="mt-2 inline-block font-medium text-green-800 hover:underline"
              >
                {L.sellerId.name}
              </Link>
              <p className="text-sm text-gray-600 mt-1">
                {L.sellerId.rating != null && L.sellerId.ratingCount > 0 ? (
                  <><Stars value={L.sellerId.rating} /> {L.sellerId.rating.toFixed(1)} ({L.sellerId.ratingCount} buyers)</>
                ) : (
                  <span className="text-gray-400">No ratings yet</span>
                )}
                {' · '}{L.sellerId.location}
              </p>
              {L.sellerId.verifiedSeller && (
                <span className="mt-2 inline-block rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white">
                  ✓ Verified by KisaanMela
                </span>
              )}
              <Link
                href={`/marketplace/livestock/seller/${encodeURIComponent(String(L.sellerId._id))}`}
                className="mt-2 block text-xs text-green-700 hover:underline"
              >
                View all listings by this seller →
              </Link>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <a href="#enquiry" className="inline-flex justify-center rounded-xl bg-green-600 px-4 py-3 text-sm font-bold text-white hover:bg-green-700">
                  📞 Contact seller
                </a>
                {/* Save button — client component (needs localStorage) */}
                <SaveButton id={id} />
              </div>
              {/* Chat — client component */}
              <div className="mt-2">
                <ChatButton listingId={id} listingTitle={L.name} sellerName={L.sellerId.name} />
              </div>
              {/* WhatsApp share */}
              <a href={`https://wa.me/?text=${encodeURIComponent(`KisaanMela pe dekho yeh ${L.name} — ${money(L.price)}, ${L.location}: https://www.kisaanmela.com/marketplace/livestock/${id}`)}`}
                target="_blank" rel="noopener noreferrer"
                className="mt-2 flex items-center gap-2 text-xs text-green-700 hover:underline">
                📲 WhatsApp pe share karo
              </a>
            </section>
          </div>

          {spec.videoUrl && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">Video</h2>
              <a href={spec.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-green-700 underline">▶ Open video</a>
            </section>
          )}

          {L.description && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">Description</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{L.description}</p>
            </section>
          )}

          {/* Reviews — server rendered content, no interactivity needed */}
          <ReviewsList reviews={data.reviews ?? []} sellerName={L.sellerId.name} />
          <div className="mt-4">
            <ReviewForm sellerId={L.sellerId._id.toString()} listingId={id} />
          </div>

          {/* Lead form — client */}
          <div className="mt-8">
            <LeadForm listingId={id} />
          </div>

          {/* Related listings */}
          {data.relatedListings?.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold text-gray-900">Similar nearby</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {data.relatedListings.map((item) => (
                  <LivestockAnimalCard key={item._id} item={item} />
                ))}
              </div>
            </section>
          )}

          <div className="mt-8 border-t border-gray-100 pt-4">
            <ReportSection listingId={id} />
          </div>
        </div>
      </div>

      {/* AI Chat — client */}
      <PashuGyanChat
        listingContext={[
          spec.animalType && `Animal: ${String(spec.animalType)}`,
          spec.breed && `Breed: ${spec.breed}`,
          `Price: ${money(L.price)}`,
          spec.milkYieldPerDay != null && `Milk yield: ${spec.milkYieldPerDay} L/day`,
          spec.ageYears != null && `Age: ${spec.ageYears} years`,
          L.location && `Location: ${L.location}`,
        ].filter(Boolean).join(', ')}
      />
    </div>
  );
}
