import { apiRequest } from './client';

export type ChatMessage = {
  _id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: 'buyer' | 'seller';
  text: string;
  createdAt: string;
};

export type Conversation = {
  conversationId: string;
  listingId: string;
  listingTitle: string;
  listingCategory: string;
  sellerName: string;
  latestMessage: { text: string; senderName: string; createdAt: string } | null;
  isSeller: boolean;
};

export async function fetchConversations() {
  return apiRequest<{ conversations: Conversation[] }>('/api/chat/conversations');
}

export async function fetchMessages(conversationId: string, after?: string) {
  const qs = after ? `?after=${encodeURIComponent(after)}` : '';
  return apiRequest<{ messages: ChatMessage[] }>(`/api/chat/${conversationId}${qs}`);
}

export async function sendMessage(conversationId: string, text: string) {
  return apiRequest<{ message: ChatMessage }>(`/api/chat/${conversationId}`, {
    method: 'POST',
    body: { text },
  });
}

export async function fetchUnreadCount(lastSeenIso?: string) {
  return apiRequest<{ success: boolean; conversations: number; newMessages: number }>(
    '/api/chat/unread',
    lastSeenIso ? { headers: { 'x-last-seen': lastSeenIso } } : undefined
  );
}
