import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { fetchUnreadCount } from '@/api/chat';
import { fetchSellerDashboard } from '@/api/livestock';
import { useAuth } from '@/context/AuthContext';

const LAST_SEEN_KEY = 'chat_last_seen';
const POLL_INTERVAL_MS = 60_000;

export type BadgeCounts = {
  chatUnread: number;   // buyer chat tab
  newLeads: number;     // seller leads tab
};

export function useBadgeCounts(): BadgeCounts {
  const { user } = useAuth();
  const [counts, setCounts] = useState<BadgeCounts>({ chatUnread: 0, newLeads: 0 });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const refresh = useCallback(async () => {
    if (!user) return;

    if (user.role === 'seller') {
      const result = await fetchSellerDashboard();
      if (result.ok && result.data.success) {
        const newLeads = (result.data.data.leads ?? []).filter((l) => l.status === 'new').length;
        setCounts((prev) => ({ ...prev, newLeads }));
      }
    } else {
      // Buyer: count new chat messages since last seen
      const lastSeen = await SecureStore.getItemAsync(LAST_SEEN_KEY).catch(() => null);
      const result = await fetchUnreadCount(lastSeen ?? undefined);
      if (result.ok && result.data.success) {
        setCounts((prev) => ({ ...prev, chatUnread: result.data.newMessages }));
      }
    }
  }, [user]);

  // Mark chat as seen when buyer opens the Chat tab — called externally via markChatSeen
  // Not needed here; we just poll.

  useEffect(() => {
    if (!user) return;

    refresh();
    intervalRef.current = setInterval(refresh, POLL_INTERVAL_MS);

    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appStateRef.current.match(/inactive|background/) && next === 'active') {
        refresh();
      }
      appStateRef.current = next;
    });

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      sub.remove();
    };
  }, [user, refresh]);

  return counts;
}

/** Call this when the buyer opens the Chat tab so the badge resets. */
export async function markChatSeen() {
  await SecureStore.setItemAsync(LAST_SEEN_KEY, new Date().toISOString()).catch(() => {});
}
