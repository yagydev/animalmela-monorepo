import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Linking,
  StyleSheet,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';

const SERVICE_TYPES = [
  { icon: '🚛', label: 'Livestock Transport', key: 'transport' },
  { icon: '🩺', label: 'Veterinary Services', key: 'vet' },
  { icon: '🛡️', label: 'Livestock Insurance', key: 'insurance' },
  { icon: '🌾', label: 'Feed & Fodder Supply', key: 'feed' },
];

const ServiceProfileScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()
    : 'SP';

  const handleSave = async () => {
    if (!bio.trim()) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const { SecureStore } = await import('expo-secure-store');
      const token = await SecureStore.getItemAsync('access_token');
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL ?? ''}/api/me`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ bio }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.message ?? 'Save failed');
      Alert.alert('Saved', 'Your services description has been updated.');
      setEditing(false);
    } catch (e: unknown) {
      Alert.alert('Error', (e instanceof Error ? e.message : 'Could not save. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Sign out of KisaanMela?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const MENU = [
    { icon: '📧', label: 'Help & Support', onPress: () => Linking.openURL('mailto:support@kisaanmela.com') },
    { icon: 'ℹ️', label: 'About KisaanMela', onPress: () => Alert.alert('KisaanMela', 'India\'s livestock marketplace — connecting farmers, buyers and service providers.') },
  ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{user?.name ?? '—'}</Text>
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>⚙️ Service Partner</Text>
        </View>
        {user?.mobile ? <Text style={styles.mobile}>📱 {user.mobile}</Text> : null}
      </View>

      {/* Services I offer */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Services I Offer</Text>
          {!editing && (
            <TouchableOpacity onPress={() => setEditing(true)}>
              <Text style={styles.editLink}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        {editing ? (
          <View>
            <TextInput
              style={styles.bioInput}
              multiline
              numberOfLines={4}
              placeholder="Describe your services, coverage area, rates…"
              placeholderTextColor="#9ca3af"
              value={bio}
              onChangeText={setBio}
              autoFocus
            />
            <View style={styles.saveRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setBio(''); setEditing(false); }}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <Text style={styles.bioText}>
            {bio || 'Tap Edit to describe the services you provide, your coverage area, and typical rates.'}
          </Text>
        )}
      </View>

      {/* Service type badges */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Service Categories</Text>
        <View style={styles.serviceGrid}>
          {SERVICE_TYPES.map((s) => (
            <View key={s.key} style={styles.serviceCard}>
              <Text style={styles.serviceIcon}>{s.icon}</Text>
              <Text style={styles.serviceLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Menu */}
      <View style={styles.section}>
        {MENU.map((item) => (
          <TouchableOpacity key={item.label} style={styles.menuRow} onPress={item.onPress}>
            <Text style={styles.menuIcon}>{item.icon}</Text>
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Text style={styles.menuChevron}>›</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { paddingBottom: 40 },
  avatarSection: { alignItems: 'center', paddingTop: 56, paddingBottom: 24, backgroundColor: '#6366f1' },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#4338ca',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#a5b4fc',
  },
  avatarText: { fontSize: 26, fontWeight: '800', color: '#fff' },
  name: { fontSize: 20, fontWeight: '800', color: '#fff', marginTop: 8 },
  rolePill: {
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleText: { fontSize: 12, fontWeight: '700', color: '#e0e7ff' },
  mobile: { fontSize: 13, color: '#c7d2fe', marginTop: 4 },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 12,
    marginTop: 12,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  editLink: { fontSize: 13, color: '#6366f1', fontWeight: '600' },
  bioText: { fontSize: 14, color: '#6b7280', lineHeight: 20 },
  bioInput: {
    borderWidth: 1,
    borderColor: '#c7d2fe',
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#f5f3ff',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  saveRow: { flexDirection: 'row', gap: 8, marginTop: 8, justifyContent: 'flex-end' },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#d1d5db' },
  cancelBtnText: { fontSize: 13, color: '#6b7280', fontWeight: '600' },
  saveBtn: { backgroundColor: '#6366f1', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, minWidth: 70, alignItems: 'center' },
  saveBtnText: { fontSize: 13, color: '#fff', fontWeight: '700' },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  serviceCard: {
    backgroundColor: '#ede9fe',
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
    width: '47%',
    gap: 4,
  },
  serviceIcon: { fontSize: 24 },
  serviceLabel: { fontSize: 12, fontWeight: '600', color: '#4c1d95', textAlign: 'center' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  menuIcon: { fontSize: 18, marginRight: 10 },
  menuLabel: { flex: 1, fontSize: 14, color: '#374151', fontWeight: '500' },
  menuChevron: { fontSize: 18, color: '#d1d5db' },
  logoutBtn: {
    margin: 16,
    marginTop: 20,
    backgroundColor: '#fee2e2',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: '#dc2626' },
});

export default ServiceProfileScreen;
