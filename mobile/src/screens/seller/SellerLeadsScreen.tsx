import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { fetchSellerDashboard, updateLeadStatus, SellerLead } from '@/api/livestock';

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

function callBuyer(phone: string) {
  const digits = digitsOnly(phone);
  Linking.openURL(`tel:${digits}`).catch(() =>
    Alert.alert('Cannot open phone', 'Your device may not support direct calls.')
  );
}

function whatsappBuyer(phone: string, listingTitle?: string) {
  let digits = digitsOnly(phone);
  // Add Indian country code if 10-digit mobile
  if (digits.length === 10) digits = `91${digits}`;
  const text = encodeURIComponent(
    listingTitle
      ? `Hi, I'm responding to your enquiry on KisaanMela about "${listingTitle}".`
      : `Hi, I'm responding to your enquiry on KisaanMela.`
  );
  Linking.openURL(`https://wa.me/${digits}?text=${text}`).catch(() =>
    Alert.alert('WhatsApp not found', 'Please install WhatsApp to use this feature.')
  );
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const STATUS_COLOR: Record<string, string> = {
  new: '#1d4ed8',
  contacted: '#7c3aed',
  closed: '#6b7280',
  spam: '#9ca3af',
};

function LeadCard({ lead, onStatusChange }: { lead: SellerLead; onStatusChange: (id: string, s: SellerLead['status']) => void }) {
  const isNew = lead.status === 'new';
  const isContacted = lead.status === 'contacted';

  return (
    <View style={styles.card}>
      {/* Top row */}
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.buyerName}>{lead.buyerName}</Text>
          <TouchableOpacity onPress={() => callBuyer(lead.buyerPhone)} activeOpacity={0.7}>
            <Text style={styles.buyerPhone}>📞 {lead.buyerPhone}</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[lead.status] ?? '#6b7280' }]} />
      </View>

      {lead.listingTitle && (
        <Text style={styles.listingTitle} numberOfLines={1}>Re: {lead.listingTitle}</Text>
      )}

      {lead.buyerMessage ? (
        <Text style={styles.message}>"{lead.buyerMessage}"</Text>
      ) : null}

      <Text style={styles.time}>{timeAgo(lead.createdAt)}</Text>

      {/* Contact quick actions — always visible */}
      <View style={styles.contactRow}>
        <TouchableOpacity
          style={styles.btnCall}
          onPress={() => callBuyer(lead.buyerPhone)}
        >
          <Text style={styles.btnCallText}>📞 Call</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnWhatsApp}
          onPress={() => whatsappBuyer(lead.buyerPhone, lead.listingTitle)}
        >
          <Text style={styles.btnWhatsAppText}>💬 WhatsApp</Text>
        </TouchableOpacity>
      </View>

      {/* Status actions — show only for actionable states */}
      {(isNew || isContacted) && (
        <View style={styles.actions}>
          {isNew && (
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => onStatusChange(lead._id, 'contacted')}
            >
              <Text style={styles.btnPrimaryText}>Mark Contacted</Text>
            </TouchableOpacity>
          )}
          {isContacted && (
            <TouchableOpacity
              style={styles.btnSecondary}
              onPress={() => onStatusChange(lead._id, 'closed')}
            >
              <Text style={styles.btnSecondaryText}>Close Deal</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.btnDanger}
            onPress={() =>
              Alert.alert('Mark as Spam?', 'This will remove it from your active leads.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Yes', style: 'destructive', onPress: () => onStatusChange(lead._id, 'spam') },
              ])
            }
          >
            <Text style={styles.btnDangerText}>Spam</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default function SellerLeadsScreen() {
  const [leads, setLeads] = useState<SellerLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [tab, setTab] = useState<'new' | 'contacted' | 'closed' | 'all'>('new');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    const result = await fetchSellerDashboard();
    if (result.ok) {
      setLeads(result.data.data?.leads ?? []);
    } else {
      setError(result.status === 401 ? 'Please sign in to see your leads.' : 'Could not load leads.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  const handleStatusChange = async (id: string, status: SellerLead['status']) => {
    setUpdating(id);
    const result = await updateLeadStatus(id, status);
    if (!result.ok) {
      Alert.alert('Error', 'Could not update lead status.');
    }
    setUpdating(null);
    load(true);
  };

  const TABS: { key: 'new' | 'contacted' | 'closed' | 'all'; label: string }[] = [
    { key: 'new', label: 'New' },
    { key: 'contacted', label: 'Contacted' },
    { key: 'closed', label: 'Closed' },
    { key: 'all', label: 'All' },
  ];

  const visible = tab === 'all' ? leads : leads.filter((l) => l.status === tab);
  const counts = {
    new: leads.filter((l) => l.status === 'new').length,
    contacted: leads.filter((l) => l.status === 'contacted').length,
    closed: leads.filter((l) => l.status === 'closed').length,
    all: leads.length,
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
        <Text style={styles.headerTitle}>Buyer Leads</Text>
        {counts.new > 0 && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>{counts.new} new</Text>
          </View>
        )}
      </View>

      {/* Tab bar */}
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>
              {t.label} ({counts[t.key]})
            </Text>
          </TouchableOpacity>
        ))}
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
          data={visible}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />}
          renderItem={({ item }) => (
            <View style={{ opacity: updating === item._id ? 0.5 : 1 }}>
              <LeadCard lead={item} onStatusChange={handleStatusChange} />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>{tab === 'new' ? '📭' : '🗂️'}</Text>
              <Text style={styles.emptyText}>
                {tab === 'new' ? 'No new leads yet.' : 'No leads in this category.'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: {
    backgroundColor: '#15803d', paddingTop: 56, paddingHorizontal: 16, paddingBottom: 14,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  newBadge: { backgroundColor: '#fbbf24', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  newBadgeText: { fontSize: 12, fontWeight: '700', color: '#78350f' },
  tabs: {
    flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6', paddingHorizontal: 4,
  },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnActive: { borderBottomColor: '#16a34a' },
  tabLabel: { fontSize: 12, color: '#6b7280', fontWeight: '500' },
  tabLabelActive: { color: '#15803d', fontWeight: '700' },
  list: { padding: 12, gap: 10, paddingBottom: 32 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  buyerName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  buyerPhone: { fontSize: 13, color: '#1d4ed8', marginTop: 2, textDecorationLine: 'underline' },
  statusDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  listingTitle: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  message: { fontSize: 13, color: '#374151', fontStyle: 'italic', marginTop: 6, lineHeight: 18 },
  time: { fontSize: 11, color: '#9ca3af', marginTop: 6 },
  contactRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  btnCall: { flex: 1, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  btnCallText: { color: '#1d4ed8', fontWeight: '700', fontSize: 13 },
  btnWhatsApp: { flex: 1, backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  btnWhatsAppText: { color: '#15803d', fontWeight: '700', fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  btnPrimary: { backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  btnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnSecondary: { backgroundColor: '#7c3aed', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  btnSecondaryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  btnDanger: { borderWidth: 1, borderColor: '#fca5a5', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  btnDangerText: { color: '#dc2626', fontWeight: '600', fontSize: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyEmoji: { fontSize: 40, marginBottom: 12 },
  emptyText: { fontSize: 15, color: '#9ca3af' },
});
