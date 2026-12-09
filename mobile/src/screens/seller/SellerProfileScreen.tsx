import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  Linking,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useAuth } from '@/context/AuthContext';
import { fetchSellerDashboard } from '@/api/livestock';

function initials(name?: string | null): string {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
}

type Stats = { listings: number; leads: number; rating: number | null; ratingCount: number };

const SellerProfileScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadStats = useCallback(async () => {
    const r = await fetchSellerDashboard();
    if (r.ok && r.data.success) {
      const d = r.data.data;
      setStats({
        listings: d.listings?.length ?? 0,
        leads: d.leads?.length ?? 0,
        rating: d.rating?.avg ?? null,
        ratingCount: d.rating?.count ?? 0,
      });
    }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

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
      id: 'tips',
      title: 'Listing Tips',
      subtitle: 'How to get more buyer enquiries',
      icon: 'lightbulb-outline',
      color: '#f59e0b',
      onPress: () => Alert.alert(
        'Listing Tips',
        '• Add clear photos of the animal\n• Include accurate age, weight, and health info\n• Set a fair market price\n• Respond to buyer enquiries quickly\n• Keep your contact details up to date',
      ),
    },
    {
      id: 'safety',
      title: 'Seller Safety',
      subtitle: 'Protect yourself from fraud',
      icon: 'security',
      color: '#16a34a',
      onPress: () => Alert.alert(
        'Seller Safety',
        '• Meet buyers in person before handing over the animal\n• Collect full payment before transferring ownership\n• Keep transaction records\n• Report suspicious buyers via the app',
      ),
    },
    {
      id: 'help',
      title: 'Help & Support',
      subtitle: 'Reach our seller team',
      icon: 'help-outline',
      color: '#8b5cf6',
      onPress: () => Linking.openURL('mailto:sellers@kisaanmela.com'),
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
              <Icon name="store" size={12} color="#d97706" />
              <Text style={styles.rolePillText}>Seller</Text>
            </View>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          {stats ? (
            <>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.listings}</Text>
                <Text style={styles.statLabel}>Listings</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{stats.leads}</Text>
                <Text style={styles.statLabel}>Enquiries</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statNum}>
                  {stats.rating !== null ? stats.rating.toFixed(1) : '—'}
                </Text>
                <Text style={styles.statLabel}>
                  {stats.ratingCount > 0 ? `Rating (${stats.ratingCount})` : 'No reviews'}
                </Text>
              </View>
            </>
          ) : (
            <ActivityIndicator color="#16a34a" style={{ flex: 1 }} />
          )}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  headerTitle: { fontSize: 22, fontWeight: '700', color: '#111827' },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 20, marginTop: 12, gap: 16 },
  avatarCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#d97706', justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 22, fontWeight: '700', color: '#fff' },
  profileInfo: { flex: 1, gap: 4 },
  name: { fontSize: 18, fontWeight: '700', color: '#111827' },
  mobile: { fontSize: 14, color: '#6b7280' },
  rolePill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, marginTop: 2, gap: 4 },
  rolePillText: { fontSize: 12, color: '#d97706', fontWeight: '600' },
  statsRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginTop: 2, paddingVertical: 20, minHeight: 70 },
  statBox: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 4 },
  statLabel: { fontSize: 12, color: '#6b7280', textAlign: 'center' },
  statDivider: { width: 1, height: 36, backgroundColor: '#e5e7eb' },
  section: { backgroundColor: '#fff', marginTop: 16, marginHorizontal: 16, borderRadius: 12, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  menuIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  menuText: { flex: 1 },
  menuTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  menuSub: { fontSize: 12, color: '#9ca3af', marginTop: 1 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', marginHorizontal: 16, marginTop: 16, marginBottom: 32, paddingVertical: 16, borderRadius: 12, borderWidth: 1, borderColor: '#fecaca', gap: 8 },
  logoutText: { fontSize: 15, color: '#ef4444', fontWeight: '600' },
});

export default SellerProfileScreen;
