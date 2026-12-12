import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { toggleSaveListing, LivestockListing } from '@/api/livestock';
import { apiRequest } from '@/api/client';

type Nav = StackNavigationProp<RootStackParamList>;

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

async function fetchSavedListings() {
  return apiRequest<{ success: boolean; data: LivestockListing[] }>(
    '/api/marketplace/livestock/saved'
  );
}

function SavedCard({
  item,
  onUnsave,
  onPress,
}: {
  item: LivestockListing;
  onUnsave: (id: string) => void;
  onPress: (id: string) => void;
}) {
  const thumb = item.images?.[0];
  const spec = item.specifications || {};
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(item._id)} activeOpacity={0.75}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder]}>
          <Text style={{ fontSize: 24 }}>🐄</Text>
        </View>
      )}
      <View style={styles.cardBody}>
        <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.price}>{money(item.price)}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {[spec.animalType, spec.breed, item.location].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.unsaveBtn}
        onPress={() => onUnsave(item._id)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={styles.unsaveIcon}>♥</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

export default function SavedListingsScreen() {
  const navigation = useNavigation<Nav>();
  const [listings, setListings] = useState<LivestockListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const result = await fetchSavedListings();
    if (result.ok) {
      setListings(result.data.data ?? []);
    } else {
      setError(result.status === 401 ? 'Please sign in to see your saved listings.' : 'Could not load saved listings.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  const handleUnsave = async (listingId: string) => {
    setListings((prev) => prev.filter((l) => l._id !== listingId));
    const result = await toggleSaveListing(listingId);
    if (result.ok && result.data.saved) {
      // Toggled back to saved — restore by reloading
      load(true);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />}
          renderItem={({ item }) => (
            <SavedCard
              item={item}
              onUnsave={handleUnsave}
              onPress={(id) => navigation.navigate('ListingDetail', { listingId: id })}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🤍</Text>
              <Text style={styles.emptyTitle}>No saved listings</Text>
              <Text style={styles.emptyHint}>Tap ♡ on any listing to save it here.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: 12, paddingBottom: 32 },
  separator: { height: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  thumb: { width: 72, height: 72, borderRadius: 10 },
  thumbPlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  cardBody: { flex: 1 },
  name: { fontSize: 14, fontWeight: '700', color: '#111827' },
  price: { fontSize: 15, fontWeight: '800', color: '#15803d', marginTop: 2 },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  unsaveBtn: { padding: 4 },
  unsaveIcon: { fontSize: 22, color: '#dc2626' },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyEmoji: { fontSize: 52, marginBottom: 14 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151' },
  emptyHint: { fontSize: 13, color: '#9ca3af', marginTop: 6, textAlign: 'center' },
});
