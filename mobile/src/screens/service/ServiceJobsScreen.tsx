import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
  StyleSheet,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { fetchListings, LivestockListing } from '@/api/livestock';

type ServiceFilter = 'all' | 'transport' | 'veterinary' | 'insurance';

const FILTERS: { key: ServiceFilter; label: string; icon: string }[] = [
  { key: 'all', label: 'All Jobs', icon: '💼' },
  { key: 'transport', label: 'Transport', icon: '🚛' },
  { key: 'veterinary', label: 'Veterinary', icon: '🩺' },
  { key: 'insurance', label: 'Insurance', icon: '🛡️' },
];

function lakh(n: number) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n}`;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  return `${Math.floor(days / 7)}w ago`;
}

const ServiceJobsScreen: React.FC = () => {
  const [listings, setListings] = useState<LivestockListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetchListings({ sortBy: 'newest' });
      if (res.ok && res.data) {
        setListings(res.data.listings ?? []);
      } else {
        setError('Could not load job listings.');
      }
    } catch {
      setError('Network error. Pull to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleContact = (listing: LivestockListing) => {
    const phone = listing.sellerPhone || listing.sellerId?.phone;
    if (!phone) {
      Alert.alert('No Contact', 'Seller contact not available.');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  const filtered = listings.filter((l) => {
    if (search && !l.name.toLowerCase().includes(search.toLowerCase()) &&
      !l.location?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>💼 Job Opportunities</Text>
        <Text style={styles.subtitle}>Livestock needing transport, vet & insurance</Text>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Search by animal or location…"
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Filter chips */}
      <View style={styles.chipRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.chip, filter === f.key && styles.chipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>
              {f.icon} {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#6366f1" />
        }
        contentContainerStyle={filtered.length === 0 ? styles.emptyContainer : styles.list}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyTitle}>No jobs found</Text>
            <Text style={styles.emptyBody}>Pull down to refresh or try a different search.</Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.cardMeta}>
                <Text style={styles.animalType}>
                  🐄 {item.specifications?.animalType ?? item.category}
                </Text>
                <Text style={styles.postedAt}>{timeAgo(item.createdAt)}</Text>
              </View>
              <Text style={styles.cardTitle} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                📍 {item.location} · {lakh(item.price)}
              </Text>
              {item.specifications?.breed ? (
                <Text style={styles.cardSub}>Breed: {item.specifications.breed}</Text>
              ) : null}
            </View>

            {/* Service tags — what this listing might need */}
            <View style={styles.tagRow}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>🚛 Transport</Text>
              </View>
              <View style={styles.tag}>
                <Text style={styles.tagText}>🩺 Vet Check</Text>
              </View>
              {item.price >= 50000 && (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>🛡️ Insurance</Text>
                </View>
              )}
            </View>

            <View style={styles.sellerRow}>
              <Text style={styles.sellerName}>
                👤 {item.sellerId?.name ?? item.sellerName ?? 'Seller'}
              </Text>
              <TouchableOpacity
                style={styles.contactBtn}
                onPress={() => handleContact(item)}
              >
                <Text style={styles.contactBtnText}>📞 Contact</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#6366f1',
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 13, color: '#c7d2fe', marginTop: 2 },
  searchRow: { paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  search: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#111827',
  },
  chipRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  chipActive: { backgroundColor: '#e0e7ff' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  chipTextActive: { color: '#4f46e5' },
  errorBanner: { margin: 12, padding: 10, backgroundColor: '#fee2e2', borderRadius: 8 },
  errorText: { fontSize: 13, color: '#b91c1c' },
  list: { padding: 12, gap: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginTop: 8 },
  emptyBody: { fontSize: 13, color: '#9ca3af', marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardTop: { gap: 2 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  animalType: { fontSize: 11, fontWeight: '700', color: '#6366f1', textTransform: 'uppercase' },
  postedAt: { fontSize: 11, color: '#9ca3af' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 },
  cardSub: { fontSize: 13, color: '#6b7280' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { backgroundColor: '#ede9fe', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  tagText: { fontSize: 11, fontWeight: '600', color: '#6d28d9' },
  sellerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  sellerName: { fontSize: 13, color: '#374151', flex: 1 },
  contactBtn: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  contactBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
});

export default ServiceJobsScreen;
