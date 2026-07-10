import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, Switch, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Package, CheckCircle, Clock, Bike, DollarSign, ToggleLeft, ToggleRight } from 'lucide-react-native';
import * as Location from 'expo-location';
import { io } from 'socket.io-client';
import { useAuthStore } from '../../store/authStore';
import { API_BASE } from '../../constants/api';
import { apiFetch } from '../../utils/apiFetch';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

// Socket connects to the backend root (without /api suffix)
const SOCKET_BASE = API_BASE.replace('/api', '');

// How long to wait between location emits (ms)
const LOCATION_THROTTLE_MS = 10_000;

function OrderPoolCard({ order, onAccept }) {
  return (
    <View style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>Order #{order._id?.slice(-6).toUpperCase()}</Text>
        <Text style={styles.orderAmount}>₹{order.total || order.totalAmount}</Text>
      </View>
      <View style={styles.orderDetail}>
        <Text style={styles.detailLabel}>Pickup: </Text>
        <Text style={styles.detailText} numberOfLines={1}>{order.restaurant?.name || order.restaurantName || 'Restaurant'}</Text>
      </View>
      <View style={styles.orderDetail}>
        <Text style={styles.detailLabel}>Drop-off: </Text>
        <Text style={styles.detailText} numberOfLines={1}>
          {order.deliveryAddress?.street || order.deliveryAddress || 'Customer address'}
        </Text>
      </View>
      <View style={styles.orderDetail}>
        <Text style={styles.detailLabel}>Items: </Text>
        <Text style={styles.detailText}>{order.items?.length || 0} item(s)</Text>
      </View>
      <TouchableOpacity style={styles.acceptBtn} onPress={() => onAccept(order._id)} activeOpacity={0.85}>
        <Bike size={16} color={Colors.white} />
        <Text style={styles.acceptBtnText}>Accept Order</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function RiderDashboard() {
  const { user, token } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(user?.isAvailable || false);
  const [earnings, setEarnings] = useState({ today: 0, total: 0 });
  const [isAccepting, setIsAccepting] = useState(null);

  // Active order being delivered (status: out_for_delivery)
  const [activeOrder, setActiveOrder] = useState(null);

  // Refs for socket connection and location subscription
  const socketRef   = useRef(null);
  const locationRef = useRef(null); // expo-location subscription
  const lastEmitRef = useRef(0);    // timestamp of last socket emit

  const fetchOrders = async () => {
    try {
      const res = await apiFetch(`${API_BASE}/delivery-partner/orders/available`);
      if (res.ok) setOrders(await res.json());
    } catch (err) {
      console.error('Fetch rider orders error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Fetch active delivery order ───────────────────────────────────────────
  const fetchActiveOrder = useCallback(async () => {
    try {
      const res = await apiFetch(`${API_BASE}/delivery-partner/orders/active`);
      if (res.ok) {
        const data = await res.json();
        // Backend may return a single order object or null/empty
        setActiveOrder(data?._id ? data : null);
      }
    } catch (err) {
      console.error('[Rider] fetchActiveOrder error:', err);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchActiveOrder();
    // Refresh every 30 seconds
    const interval = setInterval(() => {
      fetchOrders();
      fetchActiveOrder();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchActiveOrder]);

  // ── GPS streaming useEffect ──────────────────────────────────────────────
  // Starts when activeOrder status is 'out_for_delivery', stops otherwise.
  useEffect(() => {
    const isDelivering = activeOrder?.status === 'out_for_delivery';

    if (!isDelivering) {
      // Clean up any existing watcher + socket when not actively delivering
      locationRef.current?.remove();
      locationRef.current = null;
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    let cancelled = false;

    async function startStreaming() {
      // ── a. Request foreground location permission ────────────────────────
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'QuickBite needs your location to share it with the customer during delivery. Please enable location in Settings.',
          [{ text: 'OK' }]
        );
        return;
      }

      if (cancelled) return;

      // ── b. Open socket connection ────────────────────────────────────────
      const socket = io(SOCKET_BASE, {
        transports: ['websocket'],
        auth: { token },
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });
      socketRef.current = socket;

      // ── c. Start high-accuracy position watcher ──────────────────────────
      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          distanceInterval: 5, // minimum 5 m movement before callback fires
        },
        ({ coords }) => {
          if (cancelled) return;

          const now = Date.now();

          // ── d. Throttle to once every LOCATION_THROTTLE_MS ────────────────
          if (now - lastEmitRef.current < LOCATION_THROTTLE_MS) return;
          lastEmitRef.current = now;

          socket.emit('updateLocation', {
            orderId: activeOrder._id,
            lat: coords.latitude,
            lng: coords.longitude,
          });
        }
      );

      if (cancelled) {
        // Effect was cleaned up before the async work finished
        subscription.remove();
        socket.disconnect();
        return;
      }

      locationRef.current = subscription;
    }

    startStreaming().catch(err =>
      console.error('[Rider] GPS streaming error:', err)
    );

    // ── e. Cleanup: stop watcher + disconnect socket ─────────────────────
    return () => {
      cancelled = true;
      locationRef.current?.remove();
      locationRef.current = null;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [activeOrder?.status, activeOrder?._id, token]);

  const toggleOnlineStatus = async (val) => {
    setIsOnline(val);
    try {
      await apiFetch(`${API_BASE}/delivery-partner/profile/availability`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAvailable: val }),
      });
    } catch (err) {
      console.error('Toggle status error:', err);
    }
  };

  const handleAcceptOrder = async (orderId) => {
    setIsAccepting(orderId);
    try {
      const res = await apiFetch(`${API_BASE}/delivery-partner/orders/${orderId}/accept`, {
        method: 'PUT',
      });
      if (res.ok) {
        router.push(`/order/${orderId}`);
      } else {
        const d = await res.json();
        Alert.alert('Failed', d.message || 'Could not accept order. It may have been taken.');
        fetchOrders();
      }
    } catch (err) {
      Alert.alert('Error', 'Network error');
    } finally {
      setIsAccepting(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Rider Portal</Text>
          <Text style={styles.headerSub}>Hey, {user?.name?.split(' ')[0]} 👋</Text>
        </View>
        <View style={styles.onlineToggle}>
          <Text style={[styles.onlineLabel, { color: isOnline ? Colors.success : Colors.textMuted }]}>
            {isOnline ? 'Online' : 'Offline'}
          </Text>
          <Switch
            value={isOnline}
            onValueChange={toggleOnlineStatus}
            trackColor={{ false: Colors.border, true: Colors.success }}
            thumbColor={Colors.white}
          />
        </View>
      </View>

      {/* Earnings Strip */}
      <View style={styles.earningsRow}>
        <View style={styles.earningItem}>
          <Text style={styles.earningLabel}>Today's Earnings</Text>
          <Text style={styles.earningValue}>₹{earnings.today}</Text>
        </View>
        <View style={styles.earningDivider} />
        <View style={styles.earningItem}>
          <Text style={styles.earningLabel}>Total Earned</Text>
          <Text style={styles.earningValue}>₹{earnings.total}</Text>
        </View>
        <View style={styles.earningDivider} />
        <View style={styles.earningItem}>
          <Text style={styles.earningLabel}>Today's Orders</Text>
          <Text style={styles.earningValue}>{orders.length}</Text>
        </View>
      </View>

      {/* Order Pool */}
      <View style={styles.poolHeader}>
        <Text style={styles.poolTitle}>Available Orders</Text>
        <TouchableOpacity onPress={fetchOrders}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {!isOnline ? (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>Go Online to see available orders</Text>
        </View>
      ) : isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyPool}>
          <Text style={{ fontSize: 48 }}>🚴</Text>
          <Text style={styles.emptyTitle}>No orders available</Text>
          <Text style={styles.emptyText}>Stay online and new orders will appear here</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={o => o._id}
          renderItem={({ item }) => (
            <OrderPoolCard
              order={item}
              onAccept={handleAcceptOrder}
            />
          )}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md },
  headerTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary },
  headerSub: { fontSize: FontSizes.sm, color: Colors.textMuted },
  onlineToggle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  onlineLabel: { fontSize: FontSizes.sm, fontWeight: '700' },
  earningsRow: { flexDirection: 'row', backgroundColor: Colors.surface, marginHorizontal: Spacing.base, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.base, ...Shadow.sm },
  earningItem: { flex: 1, alignItems: 'center' },
  earningLabel: { fontSize: 10, color: Colors.textMuted, fontWeight: '600', textTransform: 'uppercase' },
  earningValue: { fontSize: FontSizes.lg, fontWeight: '900', color: Colors.textPrimary, marginTop: 4 },
  earningDivider: { width: 1, backgroundColor: Colors.border },
  poolHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, marginBottom: Spacing.sm },
  poolTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary },
  refreshText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary },
  offlineBanner: { margin: Spacing.base, backgroundColor: Colors.borderLight, borderRadius: Radius.xl, padding: Spacing.xl, alignItems: 'center' },
  offlineText: { fontSize: FontSizes.base, color: Colors.textMuted, fontWeight: '600' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyPool: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  emptyTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },
  emptyText: { fontSize: FontSizes.sm, color: Colors.textMuted, textAlign: 'center' },
  list: { paddingHorizontal: Spacing.base, paddingBottom: 32 },
  orderCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.md, gap: 8 },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderId: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.textPrimary },
  orderAmount: { fontSize: FontSizes.lg, fontWeight: '900', color: Colors.primary },
  orderDetail: { flexDirection: 'row' },
  detailLabel: { fontSize: FontSizes.xs, color: Colors.textMuted, fontWeight: '700' },
  detailText: { fontSize: FontSizes.xs, color: Colors.textSecondary, flex: 1 },
  acceptBtn: { backgroundColor: Colors.primary, borderRadius: Radius.lg, paddingVertical: Spacing.md, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 },
  acceptBtnText: { color: Colors.white, fontSize: FontSizes.sm, fontWeight: '800' },
});
