import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  ChefHat,
  CircleDot,
  RotateCcw,
  MapPin,
  ChevronRight,
  ShoppingBag,
} from 'lucide-react-native';

import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { API_BASE } from '../../constants/api';
import { apiFetch } from '../../utils/apiFetch';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

// ─── Status Config ─────────────────────────────────────────────────────────────
const STATUS_META = {
  pending:          { label: 'Pending',      color: Colors.warning,  bg: Colors.warningBg,  Icon: Clock        },
  confirmed:        { label: 'Confirmed',    color: Colors.info,     bg: Colors.infoBg,     Icon: CheckCircle2 },
  preparing:        { label: 'Preparing',    color: '#8B5CF6',       bg: '#F5F3FF',         Icon: ChefHat      },
  out_for_delivery: { label: 'On the Way',   color: '#F59E0B',       bg: '#FFFBEB',         Icon: Truck        },
  delivered:        { label: 'Delivered',    color: Colors.success,  bg: Colors.successBg,  Icon: CheckCircle2 },
  cancelled:        { label: 'Cancelled',    color: Colors.error,    bg: Colors.errorBg,    Icon: XCircle      },
};

function getStatusMeta(status) {
  return (
    STATUS_META[status] || {
      label: status || 'Unknown',
      color: Colors.textSecondary,
      bg: Colors.borderLight,
      Icon: CircleDot,
    }
  );
}

const NON_FINAL_STATUSES = ['pending', 'confirmed', 'preparing', 'out_for_delivery'];

function formatOrderId(id = '') {
  return '#' + id.slice(-8).toUpperCase();
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ─── Order Card ────────────────────────────────────────────────────────────────
function OrderCard({ order, onTrack, onReorder }) {
  const { label, color, bg, Icon } = getStatusMeta(order.status);
  const itemCount = order.items?.reduce((s, i) => s + (i.quantity || 1), 0) || 0;
  const isTrackable = NON_FINAL_STATUSES.includes(order.status);
  const isDelivered = order.status === 'delivered';

  const restaurantName =
    order.restaurantId?.name ||
    order.restaurantName ||
    order.items?.[0]?.restaurantName ||
    'Restaurant';

  return (
    <View style={[styles.card, Shadow.sm]}>
      {/* Top row */}
      <View style={styles.cardTop}>
        <View style={styles.orderIdRow}>
          <Package size={14} color={Colors.primary} strokeWidth={2.2} />
          <Text style={styles.orderId}>{formatOrderId(order._id)}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: bg }]}>
          <Icon size={11} color={color} strokeWidth={2.5} />
          <Text style={[styles.statusText, { color }]}>{label}</Text>
        </View>
      </View>

      {/* Restaurant */}
      <View style={styles.restaurantRow}>
        <ChefHat size={13} color={Colors.textMuted} strokeWidth={2} />
        <Text style={styles.restaurantName} numberOfLines={1}>{restaurantName}</Text>
      </View>

      {/* Items preview */}
      {order.items && order.items.length > 0 && (
        <Text style={styles.itemsPreview} numberOfLines={1}>
          {order.items
            .slice(0, 3)
            .map((i) => `${i.quantity || 1}× ${i.name}`)
            .join(', ')}
          {order.items.length > 3 ? ` +${order.items.length - 3} more` : ''}
        </Text>
      )}

      {/* Divider */}
      <View style={styles.divider} />

      {/* Bottom row */}
      <View style={styles.cardBottom}>
        <View>
          <Text style={styles.totalLabel}>{itemCount} item{itemCount !== 1 ? 's' : ''}</Text>
          <Text style={styles.totalAmount}>₹{Number(order.totalAmount || 0).toFixed(2)}</Text>
          <Text style={styles.dateText}>{formatDate(order.createdAt)}</Text>
        </View>

        <View style={styles.actionsCol}>
          {isTrackable && (
            <TouchableOpacity style={styles.trackBtn} onPress={onTrack} activeOpacity={0.85}>
              <MapPin size={13} color={Colors.white} strokeWidth={2.5} />
              <Text style={styles.trackBtnText}>Track Order</Text>
            </TouchableOpacity>
          )}
          {isDelivered && (
            <TouchableOpacity style={styles.reorderBtn} onPress={onReorder} activeOpacity={0.85}>
              <RotateCcw size={13} color={Colors.primary} strokeWidth={2.5} />
              <Text style={styles.reorderBtnText}>Reorder</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ─── Empty State ───────────────────────────────────────────────────────────────
function EmptyOrders({ onBrowse }) {
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrap}>
        <ShoppingBag size={52} color={Colors.primary} strokeWidth={1.5} />
      </View>
      <Text style={styles.emptyTitle}>No orders yet</Text>
      <Text style={styles.emptySub}>Your order history will appear here once you place your first order.</Text>
      <TouchableOpacity style={styles.browseBtn} onPress={onBrowse} activeOpacity={0.85}>
        <Text style={styles.browseBtnText}>Browse Restaurants</Text>
        <ChevronRight size={16} color={Colors.white} strokeWidth={2.5} />
      </TouchableOpacity>
    </View>
  );
}

// ─── Login Prompt ──────────────────────────────────────────────────────────────
function LoginPrompt({ onLogin }) {
  return (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrap}>
        <Package size={52} color={Colors.primary} strokeWidth={1.5} />
      </View>
      <Text style={styles.emptyTitle}>Sign in to view orders</Text>
      <Text style={styles.emptySub}>Log in to your account to see your order history and track live orders.</Text>
      <TouchableOpacity style={styles.browseBtn} onPress={onLogin} activeOpacity={0.85}>
        <Text style={styles.browseBtnText}>Sign In</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────────────────
export default function OrdersScreen() {
  const router = useRouter();
  const { user, token, isAuthenticated } = useAuthStore();
  const { addItem, restaurant: cartRestaurant, clearCart } = useCartStore();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`${API_BASE}/orders`);
      if (!res.ok) throw new Error('Failed to load orders');
      const data = await res.json();
      const list = Array.isArray(data) ? data : (data.orders || []);
      // Sort newest first
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setOrders(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (isAuthenticated) fetchOrders();
  }, [isAuthenticated, fetchOrders]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  }, [fetchOrders]);

  const handleReorder = useCallback(
    async (order) => {
      // If cart has items from a different restaurant, warn user
      if (
        cartRestaurant &&
        order.items?.[0]?.restaurantId &&
        String(cartRestaurant._id) !== String(order.items[0].restaurantId)
      ) {
        // Just navigate to that restaurant
        if (order.restaurantId?._id || order.items?.[0]?.restaurantId) {
          const rid = order.restaurantId?._id || order.items[0].restaurantId;
          router.push(`/restaurant/${rid}`);
        }
        return;
      }
      // Navigate to cart/restaurant
      if (order.restaurantId?._id || order.items?.[0]?.restaurantId) {
        const rid = order.restaurantId?._id || order.items[0].restaurantId;
        router.push(`/restaurant/${rid}`);
      }
    },
    [cartRestaurant, router]
  );

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Orders</Text>
        </View>
        <LoginPrompt onLogin={() => router.push('/login')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Orders</Text>
        {orders.length > 0 && (
          <Text style={styles.headerCount}>{orders.length} order{orders.length !== 1 ? 's' : ''}</Text>
        )}
      </View>

      {loading && orders.length === 0 ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>Loading your orders…</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchOrders}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <OrderCard
              order={item}
              onTrack={() => router.push(`/order/${item._id}`)}
              onReorder={() => handleReorder(item)}
            />
          )}
          contentContainerStyle={orders.length === 0 ? styles.flatListEmpty : styles.flatListContent}
          ListEmptyComponent={<EmptyOrders onBrowse={() => router.push('/(customer)/home')} />}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  headerTitle: { fontSize: FontSizes['2xl'], fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  headerCount: { fontSize: FontSizes.sm, fontWeight: '600', color: Colors.textMuted },

  flatListContent: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing['4xl'] },
  flatListEmpty: { flex: 1 },

  // Loading
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md },
  loadingText: { fontSize: FontSizes.sm, color: Colors.textMuted, fontWeight: '600' },

  // Error
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md, padding: Spacing.xl },
  errorText: { fontSize: FontSizes.base, color: Colors.error, textAlign: 'center', fontWeight: '600' },
  retryBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.full },
  retryBtnText: { color: Colors.white, fontWeight: '700', fontSize: FontSizes.base },

  // Card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  orderIdRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orderId: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.textPrimary, letterSpacing: 0.5 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: Radius.full },
  statusText: { fontSize: FontSizes.xs, fontWeight: '700' },

  restaurantRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  restaurantName: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
  itemsPreview: { fontSize: FontSizes.xs, color: Colors.textSecondary, lineHeight: 16, marginBottom: Spacing.sm },

  divider: { height: 1, backgroundColor: Colors.borderLight, marginVertical: Spacing.sm },

  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  totalLabel: { fontSize: FontSizes.xs, color: Colors.textMuted, marginBottom: 2 },
  totalAmount: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },
  dateText: { fontSize: FontSizes.xs, color: Colors.textMuted, marginTop: 2 },

  actionsCol: { gap: Spacing.xs },
  trackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    ...Shadow.sm,
  },
  trackBtnText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.white },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryBg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  reorderBtnText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.primary },

  // Empty
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing['2xl'], gap: Spacing.md },
  emptyIconWrap: { width: 96, height: 96, borderRadius: 48, backgroundColor: Colors.primaryBg, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.sm },
  emptyTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
  emptySub: { fontSize: FontSizes.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  browseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.full,
    marginTop: Spacing.sm,
    ...Shadow.md,
  },
  browseBtnText: { color: Colors.white, fontWeight: '700', fontSize: FontSizes.base },
});
