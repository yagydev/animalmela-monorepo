import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { fetchConversations, Conversation } from '@/api/chat';

type Nav = StackNavigationProp<RootStackParamList, 'Main'>;

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const ChatScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const r = await fetchConversations();
    if (r.ok) {
      setConversations(r.data.conversations);
      setError('');
    } else {
      setError(r.error || 'Could not load conversations');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(true); };

  const filtered = conversations.filter(c =>
    c.listingTitle.toLowerCase().includes(search.toLowerCase()) ||
    c.sellerName.toLowerCase().includes(search.toLowerCase())
  );

  const renderItem = ({ item: c }: { item: Conversation }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={() => navigation.navigate('ChatDetail', { conversationId: c.conversationId })}
    >
      <View style={styles.avatar}>
        <Icon name={c.isSeller ? 'store' : 'person'} size={24} color="#fff" />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.name} numberOfLines={1}>
            {c.isSeller ? c.listingTitle : c.sellerName}
          </Text>
          {c.latestMessage && (
            <Text style={styles.time}>{timeAgo(c.latestMessage.createdAt)}</Text>
          )}
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {c.isSeller ? `Buyer enquiry` : c.listingTitle}
        </Text>
        {c.latestMessage && (
          <Text style={styles.preview} numberOfLines={1}>
            {c.latestMessage.senderName}: {c.latestMessage.text}
          </Text>
        )}
      </View>
      <Icon name="chevron-right" size={20} color="#9ca3af" />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Icon name="search" size={18} color="#9ca3af" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search conversations…"
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color="#16a34a" />
      ) : error ? (
        <View style={styles.empty}>
          <Icon name="error-outline" size={40} color="#ef4444" />
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="chat-bubble-outline" size={48} color="#d1d5db" />
          <Text style={styles.emptyText}>
            {search ? 'No conversations match your search.' : 'No messages yet.\nEnquire about a listing to start chatting.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={c => c.conversationId}
          renderItem={renderItem}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 56, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#111827' },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', gap: 8 },
  searchInput: { flex: 1, fontSize: 15, color: '#111827' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#16a34a', justifyContent: 'center', alignItems: 'center' },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '600', color: '#111827', flex: 1, marginRight: 8 },
  time: { fontSize: 12, color: '#9ca3af' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 1 },
  preview: { fontSize: 13, color: '#9ca3af', marginTop: 2 },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 74 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 12 },
  emptyText: { fontSize: 15, color: '#9ca3af', textAlign: 'center', lineHeight: 22 },
});

export default ChatScreen;
