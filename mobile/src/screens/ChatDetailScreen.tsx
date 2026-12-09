import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useRoute, RouteProp, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { fetchMessages, sendMessage, ChatMessage } from '@/api/chat';
import { useAuth } from '@/context/AuthContext';

type Route = RouteProp<RootStackParamList, 'ChatDetail'>;
type Nav = StackNavigationProp<RootStackParamList, 'ChatDetail'>;

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const POLL_INTERVAL_MS = 10_000;

const ChatDetailScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const { conversationId } = route.params;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const flatRef = useRef<FlatList>(null);
  const lastTimestampRef = useRef<string | undefined>(undefined);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const r = await fetchMessages(conversationId);
    if (r.ok) {
      setMessages(r.data.messages);
      if (r.data.messages.length > 0) {
        lastTimestampRef.current = r.data.messages[r.data.messages.length - 1].createdAt;
      }
      setError('');
    } else {
      setError(r.error || 'Could not load messages');
    }
    setLoading(false);
  }, [conversationId]);

  const pollNew = useCallback(async () => {
    if (!lastTimestampRef.current) return;
    const r = await fetchMessages(conversationId, lastTimestampRef.current);
    if (r.ok && r.data.messages.length > 0) {
      setMessages(prev => [...prev, ...r.data.messages]);
      lastTimestampRef.current = r.data.messages[r.data.messages.length - 1].createdAt;
    }
  }, [conversationId]);

  useEffect(() => {
    loadAll();
    pollRef.current = setInterval(pollNew, POLL_INTERVAL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [loadAll, pollNew]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setText('');
    setSending(true);
    const r = await sendMessage(conversationId, trimmed);
    if (r.ok) {
      setMessages(prev => [...prev, r.data.message]);
      lastTimestampRef.current = r.data.message.createdAt;
    } else {
      setText(trimmed); // restore on failure
      setError(r.error || 'Failed to send message');
    }
    setSending(false);
  };

  // Group messages by date for date dividers
  const grouped: Array<ChatMessage | { type: 'divider'; label: string; key: string }> = [];
  let lastDate = '';
  for (const msg of messages) {
    const d = formatDate(msg.createdAt);
    if (d !== lastDate) {
      grouped.push({ type: 'divider', label: d, key: `div_${msg._id}` });
      lastDate = d;
    }
    grouped.push(msg);
  }

  const renderItem = ({ item }: { item: typeof grouped[number] }) => {
    if ('type' in item) {
      return (
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>{item.label}</Text>
          <View style={styles.dividerLine} />
        </View>
      );
    }
    const mine = item.senderId === user?.id;
    return (
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {!mine && <Text style={styles.senderName}>{item.senderName}</Text>}
        <Text style={mine ? styles.bubbleTextMine : styles.bubbleTextTheirs}>{item.text}</Text>
        <Text style={[styles.bubbleTime, mine ? styles.bubbleTimeMine : styles.bubbleTimeTheirs]}>
          {formatTime(item.createdAt)}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Icon name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {conversationId.split('_')[0].slice(-6)}…
          </Text>
          <Text style={styles.headerSub}>Livestock enquiry</Text>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color="#16a34a" />
      ) : (
        <FlatList
          ref={flatRef}
          data={grouped}
          keyExtractor={item => ('_id' in item ? item._id : item.key)}
          renderItem={renderItem}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: false })}
        />
      )}

      {/* Input bar */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Type a message…"
            placeholderTextColor="#9ca3af"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Icon name="send" size={20} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6', gap: 10 },
  back: { padding: 4 },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6b7280' },
  errorBar: { backgroundColor: '#fee2e2', paddingHorizontal: 16, paddingVertical: 8 },
  errorText: { color: '#dc2626', fontSize: 13 },
  messageList: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 8, gap: 4 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 12, gap: 8 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e5e7eb' },
  dividerText: { fontSize: 12, color: '#9ca3af' },
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, marginVertical: 2 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#16a34a', borderBottomRightRadius: 4 },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderBottomLeftRadius: 4 },
  senderName: { fontSize: 11, color: '#6b7280', marginBottom: 2 },
  bubbleTextMine: { fontSize: 15, color: '#fff', lineHeight: 20 },
  bubbleTextTheirs: { fontSize: 15, color: '#111827', lineHeight: 20 },
  bubbleTime: { fontSize: 11, marginTop: 4 },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  bubbleTimeTheirs: { color: '#9ca3af', textAlign: 'left' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, paddingBottom: Platform.OS === 'ios' ? 24 : 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e5e7eb', gap: 8 },
  input: { flex: 1, minHeight: 40, maxHeight: 120, backgroundColor: '#f3f4f6', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#111827' },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#16a34a', justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { backgroundColor: '#d1d5db' },
});

export default ChatDetailScreen;
