import React, { useEffect, useState, useCallback } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  LogOut,
  ChevronRight,
  Shield,
  MapPin,
  Trash2,
  Package,
  AlertTriangle,
  Wallet,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  ChefHat,
  CircleDot,
} from 'lucide-react-native';

import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { API_BASE } from '../../constants/api';
import {
  Colors,
  Spacing,
  FontSizes,
  Radius,
  Shadow,
} from '../../constants/theme';
import DeleteAccountModal from '../../components/DeleteAccountModal';

// ─── Helpers ───────────────────────────────────────────────────────────────────
const STATUS_META = {
  pending:          { label: 'Pending',      color: Colors.warning,  bg: Colors.warningBg,  Icon: Clock        },
  confirmed:        { label: 'Confirmed',    color: Colors.info,     bg: Colors.infoBg,     Icon: CheckCircle2 },
  preparing:        { label: 'Preparing',    color: '#8B5CF6',       bg: '#F5F3FF',         Icon: ChefHat      },
  out_for_delivery: { label: 'On the Way',   color: '#F59E0B',       bg: '#FFFBEB',         Icon: Truck        },
  delivered:        { label: 'Delivered',    color: Colors.success,  bg: Colors.successBg,  Icon: CheckCircle2 },
  cancelled:        { label: 'Cancelled',    color: Colors.error,    bg: Colors.errorBg,    Icon: XCircle      },
};

function getStatusMeta(status) {
  return STATUS_META[status] || { label: status, color: Colors.textSecondary, bg: Colors.borderLight, Icon: CircleDot };
}

function getInitials(name = '') {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatOrderId(id = '') {
  return '#' + id.slice(-8).toUpperCase();
}

// ─── Section Header ────────────────────────────────────────────────────────────
function SectionHeader({ title }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// ─── Order Card ────────────────────────────────────────────────────────────────
function OrderCard({ order, onPress }) {
  const { label, color, bg, Icon } = getStatusMeta(order.status);
  const itemCount = order.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0;
  return (
    <TouchableOpacity style={styles.orderCard} onPress={onPress} activeOpacity={0.82}>
      <View style={styles.orderCardTop}>
        <View style={styles.orderIdRow}>
          <Package size={14} color={Colors.primary} strokeWidth={2.2} />
          <Text style={styles.orderId}>{formatOrderId(order._id)}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: bg }]}>
          <Icon size={11} color={color} strokeWidth={2.5} />
          <Text style={[styles.statusText, { color }]}>{label}</Text>
        </View>
      </View>
      <Text style={styles.orderMeta}>
        {itemCount} item{itemCount !== 1 ? 's' : ''} · {formatDate(order.createdAt)}
      </Text>
      <View style={styles.orderCardBottom}>
        <Text style={styles.orderTotal}>₹{Number(order.totalAmount || 0).toFixed(2)}</Text>
        <ChevronRight size={16} color={Colors.textMuted} strokeWidth={2} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Address Card ──────────────────────────────────────────────────────────────
function AddressCard({ address, onDelete }) {
  return (
    <View style={styles.addressCard}>
      <View style={styles.addressLeft}>
        <View style={styles.addressIconWrap}>
          <MapPin size={16} color={Colors.primary} strokeWidth={2.2} />
        </View>
        <View style={styles.addressInfo}>
          {address.label ? (
            <View style={styles.addressLabelRow}>
              <Text style={styles.addressLabel}>{address.label}</Text>
              {address.isDefault && (
                <View style={styles.defaultBadge}>
                  <Text style={styles.defaultBadgeText}>Default</Text>
                </View>
              )}
            </View>
          ) : null}
          <Text style={styles.addressText} numberOfLines={2}>
            {[address.street, address.city, address.state, address.pincode]
              .filter(Boolean)
              .join(', ')}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.deleteAddressBtn}
        onPress={() =>
          Alert.alert('Delete Address', 'Remove this saved address?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => onDelete(address._id) },
          ])
        }
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Trash2 size={16} color={Colors.error} strokeWidth={2} />
      </TouchableOpacity>
    </View>
  );
}

// ─── Settings Row ──────────────────────────────────────────────────────────────
function SettingsRow({ icon: Icon, label, onPress, danger }) {
  return (
    <TouchableOpacity style={styles.settingsRow} onPress={onPress} activeOpacity={0.75}>
      <View style={[styles.settingsIconWrap, danger && styles.settingsIconWrapDanger]}>
        <Icon size={18} color={danger ? Colors.error : Colors.primary} strokeWidth={2.2} />
      </View>
      <Text style={[styles.settingsLabel, danger && styles.settingsLabelDanger]}>{label}</Text>
      <ChevronRight size={16} color={danger ? Colors.error : Colors.textMuted} strokeWidth={2} />
    </TouchableOpacity>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  const router = useRouter();
  const { user, token, logout, deleteAddress, isAuthenticated } = useAuthStore();
  const { items: cartItems } = useCartStore();

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoadingOrders(true);
    try {
      const res = await fetch(`${API_BASE}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data) ? data : (data.orders || []));
      }
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  }, [token]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  }, [fetchOrders]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  if (!isAuthenticated || !user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.notAuthContainer}>
          <Text style={styles.notAuthTitle}>You're not signed in</Text>
          <Text style={styles.notAuthSub}>Sign in to view your profile, orders and settings.</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/login')} activeOpacity={0.85}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const addresses = user.addresses || [];
  const recentOrders = orders.slice(0, 3);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Screen Title */}
        <View style={styles.screenHeader}>
          <Text style={styles.screenTitle}>My Profile</Text>
        </View>

        {/* User Card */}
        <View style={[styles.userCard, Shadow.md]}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{getInitials(user.name)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>{user.name || 'User'}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{user.email}</Text>
            {user.phone ? <Text style={styles.userPhone}>{user.phone}</Text> : null}
            <View style={styles.userMeta}>
              <View style={styles.roleBadge}>
                <Star size={10} color={Colors.primary} strokeWidth={2.5} />
                <Text style={styles.roleText}>{user.role === 'customer' ? 'Customer' : user.role}</Text>
              </View>
              {user.walletBalance !== undefined && (
                <View style={styles.walletPill}>
                  <Wallet size={11} color={Colors.success} strokeWidth={2.2} />
                  <Text style={styles.walletText}>₹{Number(user.walletBalance || 0).toFixed(0)}</Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Order History */}
        <SectionHeader title="Recent Orders" />
        {loadingOrders ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={Colors.primary} size="small" />
            <Text style={styles.loadingText}>Loading orders…</Text>
          </View>
        ) : recentOrders.length === 0 ? (
          <View style={styles.emptyBox}>
            <Package size={32} color={Colors.textMuted} strokeWidth={1.5} />
            <Text style={styles.emptyText}>No orders yet</Text>
          </View>
        ) : (
          <>
            {recentOrders.map((order) => (
              <OrderCard
                key={order._id}
                order={order}
                onPress={() => router.push(`/order/${order._id}`)}
              />
            ))}
            {orders.length > 3 && (
              <TouchableOpacity style={styles.viewAllBtn} onPress={() => router.push('/orders')} activeOpacity={0.8}>
                <Text style={styles.viewAllText}>View All Orders</Text>
                <ChevronRight size={14} color={Colors.primary} strokeWidth={2.5} />
              </TouchableOpacity>
            )}
          </>
        )}

        {/* Saved Addresses */}
        <SectionHeader title="Saved Addresses" />
        {addresses.length === 0 ? (
          <View style={styles.emptyBox}>
            <MapPin size={30} color={Colors.textMuted} strokeWidth={1.5} />
            <Text style={styles.emptyText}>No saved addresses</Text>
          </View>
        ) : (
          addresses.map((addr) => (
            <AddressCard key={addr._id} address={addr} onDelete={(id) => deleteAddress(id)} />
          ))
        )}

        {/* Settings */}
        <SectionHeader title="Settings" />
        <View style={[styles.settingsCard, Shadow.sm]}>
          <SettingsRow icon={Shield} label="Privacy Policy" onPress={() => router.push('/privacy-policy')} />
          <View style={styles.divider} />
          <SettingsRow icon={LogOut} label="Logout" onPress={handleLogout} />
          <View style={styles.divider} />
          <SettingsRow icon={AlertTriangle} label="Delete Account" onPress={() => setDeleteModalVisible(true)} danger />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <DeleteAccountModal visible={deleteModalVisible} onClose={() => setDeleteModalVisible(false)} />
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl'] },

  screenHeader: { paddingVertical: Spacing.lg },
  screenTitle: { fontSize: FontSizes['2xl'], fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },

  notAuthContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xl, gap: Spacing.md },
  notAuthTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
  notAuthSub: { fontSize: FontSizes.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  signInBtn: { marginTop: Spacing.md, backgroundColor: Colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.full },
  signInBtnText: { color: Colors.white, fontWeight: '700', fontSize: FontSizes.base },

  userCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Spacing.base, marginBottom: Spacing.lg },
  avatarCircle: { width: 68, height: 68, borderRadius: 34, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  avatarInitials: { fontSize: FontSizes['2xl'], fontWeight: '800', color: Colors.white, letterSpacing: 1 },
  userInfo: { flex: 1, gap: 3 },
  userName: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.3 },
  userEmail: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  userPhone: { fontSize: FontSizes.xs, color: Colors.textMuted },
  userMeta: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4, flexWrap: 'wrap' },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primaryBg, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full },
  roleText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.primary },
  walletPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.successBg, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full },
  walletText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.success },

  sectionHeader: { marginBottom: Spacing.sm, marginTop: Spacing.xs },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.2 },

  loadingBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl, backgroundColor: Colors.surface, borderRadius: Radius.lg, marginBottom: Spacing.sm },
  loadingText: { fontSize: FontSizes.sm, color: Colors.textMuted },
  emptyBox: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl, backgroundColor: Colors.surface, borderRadius: Radius.lg, marginBottom: Spacing.sm },
  emptyText: { fontSize: FontSizes.sm, color: Colors.textMuted, fontWeight: '600' },

  orderCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.base, marginBottom: Spacing.sm, ...Shadow.sm },
  orderCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  orderId: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.textPrimary, letterSpacing: 0.3 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full },
  statusText: { fontSize: FontSizes.xs, fontWeight: '700' },
  orderMeta: { fontSize: FontSizes.xs, color: Colors.textMuted, marginBottom: Spacing.sm },
  orderCardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderTotal: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary },

  viewAllBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: Spacing.sm, marginBottom: Spacing.sm },
  viewAllText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary },

  addressCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing.base, marginBottom: Spacing.sm, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', ...Shadow.sm },
  addressLeft: { flex: 1, flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  addressIconWrap: { width: 34, height: 34, borderRadius: Radius.md, backgroundColor: Colors.primaryBg, justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginTop: 2 },
  addressInfo: { flex: 1, gap: 3 },
  addressLabelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, flexWrap: 'wrap' },
  addressLabel: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary },
  defaultBadge: { backgroundColor: Colors.successBg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: Radius.full },
  defaultBadgeText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.success },
  addressText: { fontSize: FontSizes.sm, color: Colors.textSecondary, lineHeight: 18 },
  deleteAddressBtn: { paddingLeft: Spacing.sm, paddingTop: Spacing.xs },

  settingsCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: 'hidden', marginBottom: Spacing.sm },
  settingsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.base, gap: Spacing.md },
  settingsIconWrap: { width: 36, height: 36, borderRadius: Radius.md, backgroundColor: Colors.primaryBg, justifyContent: 'center', alignItems: 'center' },
  settingsIconWrapDanger: { backgroundColor: Colors.errorBg },
  settingsLabel: { flex: 1, fontSize: FontSizes.base, fontWeight: '600', color: Colors.textPrimary },
  settingsLabelDanger: { color: Colors.error },
  divider: { height: 1, backgroundColor: Colors.borderLight, marginLeft: Spacing.base + 36 + Spacing.md },

  bottomSpacer: { height: Spacing['2xl'] },
});
