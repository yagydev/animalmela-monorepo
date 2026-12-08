'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

interface Message {
  _id: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller';
  text: string;
  createdAt: string;
}

interface Props {
  conversationId: string;   // `${listingId}_${myUserId}`
  myUserId: string;
  myName: string;
  sellerName: string;
  listingTitle: string;
  onClose: () => void;
}

export function ChatWindow({ conversationId, myUserId, myName, sellerName, listingTitle, onClose }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTimestampRef = useRef<string | null>(null);

  const fetchMessages = useCallback(async () => {
    const url = lastTimestampRef.current
      ? `/api/chat/${conversationId}?after=${encodeURIComponent(lastTimestampRef.current)}`
      : `/api/chat/${conversationId}`;

    const res = await fetch(url);
    if (!res.ok) return;
    const { messages: incoming } = await res.json();
    if (incoming.length) {
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m._id));
        const fresh = incoming.filter((m: Message) => !ids.has(m._id));
        if (!fresh.length) return prev;
        lastTimestampRef.current = fresh[fresh.length - 1].createdAt;
        return [...prev, ...fresh];
      });
    }
  }, [conversationId]);

  // Initial load
  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Poll every 3 seconds
  useEffect(() => {
    const id = setInterval(fetchMessages, 3000);
    return () => clearInterval(id);
  }, [fetchMessages]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/${conversationId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });
      if (res.status === 401) {
        setError('Please sign in to send messages.');
        return;
      }
      if (!res.ok) {
        const j = await res.json();
        setError(j.error || 'Could not send');
        return;
      }
      const { message } = await res.json();
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m._id));
        if (ids.has(message._id)) return prev;
        lastTimestampRef.current = message.createdAt;
        return [...prev, message];
      });
      setText('');
    } catch {
      setError('Could not send');
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  function formatTime(iso: string) {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex h-[480px] w-80 flex-col rounded-2xl border border-gray-200 bg-white shadow-2xl sm:w-96">
      {/* Header */}
      <div className="flex items-center justify-between rounded-t-2xl bg-green-600 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{sellerName}</p>
          <p className="truncate text-xs text-green-100">{listingTitle}</p>
        </div>
        <button type="button" onClick={onClose}
          className="ml-2 flex-shrink-0 rounded-full p-1 text-white hover:bg-green-700 transition"
          aria-label="Close chat">
          ✕
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {messages.length === 0 && (
          <p className="text-center text-xs text-gray-400 mt-8">
            Start karo — directly seller se baat karo.
          </p>
        )}
        {messages.map((m) => {
          const isMine = m.senderId === myUserId;
          return (
            <div key={m._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                isMine
                  ? 'rounded-br-sm bg-green-600 text-white'
                  : 'rounded-bl-sm bg-gray-100 text-gray-900'
              }`}>
                {!isMine && (
                  <p className="mb-0.5 text-xs font-semibold text-green-700">{m.senderName}</p>
                )}
                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                <p className={`mt-0.5 text-right text-[10px] ${isMine ? 'text-green-100' : 'text-gray-400'}`}>
                  {formatTime(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t px-3 py-2">
        {error && <p className="mb-1 text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Message likhो… (Enter to send)"
            rows={1}
            maxLength={1000}
            className="flex-1 resize-none rounded-xl border px-3 py-2 text-sm focus:border-green-500 focus:outline-none"
          />
          <button type="button" onClick={send} disabled={!text.trim() || sending}
            className="flex-shrink-0 rounded-xl bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-40 transition">
            {sending ? '…' : '↑'}
          </button>
        </div>
      </div>
    </div>
  );
}
