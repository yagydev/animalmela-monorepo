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
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { fetchMyLeads, submitSellerReview, BuyerLead } from '@/api/livestock';

type FilterKey = 'all' | 'new' | 'contacted' | 'closed';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'Pending' },
  { key: 'contacted', label: 'In Progress' },
  { key: 'closed', label: 'Completed' },
];

const STATUS_LABEL: Record<string, string> = {
  new: 'Awaiting seller',
  contacted: 'Seller contacted you',
  closed: 'Completed',
  spam: 'Closed',
};

const STATUS_COLOR: Record<string, { bg: string; text: string }> = {
  new: { bg: '#fef9c3', text: '#854d0e' },
  contacted: { bg: '#dbeafe', text: '#1e40af' },
  closed: { bg: '#dcfce7', text: '#166534' },
  spam: { bg: '#f3f4f6', text: '#6b7280' },
};

const BUY_WITHIN_LABEL: Record<string, string> = {
  '15d': 'Within 15 days',
  '30d': 'Within 30 days',
  later: 'Not urgent',
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function StarRow({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((n) => (
        <TouchableOpacity key={n} onPress={() => onChange(n)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[styles.star, n <= value && styles.starFilled]}>★</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

const OrdersScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [leads, setLeads] = useState<BuyerLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [error, setError] = useState<string | null>(null);

  // Review modal state
  const [reviewLead, setReviewLead] = useState<BuyerLead | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await fetchMyLeads();
      if (res.ok && res.data?.data) {
        setLeads(res.data.data.filter((l) => l.status !== 'spam'));
      } else if (!res.ok && (res as { status?: number }).status === 401) {
        setError('Sign in to see your enquiries.');
      } else {
        setError('Could not load enquiries.');
      }
    } catch {
      setError('Network error. Pull to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleCall = (phone?: string) => {
    if (!phone) {
      Alert.alert('No Number', 'Seller phone number not available.');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  const openReview = (lead: BuyerLead) => {
    setReviewLead(lead);
    setRating(0);
    setComment('');
  };

  const closeReview = () => {
    setReviewLead(null);
    setRating(0);
    setComment('');
  };

  const handleSubmitReview = async () => {
    if (!reviewLead) return;
    if (rating === 0) {
      Alert.alert('Select Rating', 'Please tap a star to rate the seller.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitSellerReview(reviewLead._id, rating, comment.trim());
      if (res.ok && res.data?.success) {
        // Update the lead in state so the button becomes "rated"
        setLeads((prev) =>
          prev.map((l) =>
            l._id === reviewLead._id ? { ...l, myRatingForSeller: rating, myRating: rating, canRate: false } : l
          )
        );
        closeReview();
        Alert.alert('Thank you!', 'Your review has been submitted.');
      } else {
        const msg = res.ok ? (res.data as { error?: string })?.error : (res as { error?: string }).error;
        Alert.alert('Error', msg || 'Could not submit review. Try again.');
      }
    } catch {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = leads.filter((l) => {
    if (filter === 'all') return true;
    if (filter === 'new') return l.status === 'new';
    if (filter === 'contacted') return l.status === 'contacted';
    if (filter === 'closed') return l.status === 'closed';
    return true;
  });

  const counts = {
    all: leads.length,
    new: leads.filter((l) => l.status === 'new').length,
    contacted: leads.filter((l) => l.status === 'contacted').length,
    closed: leads.filter((l) => l.status === 'closed').length,
  };

  const hasRated = (lead: BuyerLead) =>
    lead.myRatingForSeller != null || lead.myRating != null;

  const canReview = (lead: BuyerLead) =>
    !hasRated(lead) && (lead.canRate || lead.status === 'closed');

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0ea5e9" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>📋 My Enquiries</Text>
        <Text style={styles.subtitle}>{leads.length} interest{leads.length !== 1 ? 's' : ''} submitted</Text>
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
              {f.label}
              {counts[f.key] > 0 ? ` (${counts[f.key]})` : ''}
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
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#0ea5e9" />
        }
        contentContainerStyle={filtered.length === 0 ? styles.emptyContainer : styles.list}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>{error ? '⚠️' : '🐄'}</Text>
            <Text style={styles.emptyTitle}>
              {error ? 'Could not load' : filter === 'all' ? 'No enquiries yet' : 'Nothing here'}
            </Text>
            <Text style={styles.emptyBody}>
              {error
                ? error
                : filter === 'all'
                ? 'Browse livestock and tap "Express Interest" to contact sellers.'
                : 'Try the "All" tab.'}
            </Text>
            {!error && filter === 'all' && (
              <TouchableOpacity
                style={styles.browseBtn}
                onPress={() => navigation.navigate('Home')}
              >
                <Text style={styles.browseBtnText}>Browse Livestock</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        renderItem={({ item }) => {
          const colors = STATUS_COLOR[item.status] ?? STATUS_COLOR.spam;
          const ratedVal = item.myRatingForSeller ?? item.myRating;
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.cardMeta}>
                  <Text style={styles.postedAt}>Enquiry · {timeAgo(item.createdAt)}</Text>
                  <View style={[styles.statusPill, { backgroundColor: colors.bg }]}>
                    <Text style={[styles.statusText, { color: colors.text }]}>
                      {STATUS_LABEL[item.status] ?? item.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.listingTitle} numberOfLines={2}>{item.listingTitle}</Text>

                {item.buyerMessage ? (
                  <Text style={styles.message} numberOfLines={2}>
                    "{item.buyerMessage}"
                  </Text>
                ) : null}

                {item.buyWithin ? (
                  <Text style={styles.detail}>
                    🕐 {BUY_WITHIN_LABEL[item.buyWithin] ?? item.buyWithin}
                  </Text>
                ) : null}
              </View>

              <View style={styles.actions}>
                {item.status === 'new' && (
                  <Text style={styles.waitingText}>Waiting for seller to contact you</Text>
                )}
                {item.status === 'contacted' && item.sellerPhone && (
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => handleCall(item.sellerPhone)}
                  >
                    <Text style={styles.callBtnText}>📞 Call Seller</Text>
                  </TouchableOpacity>
                )}
                {canReview(item) && (
                  <TouchableOpacity
                    style={styles.reviewBtn}
                    onPress={() => openReview(item)}
                  >
                    <Text style={styles.reviewBtnText}>⭐ Leave Review</Text>
                  </TouchableOpacity>
                )}
                {hasRated(item) && ratedVal != null && (
                  <Text style={styles.ratedText}>
                    You rated this seller {ratedVal}/5 ⭐
                  </Text>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Review modal */}
      <Modal
        visible={!!reviewLead}
        transparent
        animationType="slide"
        onRequestClose={closeReview}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Rate the Seller</Text>
            {reviewLead && (
              <Text style={styles.modalSub} numberOfLines={1}>{reviewLead.listingTitle}</Text>
            )}

            <StarRow value={rating} onChange={setRating} />
            {rating > 0 && (
              <Text style={styles.ratingLabel}>{RATING_LABELS[rating]}</Text>
            )}

            <TextInput
              style={styles.commentInput}
              placeholder="Share your experience (optional)"
              placeholderTextColor="#9ca3af"
              value={comment}
              onChangeText={setComment}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              maxLength={500}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={closeReview}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitReviewBtn, (submitting || rating === 0) && { opacity: 0.5 }]}
                onPress={handleSubmitReview}
                disabled={submitting || rating === 0}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.submitReviewBtnText}>Submit Review</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#0ea5e9',
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 13, color: '#bae6fd', marginTop: 2 },
  chipRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  chipActive: { backgroundColor: '#e0f2fe' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  chipTextActive: { color: '#0369a1' },
  errorBanner: { margin: 12, padding: 10, backgroundColor: '#fee2e2', borderRadius: 8 },
  errorText: { fontSize: 13, color: '#b91c1c' },
  list: { padding: 12, gap: 12 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 44 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#374151', marginTop: 10 },
  emptyBody: { fontSize: 13, color: '#9ca3af', marginTop: 4, textAlign: 'center', lineHeight: 20 },
  browseBtn: {
    marginTop: 16,
    backgroundColor: '#0ea5e9',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  browseBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardTop: { gap: 4 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  postedAt: { fontSize: 11, color: '#9ca3af' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: '700' },
  listingTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginTop: 2 },
  message: { fontSize: 13, color: '#6b7280', fontStyle: 'italic', marginTop: 2 },
  detail: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
    flexWrap: 'wrap',
    gap: 8,
  },
  waitingText: { fontSize: 12, color: '#9ca3af', flex: 1 },
  callBtn: {
    backgroundColor: '#0ea5e9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  callBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  reviewBtn: {
    backgroundColor: '#fef9c3',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fde047',
  },
  reviewBtnText: { fontSize: 13, fontWeight: '700', color: '#854d0e' },
  ratedText: { fontSize: 12, color: '#6b7280' },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 36,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#111827', textAlign: 'center' },
  modalSub: { fontSize: 13, color: '#6b7280', textAlign: 'center', marginTop: 4, marginBottom: 20 },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 6 },
  star: { fontSize: 40, color: '#d1d5db' },
  starFilled: { color: '#f59e0b' },
  ratingLabel: { textAlign: 'center', fontSize: 14, fontWeight: '600', color: '#d97706', marginBottom: 16 },
  commentInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#111827',
    height: 90,
    marginBottom: 20,
    backgroundColor: '#fafafa',
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 15, fontWeight: '700', color: '#6b7280' },
  submitReviewBtn: {
    flex: 2,
    backgroundColor: '#0ea5e9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitReviewBtnText: { fontSize: 15, fontWeight: '800', color: '#fff' },
});

export default OrdersScreen;
