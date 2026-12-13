import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { useAuth } from '@/context/AuthContext';
import { fetchListings, LivestockListing } from '@/api/livestock';

function SchemesBanner({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity style={schemesBannerStyles.banner} onPress={onPress} activeOpacity={0.85}>
      <Text style={schemesBannerStyles.icon}>🏛️</Text>
      <View style={schemesBannerStyles.text}>
        <Text style={schemesBannerStyles.title}>Government Schemes</Text>
        <Text style={schemesBannerStyles.sub}>PM-KISAN, KCC, PMFBY & more →</Text>
      </View>
    </TouchableOpacity>
  );
}

const schemesBannerStyles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4', marginHorizontal: 12, marginBottom: 12, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: '#bbf7d0', gap: 12 },
  icon: { fontSize: 28 },
  text: { flex: 1 },
  title: { fontSize: 14, fontWeight: '700', color: '#15803d' },
  sub: { fontSize: 12, color: '#16a34a', marginTop: 1 },
});

type HomeNavProp = StackNavigationProp<RootStackParamList, 'Main'>;

const CATEGORIES = [
  { id: '', label: 'All', emoji: '🐾' },
  { id: 'cow', label: 'Cow', emoji: '🐄' },
  { id: 'buffalo', label: 'Buffalo', emoji: '🐃' },
  { id: 'goat', label: 'Goat', emoji: '🐐' },
  { id: 'sheep', label: 'Sheep', emoji: '🐑' },
  { id: 'poultry', label: 'Poultry', emoji: '🐓' },
];

function money(n: number) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function ListingCard({ item, onPress }: { item: LivestockListing; onPress: () => void }) {
  const spec = item.specifications || {};
  const thumb = item.images?.[0];
  const isVerified = spec.verifiedListing;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={styles.cardImage} resizeMode="cover" />
      ) : (
        <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
          <Text style={styles.cardImageEmoji}>🐄</Text>
        </View>
      )}

      {isVerified && (
        <View style={styles.verifiedBadge}>
          <Text style={styles.verifiedBadgeText}>✓ Verified</Text>
        </View>
      )}

      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.cardPrice}>{money(item.price)}</Text>
        <View style={styles.cardMeta}>
          {spec.animalType && (
            <Text style={styles.cardTag}>{spec.animalType}</Text>
          )}
          {spec.milkYieldPerDay != null && (
            <Text style={styles.cardTag}>{spec.milkYieldPerDay} L/day</Text>
          )}
        </View>
        <Text style={styles.cardLocation} numberOfLines={1}>📍 {item.location}</Text>
      </View>
    </TouchableOpacity>
  );
}

const HomeScreen: React.FC = () => {
  const navigation = useNavigation<HomeNavProp>();
  const { user } = useAuth();

  const [listings, setListings] = useState<LivestockListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [animalType, setAnimalType] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [maxPrice, setMaxPrice] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const activeFilterCount = (sortBy ? 1 : 0) + (maxPrice ? 1 : 0);

  const load = useCallback(async (nextPage: number, reset: boolean) => {
    if (reset) {
      setLoading(true);
      setError(null);
    }
    const result = await fetchListings({
      q: search || undefined,
      animalType: animalType || undefined,
      sortBy: sortBy || undefined,
      maxPrice: maxPrice || undefined,
      page: nextPage,
      limit: 20,
    });
    if (result.ok) {
      const data = result.data.data ?? [];
      setListings((prev) => reset ? data : [...prev, ...data]);
      setHasMore(result.data.pagination?.hasMore ?? false);
      setPage(nextPage);
    } else {
      if (reset) setError('Could not load listings. Check your connection.');
    }
    setLoading(false);
    setRefreshing(false);
    setLoadingMore(false);
  }, [search, animalType]);

  useEffect(() => {
    setPage(1);
    load(1, true);
  }, [search, animalType, sortBy, maxPrice]); // eslint-disable-line react-hooks/exhaustive-deps

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(1, true);
  }, [load]);

  const onEndReached = useCallback(() => {
    if (!hasMore || loadingMore || loading) return;
    setLoadingMore(true);
    load(page + 1, false);
  }, [hasMore, loadingMore, loading, page, load]);

  const handleSearchSubmit = () => {
    setSearch(draftSearch.trim());
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.greeting}>Namaste, {(user?.name || 'Kisaan')?.split(' ')[0]}!</Text>
        <Text style={styles.sub}>Find the right livestock near you</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search breed, type…"
            placeholderTextColor="#9ca3af"
            value={draftSearch}
            onChangeText={setDraftSearch}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
          />
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearchSubmit}>
            <Text style={styles.searchBtnText}>Go</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]} onPress={() => setFilterOpen(true)}>
            <Text style={[styles.filterBtnText, activeFilterCount > 0 && styles.filterBtnTextActive]}>
              {activeFilterCount > 0 ? `⇅ ${activeFilterCount}` : '⇅'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort & Filter Modal */}
      <Modal visible={filterOpen} animationType="slide" transparent onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Sort & Filter</Text>

            <Text style={styles.modalSection}>Sort by</Text>
            <View style={styles.optionRow}>
              {[
                { id: '', label: 'Newest' },
                { id: 'price-asc', label: 'Price ↑' },
                { id: 'price-desc', label: 'Price ↓' },
                { id: 'milk-desc', label: 'Milk yield' },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.optionChip, sortBy === opt.id && styles.optionChipActive]}
                  onPress={() => setSortBy(opt.id)}
                >
                  <Text style={[styles.optionChipText, sortBy === opt.id && styles.optionChipTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalSection}>Max budget</Text>
            <View style={styles.optionRow}>
              {[
                { id: 0, label: 'Any' },
                { id: 25000, label: '₹25k' },
                { id: 50000, label: '₹50k' },
                { id: 100000, label: '₹1 lakh' },
                { id: 200000, label: '₹2 lakh' },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.optionChip, maxPrice === opt.id && styles.optionChipActive]}
                  onPress={() => setMaxPrice(opt.id)}
                >
                  <Text style={[styles.optionChipText, maxPrice === opt.id && styles.optionChipTextActive]}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.resetBtn} onPress={() => { setSortBy(''); setMaxPrice(0); }}>
                <Text style={styles.resetBtnText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.applyBtn} onPress={() => setFilterOpen(false)}>
                <Text style={styles.applyBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Category chips */}
      <View>
        <FlatList
          data={CATEGORIES}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.chips}
          renderItem={({ item: cat }) => (
            <TouchableOpacity
              style={[styles.chip, animalType === cat.id && styles.chipActive]}
              onPress={() => setAnimalType(cat.id)}
            >
              <Text style={styles.chipEmoji}>{cat.emoji}</Text>
              <Text style={[styles.chipLabel, animalType === cat.id && styles.chipLabelActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>

      {/* Results */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#16a34a" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => load(1, true)}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item._id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <SchemesBanner onPress={() => navigation.navigate('Schemes')} />
          }
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              onPress={() => navigation.navigate('ListingDetail', { listingId: item._id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>No listings found</Text>
              {(search || animalType || sortBy || maxPrice) && (
                <TouchableOpacity onPress={() => { setSearch(''); setDraftSearch(''); setAnimalType(''); setSortBy(''); setMaxPrice(0); }}>
                  <Text style={styles.clearText}>Clear filters</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ margin: 16 }} color="#16a34a" /> : null}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { backgroundColor: '#15803d', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 16 },
  greeting: { fontSize: 20, fontWeight: '700', color: '#fff' },
  sub: { fontSize: 13, color: '#bbf7d0', marginTop: 2 },
  searchRow: { flexDirection: 'row', marginTop: 12, gap: 8 },
  searchInput: {
    flex: 1, backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 9, fontSize: 14, color: '#111827',
  },
  searchBtn: {
    backgroundColor: '#fbbf24', borderRadius: 10, paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: { fontWeight: '700', color: '#fff', fontSize: 14 },
  filterBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, paddingHorizontal: 12,
    justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  filterBtnActive: { backgroundColor: '#fbbf24', borderColor: '#f59e0b' },
  filterBtnText: { fontWeight: '700', color: '#fff', fontSize: 15 },
  filterBtnTextActive: { color: '#fff' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  modalHandle: { width: 36, height: 4, backgroundColor: '#e5e7eb', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 16 },
  modalSection: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 8, marginTop: 8 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
  },
  optionChipActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  optionChipText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  optionChipTextActive: { color: '#15803d', fontWeight: '700' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  resetBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#d1d5db', alignItems: 'center' },
  resetBtnText: { fontSize: 14, color: '#6b7280', fontWeight: '600' },
  applyBtn: { flex: 2, paddingVertical: 12, borderRadius: 12, backgroundColor: '#16a34a', alignItems: 'center' },
  applyBtnText: { fontSize: 14, color: '#fff', fontWeight: '700' },
  chips: { paddingHorizontal: 12, paddingVertical: 10, gap: 8, flexDirection: 'row' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: '#e5e7eb',
  },
  chipActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  chipEmoji: { fontSize: 14 },
  chipLabel: { fontSize: 13, color: '#6b7280', fontWeight: '500' },
  chipLabelActive: { color: '#15803d', fontWeight: '700' },
  listContent: { paddingHorizontal: 8, paddingBottom: 24 },
  row: { gap: 8, marginBottom: 8 },
  card: {
    flex: 1, backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden',
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07, shadowRadius: 4,
  },
  cardImage: { width: '100%', aspectRatio: 1.2 },
  cardImagePlaceholder: { backgroundColor: '#f0fdf4', justifyContent: 'center', alignItems: 'center' },
  cardImageEmoji: { fontSize: 36 },
  verifiedBadge: {
    position: 'absolute', top: 6, right: 6,
    backgroundColor: '#16a34a', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2,
  },
  verifiedBadgeText: { color: '#fff', fontSize: 9, fontWeight: '700' },
  cardBody: { padding: 10 },
  cardName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  cardPrice: { fontSize: 14, fontWeight: '800', color: '#15803d', marginTop: 2 },
  cardMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  cardTag: {
    fontSize: 10, color: '#374151', backgroundColor: '#f3f4f6',
    borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
  },
  cardLocation: { fontSize: 11, color: '#6b7280', marginTop: 4 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 60 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginHorizontal: 24 },
  retryBtn: { marginTop: 12, backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  emptyText: { color: '#9ca3af', fontSize: 15 },
  clearText: { color: '#16a34a', fontSize: 13, marginTop: 8, fontWeight: '600' },
});

export default HomeScreen;
