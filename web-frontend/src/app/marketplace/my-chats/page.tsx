'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Conversation {
  conversationId: string;
  listingId: string;
  listingTitle: string;
  listingCategory: string;
  sellerName: string;
  latestMessage: { text: string; senderName: string; createdAt: string } | null;
  isSeller: boolean;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function MyChatsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/chat/conversations')
      .then(async (res) => {
        if (res.status === 401) { setError('Sign in to see your chats.'); return; }
        const { conversations: data } = await res.json();
        setConversations(data || []);
      })
      .catch(() => setError('Could not load chats.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 pb-16">
      <div className="mx-auto max-w-2xl px-4 pt-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">💬 My Chats</h1>
          <Link href="/marketplace" className="text-sm text-green-700 hover:underline">
            ← Marketplace
          </Link>
        </div>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-gray-200" />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 text-center">
            <p className="text-amber-800">{error}</p>
            {error.includes('Sign in') && (
              <Link href="/login" className="mt-3 inline-block rounded-xl bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700">
                Sign In
              </Link>
            )}
          </div>
        )}

        {!loading && !error && conversations.length === 0 && (
          <div className="rounded-2xl bg-white border border-dashed border-gray-200 p-10 text-center">
            <p className="text-4xl mb-3">💬</p>
            <p className="font-semibold text-gray-900">No conversations yet</p>
            <p className="mt-1 text-sm text-gray-500">Kisi listing pe "Chat with Seller" dabao to conversation shuru hogi.</p>
            <Link href="/marketplace/livestock" className="mt-4 inline-block rounded-xl bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700">
              Browse Livestock
            </Link>
          </div>
        )}

        <div className="space-y-3">
          {conversations.map((c) => (
            <Link
              key={c.conversationId}
              href={`/marketplace/${c.listingCategory}/${c.listingId}?chat=open`}
              className="flex items-start gap-3 rounded-2xl bg-white border border-gray-100 px-4 py-4 shadow-sm hover:border-green-200 hover:shadow-md transition"
            >
              <div className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700 font-bold text-lg">
                {c.isSeller ? '🐄' : '👤'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {c.isSeller ? 'Buyer' : c.sellerName}
                  </p>
                  {c.latestMessage && (
                    <span className="flex-shrink-0 text-xs text-gray-400">
                      {timeAgo(c.latestMessage.createdAt)}
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-gray-500">{c.listingTitle}</p>
                {c.latestMessage && (
                  <p className="mt-1 truncate text-sm text-gray-700">
                    <span className="text-gray-400">{c.latestMessage.senderName}: </span>
                    {c.latestMessage.text}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
