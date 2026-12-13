import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { fetchListingById, submitLead, fetchSaveStatus, toggleSaveListing, LivestockListing } from '@/api/livestock';
import { apiRequest } from '@/api/client';

type DetailRoute = RouteProp<RootStackParamList, 'ListingDetail'>;

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function Stars({ value }: { value: number }) {
  const full = Math.round(value);
  return (
    <Text style={{ color: '#f59e0b', fontSize: 14, letterSpacing: 1 }}>
      {'★'.repeat(full)}
      <Text style={{ color: '#d1d5db' }}>{'★'.repeat(5 - full)}</Text>
    </Text>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.specRow}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

export default function ListingDetailScreen() {
  const route = useRoute<DetailRoute>();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { listingId } = route.params;

  const [listing, setListing] = useState<LivestockListing | null>(null);
  const [related, setRelated] = useState<LivestockListing[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const galleryRef = useRef<FlatList>(null);
  const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageIdx, setImageIdx] = useState(0);

  // Enquiry form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [saved, setSaved] = useState(false);

  // Report listing
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const [reportDone, setReportDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [listingResult, saveResult] = await Promise.all([
      fetchListingById(listingId),
      fetchSaveStatus(listingId),
    ]);
    if (listingResult.ok) {
      setListing(listingResult.data.data?.listing ?? null);
      setRelated(listingResult.data.data?.relatedListings ?? []);
    } else {
      setError('Could not load listing.');
    }
    if (saveResult.ok) setSaved(saveResult.data.saved);
    setLoading(false);
  }, [listingId]);

  const handleToggleSave = async () => {
    if (saving) return;
    setSaving(true);
    const prev = saved;
    setSaved(!prev);
    const result = await toggleSaveListing(listingId);
    if (result.ok) {
      setSaved(result.data.saved);
    } else {
      setSaved(prev);
      Alert.alert('Error', 'Could not save listing. Please sign in and try again.');
    }
    setSaving(false);
  };

  async function submitReport() {
    if (!reportReason) { Alert.alert('Choose a reason', 'Please select a reason for the report.'); return; }
    if (!listing) return;
    setReporting(true);
    try {
      const result = await apiRequest<{ success: boolean; error?: string }>(
        `/api/marketplace/livestock/${listing._id}/report`,
        { method: 'POST', body: { reason: reportReason, details: reportDetails.trim() || undefined } }
      );
      if (result.ok && result.data.success) {
        setReportDone(true);
      } else {
        const msg = result.ok ? result.data.error : result.error;
        Alert.alert('Error', msg || 'Could not submit report. Try again.');
      }
    } catch {
      Alert.alert('Error', 'Could not submit report. Try again.');
    } finally {
      setReporting(false);
    }
  }

  const handleShare = useCallback(async () => {
    if (!listing) return;
    const url = `https://kisaanmela.com/marketplace/livestock/${listingId}`;
    const message = `${listing.name} — ₹${listing.price.toLocaleString('en-IN')}\n📍 ${listing.location}\n\nKisaanMela pe dekho: ${url}`;
    try {
      await Share.share({ message, url });
    } catch {
      // user cancelled or share sheet unavailable — no-op
    }
  }, [listing, listingId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!listing) return;
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleShare} style={{ marginRight: 12 }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ fontSize: 20 }}>⬆️</Text>
        </TouchableOpacity>
      ),
    });
  }, [listing, navigation, handleShare]);

  const submitEnquiry = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Missing info', 'Please enter your name and phone number.');
      return;
    }
    setSending(true);
    const result = await submitLead({
      listingId,
      buyerName: name.trim(),
      buyerPhone: phone.trim(),
      buyerMessage: msg.trim() || undefined,
      source: 'mobile',
    });
    setSending(false);
    if (result.ok && result.data.success) {
      setSent(true);
      Alert.alert('Sent!', result.data.message || 'Seller will contact you soon.');
    } else {
      Alert.alert('Error', (result.ok ? result.data.error : result.error) || 'Could not send enquiry.');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#16a34a" />
      </View>
    );
  }

  if (error || !listing) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error || 'Listing not found.'}</Text>
        <TouchableOpacity style={styles.btn} onPress={load}>
          <Text style={styles.btnText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const spec = listing.specifications || {};
  const images = listing.images?.length ? listing.images : [];
  const seller = listing.sellerId;

  return (
    <View style={styles.container}>
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Image */}
      {images.length > 0 ? (
        <View>
          <TouchableOpacity activeOpacity={0.95} onPress={() => { setGalleryOpen(true); setTimeout(() => galleryRef.current?.scrollToIndex({ index: imageIdx, animated: false }), 50); }}>
            <Image source={{ uri: images[imageIdx] }} style={styles.hero} resizeMode="cover" />
            {images.length > 1 && (
              <View style={styles.photoCount}><Text style={styles.photoCountText}>📷 {imageIdx + 1}/{images.length}</Text></View>
            )}
          </TouchableOpacity>
          {images.length > 1 && (
            <View style={styles.dots}>
              {images.map((_, i) => (
                <TouchableOpacity key={i} onPress={() => setImageIdx(i)}>
                  <View style={[styles.dot, i === imageIdx && styles.dotActive]} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.hero, styles.heroPlaceholder]}>
          <Text style={{ fontSize: 56 }}>🐄</Text>
        </View>
      )}

      <View style={styles.body}>
        {/* Title + Price */}
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{listing.name}</Text>
            {spec.verifiedListing && (
              <View style={styles.verifiedPill}>
                <Text style={styles.verifiedText}>✓ Verified by KisaanMela</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            onPress={handleToggleSave}
            style={styles.saveBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            disabled={saving}
          >
            <Text style={[styles.saveIcon, saved && styles.saveIconActive]}>
              {saved ? '♥' : '♡'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.price}>{money(listing.price)}</Text>
        </View>
        <Text style={styles.location}>📍 {listing.location}</Text>

        {/* Specs */}
        {(spec.animalType || spec.breed || spec.milkYieldPerDay != null || spec.age != null || spec.weight != null) && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Details</Text>
            {spec.animalType && <SpecRow label="Type" value={spec.animalType} />}
            {spec.breed && <SpecRow label="Breed" value={spec.breed} />}
            {spec.milkYieldPerDay != null && <SpecRow label="Milk yield" value={`${spec.milkYieldPerDay} L/day`} />}
            {spec.age != null && <SpecRow label="Age" value={`${spec.age} ${spec.ageUnit || 'months'}`} />}
            {spec.weight != null && <SpecRow label="Weight" value={`${spec.weight} kg`} />}
          </View>
        )}

        {/* Description */}
        {listing.description && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>About this animal</Text>
            <Text style={styles.description}>{listing.description}</Text>
          </View>
        )}

        {/* Seller */}
        {seller && (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('SellerProfile', { sellerId: seller._id, sellerName: seller.name })}
          >
            <View style={styles.sellerCardTop}>
              <Text style={styles.sectionTitle}>Seller</Text>
              <Text style={styles.sellerViewMore}>View all listings →</Text>
            </View>
            <Text style={styles.sellerName}>{seller.name}</Text>
            {seller.rating != null && seller.ratingCount != null && seller.ratingCount > 0 && (
              <View style={styles.ratingRow}>
                <Stars value={seller.rating} />
                <Text style={styles.ratingCount}> ({seller.ratingCount})</Text>
              </View>
            )}
            {seller.location && <Text style={styles.sellerLoc}>📍 {seller.location}</Text>}
          </TouchableOpacity>
        )}

        {/* Enquiry form */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Interested? Contact Seller</Text>
          {sent ? (
            <View style={styles.sentBox}>
              <Text style={styles.sentEmoji}>✅</Text>
              <Text style={styles.sentText}>Enquiry sent! Seller will call you.</Text>
            </View>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Your name"
                value={name}
                onChangeText={setName}
                placeholderTextColor="#9ca3af"
              />
              <TextInput
                style={styles.input}
                placeholder="Mobile number (10 digits)"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={10}
                placeholderTextColor="#9ca3af"
              />
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Message (optional)"
                value={msg}
                onChangeText={setMsg}
                multiline
                numberOfLines={3}
                placeholderTextColor="#9ca3af"
              />
              <TouchableOpacity
                style={[styles.btn, { opacity: sending ? 0.6 : 1 }]}
                onPress={submitEnquiry}
                disabled={sending}
              >
                <Text style={styles.btnText}>
                  {sending ? 'Sending…' : '📞 Contact Seller'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.disclaimer}>
                ⚠️ Never send advance payment without seeing the animal in person.
              </Text>
            </>
          )}
        </View>

        {/* Share row */}
        {/* Similar nearby */}
        {related.length > 0 && (
          <View style={styles.relatedSection}>
            <Text style={styles.relatedTitle}>Similar nearby</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedScroll}>
              {related.map((r) => {
                const thumb = r.images?.[0];
                const price = `₹${Number(r.price).toLocaleString('en-IN')}`;
                const loc = r.location || '';
                return (
                  <TouchableOpacity
                    key={r._id}
                    style={styles.relatedCard}
                    onPress={() => navigation.push('ListingDetail', { listingId: r._id })}
                    activeOpacity={0.85}
                  >
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.relatedImg} resizeMode="cover" />
                    ) : (
                      <View style={[styles.relatedImg, styles.relatedImgPlaceholder]}>
                        <Text style={{ fontSize: 28 }}>🐄</Text>
                      </View>
                    )}
                    <View style={styles.relatedBody}>
                      <Text style={styles.relatedName} numberOfLines={1}>{r.name}</Text>
                      <Text style={styles.relatedPrice}>{price}</Text>
                      {loc ? <Text style={styles.relatedLoc} numberOfLines={1}>{loc}</Text> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <TouchableOpacity style={styles.shareRow} onPress={handleShare}>
          <Text style={styles.shareText}>⬆️  Share this listing</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.reportRow} onPress={() => { setReportDone(false); setReportReason(''); setReportDetails(''); setReportOpen(true); }}>
          <Text style={styles.reportText}>🚩 Report this listing</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
    {/* Full-screen photo gallery */}
    <Modal visible={galleryOpen} animationType="fade" transparent={false} onRequestClose={() => setGalleryOpen(false)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <StatusBar backgroundColor="#000" barStyle="light-content" />
        <FlatList
          ref={galleryRef}
          data={images}
          keyExtractor={(_, i) => String(i)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={imageIdx}
          getItemLayout={(_, index) => ({ length: SCREEN_W, offset: SCREEN_W * index, index })}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setImageIdx(idx);
          }}
          renderItem={({ item }) => (
            <View style={{ width: SCREEN_W, height: SCREEN_H, justifyContent: 'center' }}>
              <Image source={{ uri: item }} style={{ width: SCREEN_W, height: SCREEN_H }} resizeMode="contain" />
            </View>
          )}
        />
        <TouchableOpacity
          style={galleryStyles.closeBtn}
          onPress={() => setGalleryOpen(false)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={galleryStyles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        {images.length > 1 && (
          <View style={galleryStyles.counter}>
            <Text style={galleryStyles.counterText}>{imageIdx + 1} / {images.length}</Text>
          </View>
        )}
      </View>
    </Modal>

    {/* Report listing modal */}
    <Modal visible={reportOpen} animationType="slide" transparent onRequestClose={() => setReportOpen(false)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={reportStyles.overlay}>
        <View style={reportStyles.sheet}>
          <View style={reportStyles.handle} />
          {reportDone ? (
            <View style={reportStyles.doneBox}>
              <Text style={reportStyles.doneEmoji}>✅</Text>
              <Text style={reportStyles.doneTitle}>Report submitted</Text>
              <Text style={reportStyles.doneSub}>Our team will review this listing.</Text>
              <TouchableOpacity style={reportStyles.closeBtn} onPress={() => setReportOpen(false)}>
                <Text style={reportStyles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={reportStyles.title}>Report this listing</Text>
              <Text style={reportStyles.subtitle}>Reports are private. Never pay advance without seeing the animal.</Text>
              {[
                { value: 'fraud', label: 'Scam / advance payment fraud' },
                { value: 'wrong_info', label: 'Wrong or misleading details' },
                { value: 'animal_welfare', label: 'Animal welfare concern' },
                { value: 'already_sold', label: 'Animal already sold' },
                { value: 'duplicate', label: 'Duplicate listing' },
                { value: 'other', label: 'Other' },
              ].map((r) => (
                <Pressable
                  key={r.value}
                  style={[reportStyles.reasonRow, reportReason === r.value && reportStyles.reasonRowActive]}
                  onPress={() => setReportReason(r.value)}
                >
                  <View style={[reportStyles.radio, reportReason === r.value && reportStyles.radioActive]} />
                  <Text style={reportStyles.reasonLabel}>{r.label}</Text>
                </Pressable>
              ))}
              <TextInput
                style={reportStyles.detailsInput}
                value={reportDetails}
                onChangeText={setReportDetails}
                placeholder="Additional details (optional)"
                multiline
                numberOfLines={2}
              />
              <TouchableOpacity
                style={[reportStyles.submitBtn, reporting && { opacity: 0.6 }]}
                onPress={submitReport}
                disabled={reporting}
              >
                {reporting
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={reportStyles.submitBtnText}>Submit Report</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={reportStyles.cancelBtn} onPress={() => setReportOpen(false)}>
                <Text style={reportStyles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  hero: { width: '100%', height: 260 },
  heroPlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#d1d5db' },
  dotActive: { backgroundColor: '#16a34a' },
  body: { padding: 16, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  saveBtn: { paddingTop: 2 },
  saveIcon: { fontSize: 26, color: '#d1d5db' },
  saveIconActive: { color: '#dc2626' },
  photoCount: { position: 'absolute', bottom: 10, right: 12, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  photoCountText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  relatedSection: { paddingTop: 8, paddingBottom: 4 },
  relatedTitle: { fontSize: 15, fontWeight: '700', color: '#111827', paddingHorizontal: 16, marginBottom: 10 },
  relatedScroll: { paddingHorizontal: 16, gap: 10 },
  relatedCard: { width: 150, backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#e5e7eb' },
  relatedImg: { width: 150, height: 100 },
  relatedImgPlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  relatedBody: { padding: 8 },
  relatedName: { fontSize: 13, fontWeight: '600', color: '#111827' },
  relatedPrice: { fontSize: 13, fontWeight: '700', color: '#16a34a', marginTop: 2 },
  relatedLoc: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  shareRow: { alignItems: 'center', paddingVertical: 16 },
  shareText: { fontSize: 15, color: '#16a34a', fontWeight: '600' },
  reportRow: { alignItems: 'center', paddingVertical: 12, paddingBottom: 24 },
  reportText: { fontSize: 13, color: '#9ca3af' },
  title: { fontSize: 20, fontWeight: '800', color: '#111827', flex: 1 },
  price: { fontSize: 20, fontWeight: '800', color: '#15803d' },
  location: { fontSize: 13, color: '#6b7280', marginTop: -4 },
  verifiedPill: {
    alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#16a34a',
    borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2,
  },
  verifiedText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 3,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  specLabel: { fontSize: 13, color: '#6b7280' },
  specValue: { fontSize: 13, fontWeight: '600', color: '#111827' },
  description: { fontSize: 14, color: '#374151', lineHeight: 21 },
  sellerCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sellerViewMore: { fontSize: 12, color: '#16a34a', fontWeight: '600' },
  sellerName: { fontSize: 16, fontWeight: '700', color: '#111827' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  ratingCount: { fontSize: 13, color: '#6b7280' },
  sellerLoc: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  input: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827',
    marginBottom: 10, backgroundColor: '#fafafa',
  },
  textArea: { height: 70, textAlignVertical: 'top' },
  btn: {
    backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14,
    alignItems: 'center', marginTop: 4,
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  sentBox: { alignItems: 'center', paddingVertical: 12 },
  sentEmoji: { fontSize: 32 },
  sentText: { fontSize: 15, fontWeight: '600', color: '#15803d', marginTop: 6, textAlign: 'center' },
  disclaimer: { fontSize: 11, color: '#9ca3af', marginTop: 10, textAlign: 'center', lineHeight: 16 },
});

const galleryStyles = StyleSheet.create({
  closeBtn: { position: 'absolute', top: 52, right: 20, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  closeBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  counter: { position: 'absolute', bottom: 36, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 5 },
  counterText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});

const reportStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 4 },
  subtitle: { fontSize: 12, color: '#9ca3af', marginBottom: 14, lineHeight: 17 },
  reasonRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  reasonRowActive: { backgroundColor: '#fef2f2', borderRadius: 8, borderBottomColor: 'transparent', paddingHorizontal: 6 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#d1d5db' },
  radioActive: { borderColor: '#dc2626', backgroundColor: '#dc2626' },
  reasonLabel: { fontSize: 14, color: '#374151', flex: 1 },
  detailsInput: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827', marginTop: 12, marginBottom: 4, textAlignVertical: 'top', minHeight: 60 },
  submitBtn: { backgroundColor: '#dc2626', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  submitBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  cancelBtn: { paddingVertical: 10, alignItems: 'center', marginTop: 6 },
  cancelBtnText: { color: '#6b7280', fontSize: 14 },
  doneBox: { alignItems: 'center', paddingVertical: 24 },
  doneEmoji: { fontSize: 40, marginBottom: 10 },
  doneTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  doneSub: { fontSize: 14, color: '#6b7280', marginTop: 6 },
  closeBtn: { marginTop: 20, backgroundColor: '#f3f4f6', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 32 },
  closeBtnText: { fontSize: 15, fontWeight: '600', color: '#374151' },
});
