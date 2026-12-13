import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '@/navigation/AppNavigator';
import { useAuth } from '@/context/AuthContext';
import { apiUpdateProfile } from '@/api/auth';

type Nav = StackNavigationProp<RootStackParamList>;

function initials(name?: string | null): string {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

function roleLabel(role?: string | null): string {
  if (role === 'seller') return 'Seller';
  if (role === 'service_partner') return 'Service Partner';
  return 'Buyer';
}

const ProfileScreen: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const navigation = useNavigation<Nav>();
  const [loggingOut, setLoggingOut] = useState(false);

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saving, setSaving] = useState(false);

  function openEdit() {
    setEditName(user?.name || '');
    setEditPhone(user?.mobile || '');
    setEditOpen(true);
  }

  async function saveProfile() {
    const name = editName.trim();
    const phone = editPhone.trim();
    if (!name) { Alert.alert('Name required', 'Please enter your name.'); return; }
    if (phone && !/^\d{10}$/.test(phone)) {
      Alert.alert('Invalid phone', 'Enter a 10-digit mobile number.');
      return;
    }
    setSaving(true);
    const result = await apiUpdateProfile({ name, phone: phone || undefined });
    setSaving(false);
    if (result.ok && result.data.success) {
      await refreshUser();
      setEditOpen(false);
    } else {
      const msg = result.ok ? (result.data as { error?: string }).error : result.error;
      Alert.alert('Error', msg || 'Could not save profile. Try again.');
    }
  }

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          await logout();
          setLoggingOut(false);
        },
      },
    ]);
  };

  const menuItems = [
    {
      id: 'saved',
      title: 'Saved Listings',
      subtitle: 'Listings you bookmarked',
      icon: 'favorite',
      color: '#dc2626',
      onPress: () => navigation.navigate('SavedListings'),
    },
    {
      id: 'safety',
      title: 'Safety Tips',
      subtitle: 'Never pay advance without seeing the animal',
      icon: 'security',
      color: '#16a34a',
      onPress: () => Alert.alert(
        'Safety Tips',
        '• Always meet the seller in person before buying\n• Never send advance payment to strangers\n• Verify animal health documents\n• Bring a veterinarian for high-value purchases\n• Use KisaanMela\'s lead system to track your enquiries',
      ),
    },
    {
      id: 'help',
      title: 'Help & Support',
      subtitle: 'Reach our team',
      icon: 'help-outline',
      color: '#8b5cf6',
      onPress: () => Linking.openURL('mailto:support@kisaanmela.com'),
    },
    {
      id: 'about',
      title: 'About KisaanMela',
      subtitle: 'India\'s livestock marketplace',
      icon: 'info-outline',
      color: '#0ea5e9',
      onPress: () => Alert.alert('About', 'KisaanMela connects livestock buyers and sellers across India.\n\nVersion 1.0.0'),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Account</Text>
        </View>

        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials(user?.name)}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.name || '—'}</Text>
            <Text style={styles.mobile}>{user?.mobile || user?.email || '—'}</Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>{roleLabel(user?.role)}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={openEdit} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="edit" size={18} color="#16a34a" />
          </TouchableOpacity>
        </View>

        {/* Menu */}
        <View style={styles.section}>
          {menuItems.map((item, i) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.menuRow, i < menuItems.length - 1 && styles.menuRowBorder]}
              onPress={item.onPress}
            >
              <View style={[styles.menuIcon, { backgroundColor: item.color + '18' }]}>
                <Icon name={item.icon} size={22} color={item.color} />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                {item.subtitle ? <Text style={styles.menuSub}>{item.subtitle}</Text> : null}
              </View>
              <Icon name="chevron-right" size={20} color="#d1d5db" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Logout */}
        <TouchableOpacity
          style={[styles.logoutBtn, loggingOut && { opacity: 0.6 }]}
          onPress={handleLogout}
          disabled={loggingOut}
        >
          <Icon name="logout" size={20} color="#ef4444" />
          <Text style={styles.logoutText}>{loggingOut ? 'Logging out…' : 'Logout'}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editOpen} animationType="slide" transparent onRequestClose={() => setEditOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Edit Profile</Text>

            <Text style={styles.fieldLabel}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              placeholder="Your name"
              autoCapitalize="words"
              returnKeyType="next"
            />

            <Text style={styles.fieldLabel}>Mobile Number</Text>
            <TextInput
              style={styles.input}
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="10-digit number"
              keyboardType="phone-pad"
              maxLength={10}
              returnKeyType="done"
            />

            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={saveProfile}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditOpen(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#111827' },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 20, marginTop: 12, gap: 16 },
  avatarCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#16a34a', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 22, fontWeight: '700', color: '#fff' },
  profileInfo: { flex: 1, gap: 4 },
  name: { fontSize: 18, fontWeight: '700', color: '#111827' },
  mobile: { fontSize: 14, color: '#6b7280' },
  rolePill: { alignSelf: 'flex-start', backgroundColor: '#dcfce7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, marginTop: 2 },
  rolePillText: { fontSize: 12, color: '#16a34a', fontWeight: '600' },
  editBtn: { padding: 8, borderRadius: 20, backgroundColor: '#f0fdf4' },
  section: { backgroundColor: '#fff', marginTop: 16, marginHorizontal: 16, borderRadius: 12, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  menuIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  menuText: { flex: 1 },
  menuTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  menuSub: { fontSize: 12, color: '#9ca3af', marginTop: 1 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16, marginBottom: 32, paddingVertical: 16, borderRadius: 12, borderWidth: 1, borderColor: '#fecaca', gap: 8 },
  logoutText: { fontSize: 15, color: '#ef4444', fontWeight: '600' },
  // Modal
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 36 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#e5e7eb', alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 20 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#111827', marginBottom: 16 },
  saveBtn: { backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  cancelBtn: { paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  cancelBtnText: { color: '#6b7280', fontSize: 14 },
});

export default ProfileScreen;
