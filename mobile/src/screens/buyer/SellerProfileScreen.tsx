import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { fetchSellerProfile, SellerProfile, LivestockListing } from '@/api/livestock';
import { apiRequest } from '@/api/client';

type DetailRoute = RouteProp<RootStackParamList, 'SellerProfile'>;
type Nav = StackNavigationProp<RootStackParamList>;

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <Text style={{ color: '#f59e0b', fontSize: 15, letterSpacing: 1 }}>
      {'★'.repeat(full)}
      <Text style={{ color: '#d1d5db' }}>{'★'.repeat(5 - full)}</Text>
    </Text>
  );
}

function memberSinceLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `Member since ${d.toLocaleString('en-IN', { month: 'short', year: 'numeric' })}`;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function ListingCard({
  item,
  onPress,
}: {
  item: LivestockListing;
  onPress: (id: string) => void;
}) {
  const thumb = item.images?.[0];
  const spec = item.specifications || {};
  return (
    <TouchableOpacity style={styles.listingCard} onPress={() => onPress(item._id)} activeOpacity={0.75}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.listingThumb} resizeMode="cover" />
      ) : (
        <View style={[styles.listingThumb, styles.thumbPlaceholder]}>
          <Text style={{ fontSize: 20 }}>🐄</Text>
        </View>
      )}
      <View style={styles.listingBody}>
        <Text style={styles.listingName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.listingPrice}>{money(item.price)}</Text>
        <Text style={styles.listingMeta} numberOfLines={1}>
          {[spec.animalType, spec.breed, item.location].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function SellerProfileScreen() {
  const route = useRoute<DetailRoute>();
  const navigation = useNavigation<Nav>();
  const { sellerId, sellerName } = route.params;

  const [data, setData] = useState<SellerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Review form state
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const result = await fetchSellerProfile(sellerId);
    if (result.ok && result.data.success) {
      setData(result.data.data);
    } else {
      setError('Could not load seller profile.');
    }
    setLoading(false);
    setRefreshing(false);
  }, [sellerId]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  const submitReview = async (listingId?: string) => {
    if (reviewRating === 0) {
      Alert.alert('Select a rating', 'Please tap a star to set your rating first.');
      return;
    }
    setReviewSubmitting(true);
    const firstListingId = listingId ?? data?.listings?.[0]?._id;
    if (!firstListingId) {
      Alert.alert('Error', 'No listing found to link this review to.');
      setReviewSubmitting(false);
      return;
    }
    const result = await apiRequest<{ success: boolean; error?: string }>(
      `/api/marketplace/livestock/seller/${sellerId}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({ listingId: firstListingId, rating: reviewRating, comment: reviewComment.trim() || undefined }),
        headers: { 'Content-Type': 'application/json' },
      },
    );
    setReviewSubmitting(false);
    if (result.ok && result.data.success) {
      setReviewDone(true);
    } else {
      Alert.alert('Could not submit', result.ok ? (result.data.error ?? 'Unknown error') : 'Network error. Please try again.');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error || 'Seller not found.'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
          <Text style={styles.retryBtnText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const { seller, listings, reviews } = data;
  const displayName = seller.name || sellerName || 'Seller';

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />}
    >
      {/* Seller header */}
      <View style={styles.sellerHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {displayName.trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
          </Text>
        </View>
        <Text style={styles.sellerName}>{displayName}</Text>
        {seller.rating != null && seller.ratingCount > 0 && (
          <View style={styles.ratingRow}>
            <Stars value={seller.rating} />
            <Text style={styles.ratingCount}> {seller.rating.toFixed(1)} ({seller.ratingCount} review{seller.ratingCount !== 1 ? 's' : ''})</Text>
          </View>
        )}
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{seller.totalListings}</Text>
            <Text style={styles.statLabel}>Listings</Text>
          </View>
          {seller.ratingCount > 0 && (
            <View style={styles.stat}>
              <Text style={styles.statNum}>{seller.ratingCount}</Text>
              <Text style={styles.statLabel}>Reviews</Text>
            </View>
          )}
        </View>
        {seller.memberSince && (
          <Text style={styles.memberSince}>{memberSinceLabel(seller.memberSince)}</Text>
        )}
      </View>

      {/* Listings */}
      {listings.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Listings ({listings.length})</Text>
          {listings.map((item) => (
            <ListingCard
              key={item._id}
              item={item}
              onPress={(id) => navigation.navigate('ListingDetail', { listingId: id })}
            />
          ))}
        </View>
      )}

      {/* Reviews */}
      {reviews.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Reviews</Text>
          {reviews.map((r, i) => (
            <View key={i} style={styles.reviewCard}>
              <View style={styles.reviewTop}>
                <Stars value={r.rating} />
                <Text style={styles.reviewMeta}>{r.buyerName} · {timeAgo(r.createdAt)}</Text>
              </View>
              {r.comment ? <Text style={styles.reviewComment}>"{r.comment}"</Text> : null}
            </View>
          ))}
        </View>
      )}

      {/* Leave a review */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Leave a Review</Text>
        {reviewDone ? (
          <View style={styles.reviewDoneBox}>
            <Text style={styles.reviewDoneText}>✅ Review submitted — thank you!</Text>
          </View>
        ) : (
          <>
            <Text style={styles.reviewHint}>Only buyers who contacted this seller can rate. One review per seller.</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setReviewRating(s)} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}>
                  <Text style={[styles.starBtn, reviewRating >= s && styles.starBtnActive]}>{reviewRating >= s ? '★' : '☆'}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.reviewInput}
              placeholder="Tell other buyers (optional)…"
              placeholderTextColor="#9ca3af"
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
              numberOfLines={3}
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.reviewSubmitBtn, (reviewRating === 0 || reviewSubmitting) && { opacity: 0.5 }]}
              onPress={() => submitReview()}
              disabled={reviewRating === 0 || reviewSubmitting}
            >
              <Text style={styles.reviewSubmitText}>
                {reviewSubmitting ? 'Submitting…' : '⭐ Submit Review'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  sellerHeader: {
    backgroundColor: '#fff',
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 20,
    paddingHorizontal: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#16a34a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 26, fontWeight: '800', color: '#fff' },
  sellerName: { fontSize: 20, fontWeight: '800', color: '#111827', marginBottom: 6 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  ratingCount: { fontSize: 13, color: '#6b7280' },
  statRow: { flexDirection: 'row', gap: 32, marginBottom: 8 },
  stat: { alignItems: 'center' },
  statNum: { fontSize: 20, fontWeight: '800', color: '#15803d' },
  statLabel: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  memberSince: { fontSize: 12, color: '#9ca3af', marginTop: 4 },

  section: { marginTop: 12, paddingHorizontal: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#374151', marginBottom: 8, paddingHorizontal: 4 },

  listingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 10,
    gap: 10,
    marginBottom: 8,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  listingThumb: { width: 60, height: 60, borderRadius: 8 },
  thumbPlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  listingBody: { flex: 1 },
  listingName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  listingPrice: { fontSize: 14, fontWeight: '800', color: '#15803d', marginTop: 2 },
  listingMeta: { fontSize: 11, color: '#6b7280', marginTop: 2 },

  reviewCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  reviewMeta: { fontSize: 11, color: '#9ca3af' },
  reviewComment: { fontSize: 13, color: '#374151', fontStyle: 'italic', lineHeight: 18 },

  reviewHint: { fontSize: 12, color: '#6b7280', marginBottom: 10 },
  starRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  starBtn: { fontSize: 32, color: '#d1d5db' },
  starBtnActive: { color: '#f59e0b' },
  reviewInput: {
    borderWidth: 1, borderColor: '#fcd34d', borderRadius: 10,
    padding: 10, fontSize: 13, color: '#111827',
    backgroundColor: '#fff', textAlignVertical: 'top', minHeight: 72, marginBottom: 10,
  },
  reviewSubmitBtn: { backgroundColor: '#f59e0b', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  reviewSubmitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  reviewDoneBox: { backgroundColor: '#f0fdf4', borderRadius: 10, padding: 14, alignItems: 'center' },
  reviewDoneText: { color: '#16a34a', fontWeight: '600', fontSize: 14 },
});
