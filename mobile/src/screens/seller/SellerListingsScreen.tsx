import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { fetchMyListings, deleteListing, markListingAsSold, LivestockListing } from '@/api/livestock';

type Nav = StackNavigationProp<RootStackParamList>;

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

const STATUS_LABEL: Record<string, { label: string; color: string; bg: string; }> = {
  approved: { label: 'Live', color: '#15803d', bg: '#dcfce7' },
  pending: { label: 'Pending', color: '#92400e', bg: '#fef3c7' },
  pending_review: { label: 'In Review', color: '#92400e', bg: '#fef3c7' },
  rejected: { label: 'Rejected', color: '#991b1b', bg: '#fee2e2' },
  sold: { label: 'Sold', color: '#374151', bg: '#f3f4f6' },
};

function StatusPill({ status }: { status: string }) {
  const s = STATUS_LABEL[status] ?? { label: status, color: '#374151', bg: '#f3f4f6' };
  return (
    <View style={[styles.pill, { backgroundColor: s.bg }]}>
      <Text style={[styles.pillText, { color: s.color }]}>{s.label}</Text>
    </View>
  );
}

function ListingRow({
  item,
  onDelete,
  onPress,
  onEdit,
  onMarkSold,
}: {
  item: LivestockListing;
  onDelete: (id: string, name: string) => void;
  onPress: (id: string) => void;
  onEdit: (id: string) => void;
  onMarkSold: (id: string, name: string) => void;
}) {
  const thumb = item.images?.[0];
  const spec = item.specifications || {};
  return (
    <TouchableOpacity style={styles.row} onPress={() => onPress(item._id)} activeOpacity={0.7}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder]}>
          <Text style={{ fontSize: 24 }}>🐄</Text>
        </View>
      )}
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
          <StatusPill status={item.status || 'pending'} />
        </View>
        <Text style={styles.rowPrice}>{money(item.price)}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {[spec.animalType, spec.breed, item.location].filter(Boolean).join(' · ')}
        </Text>
        {(item.status === 'approved' || item.status === 'sold') && (
          <View style={styles.statsRow}>
            <Text style={styles.statText}>👁 {item.viewsCount ?? 0} views</Text>
            <Text style={styles.statDot}>·</Text>
            <Text style={styles.statText}>💬 {item.leadsCount ?? 0} enquiries</Text>
          </View>
        )}
        {item.status === 'rejected' && (
          <Text style={styles.rejectedNote}>Rejected — please re-submit with updated details.</Text>
        )}
      </View>
      <View style={styles.rowActions}>
        {item.status !== 'sold' && (
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => onEdit(item._id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.editBtnText}>✏️</Text>
          </TouchableOpacity>
        )}
        {item.status === 'approved' && (
          <TouchableOpacity
            style={styles.soldBtn}
            onPress={() => onMarkSold(item._id, item.name)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.soldBtnText}>✅</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => onDelete(item._id, item.name)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.deleteBtnText}>🗑</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

export default function SellerListingsScreen() {
  const navigation = useNavigation<Nav>();
  const [listings, setListings] = useState<LivestockListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const result = await fetchMyListings();
    if (result.ok) {
      setListings(result.data.data ?? []);
    } else {
      setError(result.status === 401 ? 'Please sign in to see your listings.' : 'Could not load listings.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  const handlePress = (listingId: string) => {
    navigation.navigate('ListingDetail', { listingId });
  };

  const handleEdit = (listingId: string) => {
    navigation.navigate('EditListing', { listingId });
  };

  const handleMarkSold = (listingId: string, name: string) => {
    Alert.alert(
      'Mark as Sold',
      `Mark "${name}" as sold? It will be removed from the buyer marketplace.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Sold',
          onPress: async () => {
            const result = await markListingAsSold(listingId);
            if (result.ok && result.data.success) {
              setListings((prev) =>
                prev.map((l) => l._id === listingId ? { ...l, status: 'sold' } : l)
              );
            } else {
              Alert.alert('Error', 'Could not mark as sold. Try again.');
            }
          },
        },
      ]
    );
  };

  const handleDelete = (listingId: string, name: string) => {
    Alert.alert(
      'Delete Listing',
      `Remove "${name}" from your listings? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(listingId);
            const result = await deleteListing(listingId);
            setDeleting(null);
            if (result.ok && result.data.success) {
              setListings((prev) => prev.filter((l) => l._id !== listingId));
            } else {
              const msg = result.ok
                ? (result.data as { error?: string }).error
                : (result as { error?: string }).error;
              Alert.alert('Error', msg || 'Could not delete listing. Try again.');
            }
          },
        },
      ]
    );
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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Listings</Text>
        <Text style={styles.headerSub}>{listings.length} listing{listings.length !== 1 ? 's' : ''}</Text>
      </View>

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
            <View style={deleting === item._id ? styles.rowDeleting : undefined}>
              {deleting === item._id && (
                <View style={styles.deletingOverlay}>
                  <ActivityIndicator size="small" color="#dc2626" />
                </View>
              )}
              <ListingRow item={item} onDelete={handleDelete} onPress={handlePress} onEdit={handleEdit} onMarkSold={handleMarkSold} />
            </View>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🐾</Text>
              <Text style={styles.emptyText}>No listings yet.</Text>
              <Text style={styles.emptyHint}>Use the Create tab to add your first listing.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { backgroundColor: '#15803d', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 14 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 13, color: '#bbf7d0', marginTop: 2 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  list: { padding: 12, paddingBottom: 32 },
  separator: { height: 1, backgroundColor: '#f3f4f6' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  rowDeleting: { opacity: 0.5 },
  deletingOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    zIndex: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  thumb: { width: 72, height: 72, borderRadius: 10 },
  thumbPlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  rowBody: { flex: 1 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowName: { fontSize: 14, fontWeight: '700', color: '#111827', flex: 1, marginRight: 6 },
  rowPrice: { fontSize: 15, fontWeight: '800', color: '#15803d', marginTop: 2 },
  rowMeta: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  statText: { fontSize: 11, color: '#6b7280' },
  statDot: { fontSize: 11, color: '#d1d5db' },
  rejectedNote: { fontSize: 11, color: '#dc2626', marginTop: 4 },
  pill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontSize: 11, fontWeight: '700' },
  rowActions: { flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center' },
  editBtn: { padding: 6 },
  editBtnText: { fontSize: 18 },
  soldBtn: { padding: 6 },
  soldBtnText: { fontSize: 18 },
  deleteBtn: { padding: 6 },
  deleteBtnText: { fontSize: 20 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 16, fontWeight: '700', color: '#374151' },
  emptyHint: { fontSize: 13, color: '#9ca3af', marginTop: 6 },
});
