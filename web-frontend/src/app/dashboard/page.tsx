'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { sanitizeStoredAccessToken } from '@/lib/clientAccessToken';
import {
  ShoppingBagIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  StarIcon,
  PlusCircleIcon,
  BuildingStorefrontIcon,
  HeartIcon,
  DocumentTextIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowTrendingUpIcon,
} from '@heroicons/react/24/outline';

interface UserData {
  id: string;
  name: string;
  role: string;
  mobile?: string;
}

interface SellerLead {
  _id: string;
  listingTitle?: string;
  listingId: string;
  buyerName?: string;
  buyerMessage?: string;
  status: string;
  createdAt: string;
}

interface SellerListing {
  _id: string;
  name: string;
  price: number;
  status: string;
  viewsCount?: number;
  leadCount?: number;
  images?: string[];
}

interface SellerData {
  rating: { avg: number; count: number };
  listings: SellerListing[];
  leads: SellerLead[];
}

interface BuyerLead {
  _id: string;
  listingId: string;
  listing?: { name: string; price: number; images?: string[]; status: string };
  status: string;
  createdAt: string;
  sellerPhone?: string;
}

interface BuyerData {
  leads: BuyerLead[];
}

function StatCard({
  label,
  value,
  description,
  icon,
  colorClass,
}: {
  label: string;
  value: string;
  description: string;
  icon: React.ReactNode;
  colorClass: string;
}) {
  return (
    <div className={`bg-white rounded-xl shadow-sm border p-6 ${colorClass}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-600">{label}</span>
        {icon}
      </div>
      <p className="text-3xl font-bold text-gray-900 mb-1">{value}</p>
      <p className="text-xs text-gray-500">{description}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    approved: 'bg-green-100 text-green-700',
    active: 'bg-green-100 text-green-700',
    pending: 'bg-yellow-100 text-yellow-700',
    new: 'bg-blue-100 text-blue-700',
    contacted: 'bg-purple-100 text-purple-700',
    closed: 'bg-gray-100 text-gray-600',
    rejected: 'bg-red-100 text-red-700',
    spam: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserData | null>(null);
  const [sellerData, setSellerData] = useState<SellerData | null>(null);
  const [buyerData, setBuyerData] = useState<BuyerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);

  useEffect(() => {
    async function load() {
      if (typeof window !== 'undefined') sanitizeStoredAccessToken();
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        setUnauthorized(true);
        setLoading(false);
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const meRes = await fetch('/api/me', { headers, credentials: 'include' });
        if (meRes.status === 401) { setUnauthorized(true); setLoading(false); return; }
        const meJson = await meRes.json();
        if (!meJson.success) { setUnauthorized(true); setLoading(false); return; }
        const u: UserData = meJson.data.user;
        setUser(u);

        const role = u.role === 'buyer' ? 'buyer' : 'seller';
        const dashRes = await fetch(`/api/marketplace/livestock/dashboard?role=${role}`, {
          headers, credentials: 'include',
        });
        if (dashRes.ok) {
          const dashJson = await dashRes.json();
          if (dashJson.success) {
            if (role === 'seller') setSellerData(dashJson.data as SellerData);
            else setBuyerData(dashJson.data as BuyerData);
          }
        }
      } catch {
        // network — show zeros
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8 animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-64 mb-2" />
            <div className="h-4 bg-gray-100 rounded w-48" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 animate-pulse">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-4 bg-gray-200 rounded w-28" />
                  <div className="h-8 w-8 bg-gray-200 rounded-full" />
                </div>
                <div className="h-8 bg-gray-200 rounded w-20 mb-1" />
                <div className="h-3 bg-gray-100 rounded w-36" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-md text-center">
          <h2 className="text-2xl font-semibold text-gray-900 mb-3">Sign in required</h2>
          <p className="text-gray-600 mb-6">Please log in to view your dashboard.</p>
          <Link
            href="/login"
            className="inline-block bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-md font-medium transition-colors"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const isSeller = user?.role !== 'buyer';

  // — Seller stats —
  const listings = sellerData?.listings ?? [];
  const sellerLeads = sellerData?.leads ?? [];
  const activeListing = listings.filter((l) => l.status === 'approved').length;
  const pendingListings = listings.filter((l) => l.status === 'pending_review' || l.status === 'pending').length;
  const newLeads = sellerLeads.filter((l) => l.status === 'new').length;
  const ratingAvg = sellerData?.rating?.avg ?? 0;
  const ratingCount = sellerData?.rating?.count ?? 0;

  // — Buyer stats —
  const buyerLeads = buyerData?.leads ?? [];
  const activeLeads = buyerLeads.filter((l) => l.status !== 'closed' && l.status !== 'spam').length;
  const contactedLeads = buyerLeads.filter((l) => l.status === 'contacted').length;

  const sellerStats = [
    {
      label: 'Total Listings',
      value: String(listings.length),
      description: `${activeListing} live · ${pendingListings} in review`,
      icon: <ShoppingBagIcon className="h-6 w-6 text-green-600" />,
      colorClass: 'border-green-200',
    },
    {
      label: 'Buyer Leads',
      value: String(sellerLeads.length),
      description: `${newLeads} new enquiries`,
      icon: <ClipboardDocumentListIcon className="h-6 w-6 text-blue-600" />,
      colorClass: 'border-blue-200',
    },
    {
      label: 'Seller Rating',
      value: ratingAvg > 0 ? ratingAvg.toFixed(1) : '—',
      description: ratingCount > 0 ? `From ${ratingCount} review${ratingCount !== 1 ? 's' : ''}` : 'No reviews yet',
      icon: <StarIcon className="h-6 w-6 text-yellow-500" />,
      colorClass: 'border-yellow-200',
    },
  ];

  const buyerStats = [
    {
      label: 'My Enquiries',
      value: String(buyerLeads.length),
      description: `${activeLeads} active`,
      icon: <ClipboardDocumentListIcon className="h-6 w-6 text-blue-600" />,
      colorClass: 'border-blue-200',
    },
    {
      label: 'Sellers Contacted',
      value: String(contactedLeads),
      description: 'Responded to your enquiry',
      icon: <CheckCircleIcon className="h-6 w-6 text-green-600" />,
      colorClass: 'border-green-200',
    },
    {
      label: 'Pending Response',
      value: String(buyerLeads.filter((l) => l.status === 'new').length),
      description: 'Awaiting seller reply',
      icon: <ClockIcon className="h-6 w-6 text-yellow-500" />,
      colorClass: 'border-yellow-200',
    },
  ];

  const sellerActions = [
    { label: 'List Animal', href: '/marketplace/sell', icon: <PlusCircleIcon className="h-5 w-5" /> },
    { label: 'My Listings', href: '/marketplace/my-listings', icon: <ShoppingBagIcon className="h-5 w-5" /> },
    { label: 'Browse Market', href: '/marketplace/livestock', icon: <BuildingStorefrontIcon className="h-5 w-5" /> },
    { label: 'My Chats', href: '/marketplace/my-chats', icon: <ChatBubbleLeftRightIcon className="h-5 w-5" /> },
    { label: 'Govt Schemes', href: '/schemes', icon: <DocumentTextIcon className="h-5 w-5" /> },
  ];

  const buyerActions = [
    { label: 'Browse Livestock', href: '/marketplace/livestock', icon: <BuildingStorefrontIcon className="h-5 w-5" /> },
    { label: 'Saved Animals', href: '/favorites', icon: <HeartIcon className="h-5 w-5" /> },
    { label: 'My Enquiries', href: '/marketplace/my-enquiries', icon: <ClipboardDocumentListIcon className="h-5 w-5" /> },
    { label: 'My Chats', href: '/marketplace/my-chats', icon: <ChatBubbleLeftRightIcon className="h-5 w-5" /> },
    { label: 'Govt Schemes', href: '/schemes', icon: <DocumentTextIcon className="h-5 w-5" /> },
  ];

  const statCards = isSeller ? sellerStats : buyerStats;
  const quickActions = isSeller ? sellerActions : buyerActions;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Greeting */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome back, {user?.name ?? 'Farmer'}!
          </h1>
          <p className="text-gray-500 mt-1 capitalize">
            {user?.role ?? 'user'} account
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {statCards.map((card) => (
            <StatCard key={card.label} {...card} />
          ))}
        </div>

        {/* Seller: listing health alert */}
        {isSeller && pendingListings > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-8 flex items-center gap-3">
            <ExclamationCircleIcon className="h-5 w-5 text-yellow-600 shrink-0" />
            <p className="text-sm text-yellow-800">
              {pendingListings} listing{pendingListings !== 1 ? 's are' : ' is'} under review. We&apos;ll notify you once approved.
            </p>
          </div>
        )}

        {/* Seller: new leads alert */}
        {isSeller && newLeads > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-8 flex items-center gap-3">
            <ArrowTrendingUpIcon className="h-5 w-5 text-blue-600 shrink-0" />
            <p className="text-sm text-blue-800">
              You have <strong>{newLeads} new</strong> buyer enquir{newLeads !== 1 ? 'ies' : 'y'} waiting for your response.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Quick Actions */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
            <div className="flex flex-col gap-2">
              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:border-green-400 hover:bg-green-50 transition-colors text-sm font-medium text-gray-700"
                >
                  <span className="text-green-600">{action.icon}</span>
                  {action.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              {isSeller ? 'Recent Enquiries' : 'My Enquiries'}
            </h2>

            {isSeller ? (
              sellerLeads.length === 0 ? (
                <div className="text-center py-10 text-gray-400">
                  <ClipboardDocumentListIcon className="h-10 w-10 mx-auto mb-2 text-gray-200" />
                  <p className="text-sm">No buyer enquiries yet. List an animal to get started.</p>
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {sellerLeads.slice(0, 8).map((lead) => (
                    <li key={lead._id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {lead.buyerName ?? 'Buyer'} — <span className="text-gray-500">{lead.listingTitle ?? 'your listing'}</span>
                        </p>
                        {lead.buyerMessage && (
                          <p className="text-xs text-gray-500 truncate mt-0.5">"{lead.buyerMessage}"</p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">{timeAgo(lead.createdAt)}</p>
                      </div>
                      <StatusBadge status={lead.status} />
                    </li>
                  ))}
                </ul>
              )
            ) : (
              buyerLeads.length === 0 ? (
                <div className="text-center py-10 text-gray-400">
                  <ClipboardDocumentListIcon className="h-10 w-10 mx-auto mb-2 text-gray-200" />
                  <p className="text-sm">No enquiries yet. <Link href="/marketplace/livestock" className="text-green-600 underline">Browse livestock</Link> to find animals.</p>
                </div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {buyerLeads.slice(0, 8).map((lead) => (
                    <li key={lead._id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {lead.listing?.name ?? 'Listing'}
                        </p>
                        {lead.listing?.price && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            ₹{lead.listing.price.toLocaleString('en-IN')}
                          </p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">{timeAgo(lead.createdAt)}</p>
                      </div>
                      <StatusBadge status={lead.status} />
                    </li>
                  ))}
                </ul>
              )
            )}
          </div>
        </div>

        {/* Seller: listings overview */}
        {isSeller && listings.length > 0 && (
          <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Your Listings</h2>
              <Link href="/marketplace/my-listings" className="text-sm text-green-600 hover:underline">
                View all →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {listings.slice(0, 6).map((lst) => (
                <Link
                  key={lst._id}
                  href={`/marketplace/livestock/${lst._id}`}
                  className="flex items-center gap-3 p-3 border border-gray-100 rounded-lg hover:border-green-300 transition-colors"
                >
                  {lst.images?.[0] ? (
                    <img
                      src={lst.images[0]}
                      alt={lst.name}
                      className="h-12 w-12 rounded-lg object-cover shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-lg bg-gray-100 shrink-0 flex items-center justify-center text-xl">🐄</div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{lst.name}</p>
                    <p className="text-xs text-gray-500">₹{lst.price.toLocaleString('en-IN')}</p>
                    <StatusBadge status={lst.status} />
                  </div>
                  {(lst.leadCount ?? 0) > 0 && (
                    <span className="ml-auto text-xs font-bold text-blue-600 shrink-0">
                      {lst.leadCount} lead{lst.leadCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
