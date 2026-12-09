import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Linking,
  SafeAreaView,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';

type Scheme = {
  id: string;
  name: string;
  nameHi: string;
  category: string;
  status: 'active' | 'upcoming' | 'expanded';
  description: string;
  benefits: string[];
  eligibility: string;
  amount?: string;
  website: string;
  icon: string;
};

const SCHEMES: Scheme[] = [
  {
    id: 'pm-kisan',
    name: 'PM-KISAN',
    nameHi: 'पीएम-किसान',
    category: 'subsidy',
    status: 'active',
    description: 'Direct income support of ₹6,000/year in three instalments to all small and marginal farmer families.',
    benefits: ['₹2,000 every 4 months', 'Direct Bank Transfer (DBT)', 'No intermediaries'],
    eligibility: 'All landholding farmer families (exceptions: constitutional posts, taxpayers, professionals)',
    amount: '₹6,000/year',
    website: 'https://pmkisan.gov.in',
    icon: '💰',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card (KCC)',
    nameHi: 'किसान क्रेडिट कार्ड',
    category: 'loan',
    status: 'active',
    description: 'Flexible revolving credit for agricultural and animal husbandry needs at concessional 4% interest.',
    benefits: ['Credit up to ₹3 lakh at 4% interest', 'ATM/debit card access', 'Animal husbandry & fisheries included'],
    eligibility: 'All farmers, tenant farmers, oral lessees, sharecroppers, SHGs',
    amount: 'Up to ₹3 lakh',
    website: 'https://www.nabard.org/content.aspx?id=591',
    icon: '🏦',
  },
  {
    id: 'pmfby',
    name: 'PM Fasal Bima Yojana',
    nameHi: 'प्रधानमंत्री फसल बीमा योजना',
    category: 'insurance',
    status: 'active',
    description: 'Crop insurance against natural calamities, pests and diseases. Farmers pay only 2% premium for Kharif, 1.5% for Rabi.',
    benefits: ['Kharif premium: only 2%', 'Rabi premium: only 1.5%', 'Covers prevented sowing & post-harvest losses'],
    eligibility: 'All farmers including sharecroppers growing notified crops',
    website: 'https://pmfby.gov.in',
    icon: '🛡️',
  },
  {
    id: 'pm-mandhan',
    name: 'PM Kisan Maandhan',
    nameHi: 'प्रधानमंत्री किसान मानधन',
    category: 'subsidy',
    status: 'active',
    description: 'Pension scheme — ₹3,000/month after age 60. Government contributes equal amount to your premium.',
    benefits: ['₹3,000/month pension after 60', 'Government matches your contribution', 'Entry age: 18–40 years'],
    eligibility: 'Small & marginal farmers (up to 2 ha) aged 18–40, not in ESIC/EPFO/NPS',
    amount: '₹3,000/month pension',
    website: 'https://maandhan.in',
    icon: '👴',
  },
  {
    id: 'pmksy',
    name: 'PM Krishi Sinchai Yojana',
    nameHi: 'प्रधानमंत्री कृषि सिंचाई योजना',
    category: 'irrigation',
    status: 'active',
    description: '"Har Khet Ko Pani" — subsidy on drip/sprinkler irrigation and watershed development.',
    benefits: ['Up to 55% subsidy on micro-irrigation', 'Watershed development support', 'Water source creation'],
    eligibility: 'All farmers with or without land record (varies by state)',
    website: 'https://pmksy.gov.in',
    icon: '💧',
  },
  {
    id: 'soil-health',
    name: 'Soil Health Card',
    nameHi: 'मृदा स्वास्थ्य कार्ड',
    category: 'agriculture',
    status: 'active',
    description: 'Free soil testing every 2 years with crop-wise fertiliser recommendations to reduce costs and improve yield.',
    benefits: ['Free soil health card', 'Fertiliser recommendations', 'Reduces overuse of chemicals'],
    eligibility: 'All farmers across India',
    website: 'https://soilhealth.dac.gov.in',
    icon: '🌱',
  },
  {
    id: 'e-nam',
    name: 'e-NAM (National Agriculture Market)',
    nameHi: 'ई-नाम',
    category: 'agriculture',
    status: 'active',
    description: 'Online trading platform connecting farmers directly to mandis across India for transparent price discovery.',
    benefits: ['Transparent price discovery', 'Access to buyers across India', 'Online payment'],
    eligibility: 'All farmers who bring produce to integrated e-NAM mandis',
    website: 'https://enam.gov.in',
    icon: '🏪',
  },
  {
    id: 'mksp',
    name: 'Mahila Kisan Sashaktikaran',
    nameHi: 'महिला किसान सशक्तिकरण',
    category: 'subsidy',
    status: 'active',
    description: 'Empowers women farmers with training, skill development, and sustainable farming practices.',
    benefits: ['Training in sustainable farming', 'Skill development programs', 'Self Help Group support'],
    eligibility: 'Women farmers involved in agriculture and allied activities',
    website: 'https://aajeevika.gov.in',
    icon: '👩‍🌾',
  },
];

const CATEGORIES = [
  { id: '', label: 'All', icon: 'grid-view', color: '#6b7280' },
  { id: 'subsidy', label: 'Subsidy', icon: 'attach-money', color: '#16a34a' },
  { id: 'loan', label: 'Loans', icon: 'account-balance', color: '#0ea5e9' },
  { id: 'insurance', label: 'Insurance', icon: 'security', color: '#8b5cf6' },
  { id: 'irrigation', label: 'Water', icon: 'water-drop', color: '#06b6d4' },
  { id: 'agriculture', label: 'Farming', icon: 'grass', color: '#84cc16' },
];

const STATUS_COLOR: Record<string, string> = {
  active: '#16a34a',
  upcoming: '#f59e0b',
  expanded: '#0ea5e9',
};

export default function SchemesScreen() {
  const navigation = useNavigation();
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Scheme | null>(null);

  const filtered = SCHEMES.filter(s => {
    const matchCat = !category || s.category === category;
    const matchSearch = !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const renderScheme = ({ item }: { item: Scheme }) => (
    <TouchableOpacity style={styles.card} onPress={() => setSelected(item)} activeOpacity={0.85}>
      <View style={styles.cardTop}>
        <Text style={styles.cardIcon}>{item.icon}</Text>
        <View style={styles.cardMeta}>
          <View style={[styles.statusPill, { backgroundColor: STATUS_COLOR[item.status] + '18' }]}>
            <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[item.status] }]} />
            <Text style={[styles.statusText, { color: STATUS_COLOR[item.status] }]}>
              {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
            </Text>
          </View>
        </View>
      </View>
      <Text style={styles.cardName}>{item.name}</Text>
      <Text style={styles.cardNameHi}>{item.nameHi}</Text>
      <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
      {item.amount && (
        <View style={styles.amountRow}>
          <Icon name="star" size={14} color="#16a34a" />
          <Text style={styles.amountText}>{item.amount}</Text>
        </View>
      )}
      <View style={styles.cardFooter}>
        <Text style={styles.tapHint}>Tap for details & eligibility →</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Icon name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Government Schemes</Text>
          <Text style={styles.headerSub}>For farmers & livestock owners</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Icon name="search" size={18} color="#9ca3af" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search schemes…"
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Category chips */}
      <FlatList
        data={CATEGORIES}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={c => c.id || 'all'}
        contentContainerStyle={styles.chips}
        renderItem={({ item: c }) => (
          <TouchableOpacity
            style={[styles.chip, category === c.id && { backgroundColor: c.color, borderColor: c.color }]}
            onPress={() => setCategory(c.id)}
          >
            <Icon name={c.icon} size={14} color={category === c.id ? '#fff' : c.color} />
            <Text style={[styles.chipText, category === c.id && { color: '#fff' }]}>{c.label}</Text>
          </TouchableOpacity>
        )}
      />

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={s => s.id}
        renderItem={renderScheme}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No schemes match your search.</Text>
          </View>
        }
      />

      {/* Detail modal */}
      <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (
          <SafeAreaView style={styles.modal}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <Icon name="close" size={24} color="#111827" />
              </TouchableOpacity>
              <Text style={styles.modalTitle} numberOfLines={1}>{selected.name}</Text>
              <TouchableOpacity
                onPress={() => Linking.openURL(selected.website)}
                style={styles.webBtn}
              >
                <Icon name="open-in-new" size={18} color="#16a34a" />
                <Text style={styles.webBtnText}>Website</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={styles.modalIcon}>{selected.icon}</Text>
              <Text style={styles.modalName}>{selected.name}</Text>
              <Text style={styles.modalNameHi}>{selected.nameHi}</Text>
              {selected.amount && (
                <View style={styles.modalAmount}>
                  <Text style={styles.modalAmountText}>{selected.amount}</Text>
                </View>
              )}
              <Text style={styles.modalDesc}>{selected.description}</Text>

              <Text style={styles.sectionHead}>Key Benefits</Text>
              {selected.benefits.map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <View style={styles.bullet} />
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}

              <Text style={styles.sectionHead}>Eligibility</Text>
              <Text style={styles.eligibility}>{selected.eligibility}</Text>

              <TouchableOpacity
                style={styles.applyBtn}
                onPress={() => Linking.openURL(selected.website)}
              >
                <Icon name="open-in-new" size={18} color="#fff" />
                <Text style={styles.applyBtnText}>Apply / Learn More on Official Website</Text>
              </TouchableOpacity>
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6', gap: 12 },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 12, color: '#6b7280' },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', gap: 8 },
  searchInput: { flex: 1, fontSize: 15, color: '#111827' },
  chips: { paddingHorizontal: 12, paddingBottom: 8, gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', gap: 4 },
  chipText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  list: { paddingHorizontal: 12, paddingBottom: 24, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#f3f4f6' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  cardIcon: { fontSize: 28 },
  cardMeta: {},
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, gap: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '600' },
  cardName: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 2 },
  cardNameHi: { fontSize: 13, color: '#6b7280', marginBottom: 6 },
  cardDesc: { fontSize: 14, color: '#374151', lineHeight: 20 },
  amountRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 },
  amountText: { fontSize: 14, color: '#16a34a', fontWeight: '600' },
  cardFooter: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#f3f4f6', paddingTop: 8 },
  tapHint: { fontSize: 12, color: '#9ca3af' },
  empty: { padding: 32, alignItems: 'center' },
  emptyText: { color: '#9ca3af', fontSize: 15 },
  // Modal
  modal: { flex: 1, backgroundColor: '#fff' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6', gap: 12 },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },
  webBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  webBtnText: { fontSize: 14, color: '#16a34a', fontWeight: '600' },
  modalBody: { padding: 20 },
  modalIcon: { fontSize: 48, textAlign: 'center', marginBottom: 12 },
  modalName: { fontSize: 22, fontWeight: '800', color: '#111827', textAlign: 'center' },
  modalNameHi: { fontSize: 15, color: '#6b7280', textAlign: 'center', marginBottom: 12 },
  modalAmount: { backgroundColor: '#dcfce7', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, alignSelf: 'center', marginBottom: 16 },
  modalAmountText: { fontSize: 15, color: '#16a34a', fontWeight: '700' },
  modalDesc: { fontSize: 15, color: '#374151', lineHeight: 23, marginBottom: 20 },
  sectionHead: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 10 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8, gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#16a34a', marginTop: 7 },
  bulletText: { flex: 1, fontSize: 14, color: '#374151', lineHeight: 21 },
  eligibility: { fontSize: 14, color: '#374151', lineHeight: 21, marginBottom: 24, backgroundColor: '#f9fafb', padding: 12, borderRadius: 8 },
  applyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, marginBottom: 32, gap: 8 },
  applyBtnText: { fontSize: 15, color: '#fff', fontWeight: '700' },
});
