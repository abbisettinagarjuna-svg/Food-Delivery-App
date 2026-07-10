import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BarChart2, Users, ShoppingBag, TrendingUp, CheckCircle, Clock, AlertCircle, LogOut } from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { API_BASE } from '../constants/api';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../constants/theme';

function StatCard({ icon, label, value, color }) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color, borderLeftWidth: 3 }]}>
      <View style={[styles.statIcon, { backgroundColor: `${color}20` }]}>{icon}</View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function WithdrawalRow({ req, onAction }) {
  return (
    <View style={styles.withdrawCard}>
      <View>
        <Text style={styles.withdrawName}>{req.riderName || 'Rider'}</Text>
        <Text style={styles.withdrawAmt}>₹{req.amount} withdrawal</Text>
        <Text style={styles.withdrawDate}>{new Date(req.createdAt).toLocaleDateString()}</Text>
      </View>
      <View style={styles.withdrawActions}>
        <TouchableOpacity style={[styles.actionBtn, styles.approveBtn]} onPress={() => onAction(req._id, 'approved')}>
          <Text style={styles.actionBtnText}>Approve</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.rejectBtn]} onPress={() => onAction(req._id, 'rejected')}>
          <Text style={styles.actionBtnText}>Reject</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function AdminScreen() {
  const { user, token, logout } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState({ orders: 0, users: 0, restaurants: 0, revenue: 0 });
  const [withdrawals, setWithdrawals] = useState([]);
  const [pendingKyc, setPendingKyc] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [statsRes, wdRes, kycRes] = await Promise.all([
          fetch(`${API_BASE}/admin/stats`, { headers }),
          fetch(`${API_BASE}/admin/withdrawals?status=pending`, { headers }),
          fetch(`${API_BASE}/admin/kyc?status=pending`, { headers }),
        ]);
        if (statsRes.ok) setStats(await statsRes.json());
        if (wdRes.ok) setWithdrawals(await wdRes.json());
        if (kycRes.ok) setPendingKyc(await kycRes.json());
      } catch (err) {
        console.error('Admin fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleWithdrawal = async (id, action) => {
    try {
      const res = await fetch(`${API_BASE}/admin/withdrawals/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: action }),
      });
      if (res.ok) setWithdrawals(prev => prev.filter(w => w._id !== id));
    } catch (err) {
      Alert.alert('Error', 'Action failed');
    }
  };

  const handleKyc = async (id, action) => {
    try {
      const res = await fetch(`${API_BASE}/admin/kyc/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: action }),
      });
      if (res.ok) setPendingKyc(prev => prev.filter(k => k._id !== id));
    } catch (err) {
      Alert.alert('Error', 'Action failed');
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const tabs = ['overview', 'withdrawals', 'kyc'];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Admin Panel</Text>
          <Text style={styles.headerSub}>Welcome, {user?.name?.split(' ')[0]}</Text>
        </View>
        <TouchableOpacity onPress={() => Alert.alert('Logout', 'Are you sure?', [{ text: 'Cancel' }, { text: 'Logout', onPress: () => { logout(); router.replace('/(auth)/login'); }, style: 'destructive' }])}>
          <LogOut size={22} color={Colors.error} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {tabs.map(tab => (
          <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.tabActive]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'overview' && (
          <View style={styles.statsGrid}>
            <StatCard icon={<ShoppingBag size={18} color={Colors.primary} />} label="Total Orders" value={stats.orders || 0} color={Colors.primary} />
            <StatCard icon={<Users size={18} color={Colors.info} />} label="Users" value={stats.users || 0} color={Colors.info} />
            <StatCard icon={<TrendingUp size={18} color={Colors.success} />} label="Revenue" value={`₹${stats.revenue || 0}`} color={Colors.success} />
            <StatCard icon={<BarChart2 size={18} color={Colors.warning} />} label="Restaurants" value={stats.restaurants || 0} color={Colors.warning} />
          </View>
        )}

        {activeTab === 'withdrawals' && (
          <View style={styles.listSection}>
            <Text style={styles.sectionTitle}>Pending Withdrawals ({withdrawals.length})</Text>
            {withdrawals.length === 0 ? (
              <View style={styles.empty}>
                <CheckCircle size={40} color={Colors.success} />
                <Text style={styles.emptyText}>All withdrawals handled!</Text>
              </View>
            ) : (
              withdrawals.map(w => <WithdrawalRow key={w._id} req={w} onAction={handleWithdrawal} />)
            )}
          </View>
        )}

        {activeTab === 'kyc' && (
          <View style={styles.listSection}>
            <Text style={styles.sectionTitle}>Pending KYC ({pendingKyc.length})</Text>
            {pendingKyc.length === 0 ? (
              <View style={styles.empty}>
                <CheckCircle size={40} color={Colors.success} />
                <Text style={styles.emptyText}>All KYC verified!</Text>
              </View>
            ) : (
              pendingKyc.map(k => (
                <View key={k._id} style={styles.kycCard}>
                  <Text style={styles.kycName}>{k.name}</Text>
                  <Text style={styles.kycDetail}>{k.documentType}: {k.documentNumber}</Text>
                  <View style={styles.withdrawActions}>
                    <TouchableOpacity style={[styles.actionBtn, styles.approveBtn]} onPress={() => handleKyc(k._id, 'approved')}>
                      <Text style={styles.actionBtnText}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, styles.rejectBtn]} onPress={() => handleKyc(k._id, 'rejected')}>
                      <Text style={styles.actionBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md },
  headerTitle: { fontSize: FontSizes['2xl'], fontWeight: '900', color: Colors.textPrimary },
  headerSub: { fontSize: FontSizes.sm, color: Colors.textMuted },
  tabsRow: { paddingHorizontal: Spacing.base, gap: 10, marginBottom: Spacing.base },
  tab: { paddingHorizontal: Spacing.base, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border },
  tabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textSecondary },
  tabTextActive: { color: Colors.white },
  content: { paddingHorizontal: Spacing.base, paddingBottom: 32, gap: 16 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  statCard: { width: '47%', backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.sm, gap: 8 },
  statIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  statValue: { fontSize: FontSizes.xl, fontWeight: '900', color: Colors.textPrimary },
  statLabel: { fontSize: FontSizes.xs, color: Colors.textMuted },
  listSection: { gap: Spacing.md },
  sectionTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary },
  withdrawCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...Shadow.sm },
  withdrawName: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary },
  withdrawAmt: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.primary },
  withdrawDate: { fontSize: FontSizes.xs, color: Colors.textMuted },
  withdrawActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.md },
  approveBtn: { backgroundColor: Colors.successBg },
  rejectBtn: { backgroundColor: Colors.errorBg },
  actionBtnText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.textPrimary },
  kycCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, gap: 8, ...Shadow.sm },
  kycName: { fontSize: FontSizes.base, fontWeight: '700', color: Colors.textPrimary },
  kycDetail: { fontSize: FontSizes.sm, color: Colors.textMuted },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyText: { fontSize: FontSizes.base, color: Colors.textMuted },
});
