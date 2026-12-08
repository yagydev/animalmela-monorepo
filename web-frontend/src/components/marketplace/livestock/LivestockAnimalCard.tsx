'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { parseLivestockSpec } from '@/lib/livestock/livestockSpecifications';
import { useTranslation } from '@/lib/useTranslation';

export type LivestockListingCard = {
  _id: string;
  name: string;
  price: number;
  images: string[];
  location: string;
  specifications?: unknown;
  featured?: boolean;
};

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function useSaved(id: string) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const ids: string[] = JSON.parse(localStorage.getItem('livestock_saved') || '[]');
    setSaved(ids.includes(id));
  }, [id]);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const ids: string[] = JSON.parse(localStorage.getItem('livestock_saved') || '[]');
    const next = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
    localStorage.setItem('livestock_saved', JSON.stringify(next));
    setSaved(!saved);
  };
  return { saved, toggle };
}

function useShare(id: string, name: string) {
  const [copied, setCopied] = useState(false);
  const share = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/marketplace/livestock/${id}`;
    if (navigator.share) {
      navigator.share({ title: name, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };
  return { share, copied };
}

export function LivestockAnimalCard({
  item,
  onAddToCompare,
  isInCompare = false,
}: {
  item: LivestockListingCard;
  onAddToCompare?: (item: LivestockListingCard) => void;
  isInCompare?: boolean;
}) {
  const { t } = useTranslation();
  const spec = parseLivestockSpec(item.specifications);
  const hasImage = item.images?.length > 0 && item.images[0] && !item.images[0].includes('placeholder');
  const img = hasImage ? item.images[0] : null;
  const typeLabel = spec.animalType ? String(spec.animalType) : 'Livestock';
  const breed = spec.breed || item.name.split('—')[0].trim().slice(0, 48);
  const { saved, toggle: toggleSave } = useSaved(item._id);
  const { share, copied } = useShare(item._id, item.name);

  const whatsappText = encodeURIComponent(
    `नमस्ते! मुझे आपका ${item.name} (₹${item.price.toLocaleString('en-IN')}) खरीदना है। KisaanMela पर देखा — क्या यह अभी उपलब्ध है?`
  );
  const whatsappUrl = `https://wa.me/919999778321?text=${whatsappText}`;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:border-green-300 hover:shadow-md">
      <Link href={`/marketplace/livestock/${item._id}`} className="block">
        <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
          {img ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={img} alt="" className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-gray-50">
              <span className="text-4xl opacity-40">🐄</span>
              <span className="text-xs text-gray-400">{t('livestock.card.noPhoto')}</span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="rounded-full bg-green-500 px-3 py-1 text-xs font-semibold text-white hover:bg-green-600"
              >
                {t('livestock.card.requestPhoto')}
              </a>
            </div>
          )}

          {/* Badges */}
          {item.featured && (
            <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white shadow">
              {t('livestock.card.featured')}
            </span>
          )}
          {spec.verifiedListing && (
            <span className="absolute left-2 bottom-2 rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white shadow">
              {t('livestock.card.verified')}
            </span>
          )}

          {/* Top-right action strip */}
          <div className="absolute right-2 top-2 flex flex-col gap-1">
            <button
              type="button"
              onClick={toggleSave}
              title={saved ? t('livestock.card.unsave') : t('livestock.card.save')}
              className={`flex h-7 w-7 items-center justify-center rounded-full text-sm shadow backdrop-blur transition ${
                saved ? 'bg-rose-500 text-white' : 'bg-white/80 text-gray-500 hover:bg-rose-50 hover:text-rose-500'
              }`}
            >
              {saved ? '♥' : '♡'}
            </button>
            <button
              type="button"
              onClick={share}
              title={copied ? t('livestock.card.copied') : t('livestock.card.share')}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-xs text-gray-500 shadow backdrop-blur hover:bg-blue-50 hover:text-blue-600 transition"
            >
              {copied ? '✓' : '⬆'}
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{typeLabel}</p>
            {spec.lactationStatus && (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700 ring-1 ring-green-200">
                {spec.lactationStatus}
              </span>
            )}
          </div>
          <h3 className="mt-1 line-clamp-2 text-base font-semibold text-gray-900 group-hover:text-green-800">{breed}</h3>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-gray-600">
            {spec.milkYieldPerDay != null && (
              <span className="font-medium text-green-700">🥛 {spec.milkYieldPerDay} L/day</span>
            )}
            {spec.ageYears != null && <span>📅 {spec.ageYears} yr</span>}
            {spec.pregnant === true && (
              <span className="font-medium text-rose-600">{t('livestock.card.pregnant')}</span>
            )}
          </div>
          <p className="mt-3 text-xl font-bold text-green-800">{money(item.price)}</p>
          {spec.negotiable && (
            <p className="text-xs text-gray-400">{t('livestock.card.negotiable')}</p>
          )}
          <p className="mt-1 truncate text-sm text-gray-500">📍 {item.location}</p>
        </div>

        {/* Inline price guide prompt (Animall-style) */}
        <div className="mx-4 mb-3 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200">
          <span className="text-xs text-amber-800">{t('livestock.card.knowPrice')}</span>
          <Link
            href="/marketplace/livestock/price-guide"
            onClick={(e) => e.stopPropagation()}
            className="text-xs font-semibold text-amber-700 hover:underline whitespace-nowrap"
          >
            {t('livestock.card.knowPriceBtn')}
          </Link>
        </div>
      </Link>

      <div className="flex gap-2 px-4 pb-4 pt-0">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] py-2 text-sm font-semibold text-white hover:bg-[#1ebe5d] transition"
        >
          {t('livestock.card.whatsapp')}
        </a>
        <Link
          href={`/marketplace/livestock/${item._id}#interested`}
          className="inline-flex items-center justify-center rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800 hover:bg-green-50"
        >
          {t('livestock.card.contact')}
        </Link>
        {onAddToCompare && (
          <button
            type="button"
            onClick={() => onAddToCompare(item)}
            title={isInCompare ? t('livestock.card.inCompare') : t('livestock.card.addCompare')}
            className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
              isInCompare
                ? 'border-blue-400 bg-blue-50 text-blue-700'
                : 'border-gray-300 text-gray-500 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
            }`}
          >
            {isInCompare ? t('livestock.card.inCompare') : t('livestock.card.addCompare')}
          </button>
        )}
      </div>
    </div>
  );
}
