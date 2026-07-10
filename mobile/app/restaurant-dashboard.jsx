// ─────────────────────────────────────────────────────────────────────────────
// app/restaurant-dashboard.jsx  —  Restaurant Partner Dashboard
// Tabbed order management: Incoming → Preparing → Ready
// Kitchen toggle · Order count stats · Status progression actions
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Animated,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ClipboardList,
  Flame,
  CheckCircle,
  Clock,
  Package,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  User,
  Utensils,
  TrendingUp,
  ShoppingBag,
  DollarSign,
  Power,
  Bell,
} from 'lucide-react-native';

import { useAuthStore } from '../store/authStore';
import { API_BASE } from '../constants/api';
import {
  Colors,
  Spacing,
  FontSizes,
  Radius,
  Shadow,
} from '../constants/theme';

// ─── Tab definitions ──────────────────────────────────────────────────────────
const TABS = [
  {
    key:    'pending',
    label:  'Incoming',
    icon:   Bell,
    color:  Colors.warning,
    bg:     Colors.warningBg,
    nextStatus: 'confirmed',
    nextLabel:  'Confirm',
    emptyText: 'No incoming orders right now',
  },
  {
    key:    'confirmed',
    label:  'Preparing',
    icon:   Flame,
    color:  Colors.primary,
    bg:     Colors.primaryBg,
    nextStatus: 'preparing',
    nextLabel:  'Start Preparing',
    emptyText: 'No orders being prepared',
  },
  {
    key:    'preparing',
    label:  'Ready',
    icon:   CheckCircle,
    color:  Colors.success,
    bg:     Colors.successBg,
    nextStatus: 'ready',
    nextLabel:  'Mark Ready',
    emptyText: 'No orders ready for pickup',
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatCurrency(val) {
  return `₹${Number(val || 0).toFixed(0)}`;
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 60000);
  if (diff < 1)  return 'just now';
  if (diff === 1) return '1 min ago';
  if (diff < 60)  return `${diff} mins ago`;
  const hrs = Math.floor(diff / 60);
  return `${hrs}h ${diff % 60}m ago`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, accent, small }) {
  return (
    <View style={[styles.statCard, small && styles.statCardSmall, { borderTopColor: accent }]}>
      <View style={[styles.statIconWrap, { backgroundColor: accent + '18' }]}>
        <Icon size={small ? 14 : 16} color={accent} strokeWidth={2.5} />
      </View>
      <Text style={[styles.statValue, small && styles.statValueSmall]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function KitchenToggle({ isOpen, onToggle, loading, restaurantName }) {
  return (
    <View style={[styles.kitchenCard, isOpen ? styles.kitchenOpen : styles.kitchenClosed]}>
      <View style={styles.kitchenLeft}>
        <View style={[styles.kitchenIcon, { backgroundColor: isOpen ? Colors.successBg : Colors.errorBg }]}>
          <Power size={18} color={isOpen ? Colors.success : Colors.error} strokeWidth={2.5} />
        </View>
        <View>
          <Text style={[styles.kitchenStatus, { color: isOpen ? Colors.success : Colors.error }]}>
            Kitchen {isOpen ? 'Open' : 'Closed'}
          </Text>
          <Text style={styles.kitchenSub}>
            {isOpen ? 'Accepting new orders' : 'Not accepting orders'}
          </Text>
        </View>
      </View>
      {loading
        ? <ActivityIndicator size="small" color={Colors.primary} />
        : (
          <Switch
            value={isOpen}
            onValueChange={onToggle}
            trackColor={{ false: Colors.border, true: Colors.success + '60' }}
            thumbColor={isOpen ? Colors.success : Colors.textMuted}
            ios_backgroundColor={Colors.border}
          />
        )
      }
    </View>
  );
}

function TabBar({ activeTab, tabs, counts, onSelect }) {
  return (
    <View style={styles.tabBar}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const count    = counts[tab.key] ?? 0;
        const { icon: Icon } = tab;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, isActive && [styles.tabActive, { borderBottomColor: tab.color }]]}
            onPress={() => onSelect(tab.key)}
            activeOpacity={0.7}
          >
            <View style={styles.tabContent}>
              <Icon size={15} color={isActive ? tab.color : Colors.textMuted} strokeWidth={2.5} />
              <Text style={[styles.tabLabel, isActive && { color: tab.color }]}>{tab.label}</Text>
              {count > 0 && (
                <View style={[styles.tabBadge, { backgroundColor: tab.color }]}>
                  <Text style={styles.tabBadgeText}>{count > 99 ? '99+' : count}</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function OrderItemLine({ item }) {
  return (
    <View style={styles.itemLine}>
      <View style={styles.itemQtyBox}>
        <Text style={styles.itemQty}>{item.quantity ?? 1}×</Text>
      </View>
      <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
      <Text style={styles.itemPrice}>{formatCurrency((item.price ?? 0) * (item.quantity ?? 1))}</Text>
    </View>
  );
}

function OrderCard({ order, tabDef, onUpdateStatus, updatingId }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const pressIn  = () => Animated.spring(scaleAnim, { toValue: 0.98, useNativeDriver: true }).start();
  const pressOut = () => Animated.spring(scaleAnim, { toValue: 1,    useNativeDriver: true }).start();

  const isUpdating = updatingId === order._id;
  const totalItems = (order.items ?? []).reduce((s, i) => s + (i.quantity ?? 1), 0);

  return (
    <Animated.View style={[styles.orderCard, { transform: [{ scale: scaleAnim }] }]}>
      {/* ── Card header ── */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          {/* Status dot */}
          <View style={[styles.statusPip, { backgroundColor: tabDef.color }]} />
          <View>
            <Text style={styles.orderId}>
              Order #{String(order._id ?? '').slice(-6).toUpperCase()}
            </Text>
            <Text style={styles.orderTime}>{timeAgo(order.createdAt)}</Text>
          </View>
        </View>
        <View style={[styles.totalBadge, { backgroundColor: tabDef.bg }]}>
          <Text style={[styles.totalBadgeText, { color: tabDef.color }]}>
            {formatCurrency(order.total)}
          </Text>
        </View>
      </View>

      {/* ── Customer info ── */}
      <View style={styles.customerRow}>
        <User size={13} color={Colors.textMuted} strokeWidth={2} />
        <Text style={styles.customerName}>
          {order.customer?.name ?? order.customerName ?? 'Customer'}
        </Text>
        <Text style={styles.itemCountText}>· {totalItems} item{totalItems !== 1 ? 's' : ''}</Text>
      </View>

      {/* ── Items list ── */}
      <View style={styles.itemsContainer}>
        {(order.items ?? []).map((item, idx) => (
          <OrderItemLine key={item._id ?? idx} item={item} />
        ))}
      </View>

      {/* ── Special instructions ── */}
      {order.specialInstructions && (
        <View style={styles.instructionsBox}>
          <Text style={styles.instructionsLabel}>📝 Note</Text>
          <Text style={styles.instructionsText}>{order.specialInstructions}</Text>
        </View>
      )}

      {/* ── Action button ── */}
      {tabDef.nextStatus && (
        <TouchableOpacity
          style={[
            styles.actionBtn,
            { backgroundColor: tabDef.color },
            isUpdating && styles.actionBtnDisabled,
          ]}
          onPress={() => onUpdateStatus(order._id, tabDef.nextStatus)}
          onPressIn={pressIn}
          onPressOut={pressOut}
          disabled={isUpdating}
          activeOpacity={0.85}
        >
          {isUpdating
            ? <ActivityIndicator size="small" color={Colors.white} />
            : (
              <>
                <tabDef.icon size={16} color={Colors.white} strokeWidth={2.5} />
                <Text style={styles.actionBtnText}>{tabDef.nextLabel}</Text>
                <ChevronRight size={16} color={Colors.white} strokeWidth={2.5} />
              </>
            )
          }
        </TouchableOpacity>
      )}
    </Animated.View>
  );
}

function EmptyTabState({ tab }) {
  const { icon: Icon } = tab;
  return (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIconWrap, { backgroundColor: tab.bg }]}>
        <Icon size={32} color={tab.color} strokeWidth={1.5} />
      </View>
      <Text style={styles.emptyTitle}>{tab.emptyText}</Text>
      <Text style={styles.emptySub}>Pull down to refresh</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function RestaurantDashboard() {
  const { token, user } = useAuthStore();

  const [orders,        setOrders]        = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [error,         setError]         = useState(null);
  const [activeTab,     setActiveTab]     = useState('pending');
  const [isKitchenOpen, setIsKitchenOpen] = useState(true);
  const [kitchenLoading, setKitchenLoading] = useState(false);
  const [updatingId,    setUpdatingId]    = useState(null); // order being updated

  // ── Fetch orders ───────────────────────────────────────────────────────────
  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/restaurant-partner/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Error ${res.status}`);
      }
      const data = await res.json();
      // Handle { orders: [] } or []
      const list = Array.isArray(data) ? data : data.orders ?? [];
      setOrders(list);

      // Sync kitchen status if returned
      if (data.isOpen !== undefined) setIsKitchenOpen(data.isOpen);
    } catch (err) {
      console.error('[RestaurantDashboard] fetchOrders error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrders();
    // Auto-refresh every 20 seconds
    const interval = setInterval(() => fetchOrders(true), 20000);
    return () => clearInterval(interval);
  }, []);

  // ── Kitchen toggle ─────────────────────────────────────────────────────────
  const handleKitchenToggle = useCallback(async (value) => {
    setKitchenLoading(true);
    try {
      const res = await fetch(`${API_BASE}/restaurant-partner/status`, {
        method:  'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({ isOpen: value }),
      });
      if (!res.ok) throw new Error('Failed to update kitchen status');
      setIsKitchenOpen(value);
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setKitchenLoading(false);
    }
  }, [token]);

  // ── Update order status ────────────────────────────────────────────────────
  const handleUpdateStatus = useCallback(async (orderId, newStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`${API_BASE}/restaurant-partner/orders/${orderId}/status`, {
        method:  'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? 'Failed to update status');

      // Update local state optimistically
      setOrders((prev) =>
        prev.map((o) => o._id === orderId ? { ...o, status: newStatus } : o)
      );
    } catch (err) {
      Alert.alert('Error', err.message ?? 'Could not update order status.');
      fetchOrders(true);
    } finally {
      setUpdatingId(null);
    }
  }, [token, fetchOrders]);

  // ── Pull to refresh ────────────────────────────────────────────────────────
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrders(true);
  }, [fetchOrders]);

  // ── Filtered orders per tab ────────────────────────────────────────────────
  // pending tab shows 'pending' status
  // confirmed tab shows 'confirmed' status
  // preparing tab shows 'preparing' status
  // Also show out_for_delivery / ready as "ready" if backend uses those
  const filterOrders = (tabKey) => {
    const statusMap = {
      pending:   ['pending'],
      confirmed: ['confirmed'],
      preparing: ['preparing', 'ready'],
    };
    const valid = statusMap[tabKey] ?? [tabKey];
    return orders.filter((o) => valid.includes(o.status));
  };

  const counts = {
    pending:   filterOrders('pending').length,
    confirmed: filterOrders('confirmed').length,
    preparing: filterOrders('preparing').length,
  };

  const todayOrders = orders.filter((o) => {
    const d = new Date(o.createdAt);
    const n = new Date();
    return d.toDateString() === n.toDateString();
  });

  const todayRevenue = todayOrders.reduce((s, o) => s + (o.total ?? 0), 0);
  const restaurantName = user?.restaurantName ?? user?.name ?? 'My Restaurant';

  const currentTabDef  = TABS.find((t) => t.key === activeTab) ?? TABS[0];
  const displayOrders  = filterOrders(activeTab);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Fixed header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconWrap}>
            <Utensils size={18} color={Colors.primary} strokeWidth={2.5} />
          </View>
          <View>
            <Text style={styles.headerTitle} numberOfLines={1}>{restaurantName}</Text>
            <Text style={styles.headerSub}>Restaurant Dashboard</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.refreshIconBtn}
          onPress={() => fetchOrders(true)}
          activeOpacity={0.7}
        >
          <RefreshCw size={17} color={Colors.textSecondary} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={displayOrders}
        keyExtractor={(item) => String(item._id)}
        renderItem={({ item }) => (
          <OrderCard
            order={item}
            tabDef={currentTabDef}
            onUpdateStatus={handleUpdateStatus}
            updatingId={updatingId}
          />
        )}
        ListHeaderComponent={
          <>
            {/* ── Stats row ── */}
            <View style={styles.statsRow}>
              <StatCard
                icon={ShoppingBag}
                label="Today"
                value={String(todayOrders.length)}
                accent={Colors.primary}
              />
              <StatCard
                icon={DollarSign}
                label="Revenue"
                value={formatCurrency(todayRevenue)}
                accent={Colors.success}
              />
              <StatCard
                icon={TrendingUp}
                label="Active"
                value={String(orders.filter(o => !['delivered', 'cancelled', 'ready'].includes(o.status)).length)}
                accent={Colors.warning}
              />
            </View>

            {/* ── Kitchen toggle ── */}
            <KitchenToggle
              isOpen={isKitchenOpen}
              onToggle={handleKitchenToggle}
              loading={kitchenLoading}
              restaurantName={restaurantName}
            />

            {/* ── Tab bar ── */}
            <TabBar
              activeTab={activeTab}
              tabs={TABS}
              counts={counts}
              onSelect={setActiveTab}
            />

            {/* ── Loading indicator (silent refresh) ── */}
            {loading && !refreshing && (
              <View style={styles.silentLoading}>
                <ActivityIndicator size="small" color={Colors.primary} />
              </View>
            )}

            {/* ── Error banner ── */}
            {error && (
              <View style={styles.errorBanner}>
                <AlertCircle size={16} color={Colors.error} strokeWidth={2} />
                <Text style={styles.errorText} numberOfLines={2}>{error}</Text>
                <TouchableOpacity onPress={() => fetchOrders()} style={styles.errorRetry}>
                  <Text style={styles.errorRetryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          !loading && !error
            ? <EmptyTabState tab={currentTabDef} />
            : null
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex:            1,
    backgroundColor: Colors.background,
  },

  // Fixed header
  header: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical:   Spacing.md,
    backgroundColor:   Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    ...Shadow.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.sm,
    flex:          1,
  },
  headerIconWrap: {
    width:           40,
    height:          40,
    borderRadius:    Radius.md,
    backgroundColor: Colors.primaryBg,
    justifyContent:  'center',
    alignItems:      'center',
  },
  headerTitle: {
    fontSize:   FontSizes.md,
    fontWeight: '800',
    color:      Colors.textPrimary,
    maxWidth:   220,
  },
  headerSub: {
    fontSize: FontSizes.xs,
    color:    Colors.textMuted,
    marginTop: 1,
  },
  refreshIconBtn: {
    width:          36,
    height:         36,
    borderRadius:   Radius.md,
    backgroundColor: Colors.borderLight,
    justifyContent: 'center',
    alignItems:     'center',
  },

  listContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom:     Spacing['2xl'],
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    gap:           Spacing.sm,
    paddingTop:    Spacing.md,
    marginBottom:  Spacing.md,
  },
  statCard: {
    flex:            1,
    backgroundColor: Colors.surface,
    borderRadius:    Radius.lg,
    padding:         Spacing.md,
    alignItems:      'center',
    gap:             3,
    borderTopWidth:  3,
    ...Shadow.sm,
  },
  statCardSmall: {
    padding: Spacing.sm,
  },
  statIconWrap: {
    width:           30,
    height:          30,
    borderRadius:    Radius.sm,
    justifyContent:  'center',
    alignItems:      'center',
    marginBottom:    2,
  },
  statValue: {
    fontSize:   FontSizes.lg,
    fontWeight: '800',
    color:      Colors.textPrimary,
  },
  statValueSmall: {
    fontSize: FontSizes.base,
  },
  statLabel: {
    fontSize: FontSizes.xs,
    color:    Colors.textMuted,
  },

  // Kitchen toggle
  kitchenCard: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    borderRadius:      Radius.lg,
    padding:           Spacing.base,
    marginBottom:      Spacing.md,
    borderWidth:       1,
    ...Shadow.sm,
  },
  kitchenOpen: {
    backgroundColor: Colors.successBg,
    borderColor:     Colors.success + '40',
  },
  kitchenClosed: {
    backgroundColor: Colors.surface,
    borderColor:     Colors.border,
  },
  kitchenLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.sm,
    flex:          1,
  },
  kitchenIcon: {
    width:          36,
    height:         36,
    borderRadius:   Radius.md,
    justifyContent: 'center',
    alignItems:     'center',
  },
  kitchenStatus: {
    fontSize:   FontSizes.base,
    fontWeight: '700',
  },
  kitchenSub: {
    fontSize:  FontSizes.xs,
    color:     Colors.textMuted,
    marginTop: 2,
  },

  // Tab bar
  tabBar: {
    flexDirection:     'row',
    backgroundColor:   Colors.surface,
    borderRadius:      Radius.lg,
    marginBottom:      Spacing.md,
    ...Shadow.sm,
    overflow:          'hidden',
  },
  tab: {
    flex:              1,
    paddingVertical:   Spacing.md,
    alignItems:        'center',
    borderBottomWidth: 2,
    borderBottomColor: Colors.transparent,
  },
  tabActive: {
    borderBottomWidth: 3,
  },
  tabContent: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           5,
  },
  tabLabel: {
    fontSize:   FontSizes.sm,
    fontWeight: '700',
    color:      Colors.textMuted,
  },
  tabBadge: {
    minWidth:          18,
    height:            18,
    borderRadius:      9,
    justifyContent:    'center',
    alignItems:        'center',
    paddingHorizontal: 4,
  },
  tabBadgeText: {
    color:      Colors.white,
    fontSize:   9,
    fontWeight: '800',
  },

  // Silent loading
  silentLoading: {
    alignItems:    'center',
    paddingBottom: Spacing.sm,
  },

  // Error banner
  errorBanner: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               Spacing.sm,
    backgroundColor:   Colors.errorBg,
    borderRadius:      Radius.md,
    padding:           Spacing.sm,
    marginBottom:      Spacing.md,
    borderLeftWidth:   3,
    borderLeftColor:   Colors.error,
  },
  errorText: {
    flex:      1,
    fontSize:  FontSizes.sm,
    color:     Colors.error,
  },
  errorRetry: {
    paddingHorizontal: Spacing.sm,
    paddingVertical:   Spacing.xs,
    backgroundColor:   Colors.error,
    borderRadius:      Radius.sm,
  },
  errorRetryText: {
    color:      Colors.white,
    fontSize:   FontSizes.xs,
    fontWeight: '700',
  },

  // Order card
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius:    Radius.lg,
    padding:         Spacing.base,
    marginBottom:    Spacing.md,
    ...Shadow.md,
  },
  cardHeader: {
    flexDirection:   'row',
    alignItems:      'flex-start',
    justifyContent:  'space-between',
    marginBottom:    Spacing.sm,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.sm,
    flex:          1,
  },
  statusPip: {
    width:        10,
    height:       10,
    borderRadius: 5,
    flexShrink:   0,
    marginTop:    3,
  },
  orderId: {
    fontSize:   FontSizes.base,
    fontWeight: '800',
    color:      Colors.textPrimary,
  },
  orderTime: {
    fontSize:  FontSizes.xs,
    color:     Colors.textMuted,
    marginTop: 2,
  },
  totalBadge: {
    paddingVertical:   4,
    paddingHorizontal: 10,
    borderRadius:      Radius.full,
  },
  totalBadgeText: {
    fontSize:   FontSizes.sm,
    fontWeight: '800',
  },

  // Customer
  customerRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            5,
    marginBottom:   Spacing.sm,
  },
  customerName: {
    fontSize:   FontSizes.sm,
    fontWeight: '600',
    color:      Colors.textSecondary,
  },
  itemCountText: {
    fontSize: FontSizes.sm,
    color:    Colors.textMuted,
  },

  // Items
  itemsContainer: {
    backgroundColor: Colors.background,
    borderRadius:    Radius.md,
    padding:         Spacing.sm,
    marginBottom:    Spacing.sm,
  },
  itemLine: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             Spacing.sm,
    paddingVertical: 4,
  },
  itemQtyBox: {
    width:          28,
    justifyContent: 'center',
    alignItems:     'flex-start',
  },
  itemQty: {
    fontSize:   FontSizes.sm,
    fontWeight: '700',
    color:      Colors.primary,
  },
  itemName: {
    flex:       1,
    fontSize:   FontSizes.sm,
    color:      Colors.textPrimary,
    fontWeight: '500',
  },
  itemPrice: {
    fontSize:   FontSizes.sm,
    fontWeight: '600',
    color:      Colors.textSecondary,
  },

  // Special instructions
  instructionsBox: {
    backgroundColor: Colors.warningBg,
    borderRadius:    Radius.md,
    padding:         Spacing.sm,
    marginBottom:    Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Colors.warning,
  },
  instructionsLabel: {
    fontSize:   FontSizes.xs,
    fontWeight: '700',
    color:      Colors.warning,
    marginBottom: 3,
  },
  instructionsText: {
    fontSize:  FontSizes.sm,
    color:     Colors.textSecondary,
    lineHeight: 18,
  },

  // Action button
  actionBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    gap:               Spacing.xs,
    borderRadius:      Radius.md,
    paddingVertical:   Spacing.md,
    marginTop:         Spacing.xs,
  },
  actionBtnDisabled: {
    opacity: 0.6,
  },
  actionBtnText: {
    color:      Colors.white,
    fontSize:   FontSizes.base,
    fontWeight: '800',
  },

  // Empty state
  emptyState: {
    alignItems:        'center',
    paddingVertical:   Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
    gap:               Spacing.sm,
  },
  emptyIconWrap: {
    width:          72,
    height:         72,
    borderRadius:   36,
    justifyContent: 'center',
    alignItems:     'center',
    marginBottom:   Spacing.sm,
  },
  emptyTitle: {
    fontSize:   FontSizes.md,
    fontWeight: '700',
    color:      Colors.textPrimary,
    textAlign:  'center',
  },
  emptySub: {
    fontSize:  FontSizes.sm,
    color:     Colors.textMuted,
    textAlign: 'center',
  },
});
