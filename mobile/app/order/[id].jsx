// ─────────────────────────────────────────────────────────────────────────────
// app/order/[id].jsx  —  Live Order Tracking Screen
// Real-time updates via Socket.IO · Rider map marker · Status stepper · ETA
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Platform,
  Linking,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { io } from 'socket.io-client';

// Components
import OrderStatusStepper from '../../components/OrderStatusStepper';

// Map — graceful fallback if keys are missing
let MapView, Marker, UrlTile;
try {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
  UrlTile = Maps.UrlTile;
} catch (_) {}

// Store & constants
import { useAuthStore } from '../../store/authStore';
import { API_BASE } from '../../constants/api';
import {
  Colors,
  Spacing,
  FontSizes,
  Radius,
  Shadow,
} from '../../constants/theme';

// Icons
import {
  ChevronLeft,
  Phone,
  MessageCircle,
  CheckCircle,
  Clock,
  Bike,
  Home,
  Package,
  MapPin,
  AlertCircle,
  RefreshCw,
} from 'lucide-react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Backend base WITHOUT /api suffix — socket connects to root
const SOCKET_BASE = API_BASE.replace('/api', '');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getETA(order) {
  if (!order?.createdAt) return null;
  if (['delivered', 'cancelled'].includes(order.status)) return null;
  const placed = new Date(order.createdAt);
  const now = new Date();
  const elapsed = Math.floor((now - placed) / 60000); // minutes
  const remaining = Math.max(0, 30 - elapsed);
  return remaining;
}

function formatCurrency(val) {
  return `₹${Number(val || 0).toFixed(2)}`;
}

function statusColor(status) {
  const map = {
    pending:          Colors.warning,
    confirmed:        Colors.info,
    preparing:        Colors.primary,
    out_for_delivery: Colors.success,
    delivered:        Colors.success,
    cancelled:        Colors.error,
  };
  return map[status] ?? Colors.textMuted;
}

function statusLabel(status) {
  const map = {
    pending:          'Order Placed',
    confirmed:        'Confirmed',
    preparing:        'Preparing',
    out_for_delivery: 'Out for Delivery',
    delivered:        'Delivered',
    cancelled:        'Cancelled',
  };
  return map[status] ?? status;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ETABadge({ minutes }) {
  if (minutes === null || minutes === undefined) return null;
  return (
    <View style={styles.etaBadge}>
      <Clock size={13} color={Colors.primary} strokeWidth={2.5} />
      <Text style={styles.etaText}>
        {minutes === 0 ? 'Arriving now' : `~${minutes} min`}
      </Text>
    </View>
  );
}

function SectionCard({ children, style }) {
  return <View style={[styles.sectionCard, style]}>{children}</View>;
}

function SectionHeader({ title, icon: Icon, iconColor }) {
  return (
    <View style={styles.sectionHeader}>
      {Icon && <Icon size={15} color={iconColor ?? Colors.primary} strokeWidth={2.5} />}
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// Map section — shows MapView with rider marker or a gradient placeholder
function MapSection({ riderLocation, order }) {
  const address = order?.deliveryAddress?.address ?? order?.deliveryAddress ?? 'Your delivery address';

  // Check if MapView is available (it might not be configured with a key)
  if (!MapView) {
    return (
      <SectionCard style={styles.mapPlaceholder}>
        <View style={styles.mapPlaceholderInner}>
          <View style={styles.mapIconBubble}>
            <Bike size={28} color={Colors.white} strokeWidth={2} />
          </View>
          <Text style={styles.mapPlaceholderTitle}>Rider is on the way</Text>
          <View style={styles.mapAddressRow}>
            <MapPin size={13} color={Colors.primary} strokeWidth={2.5} />
            <Text style={styles.mapAddressText} numberOfLines={2}>{address}</Text>
          </View>
        </View>
      </SectionCard>
    );
  }

  const defaultRegion = {
    latitude:      riderLocation?.latitude  ?? 15.8562,
    longitude:     riderLocation?.longitude ?? 78.2700,
    latitudeDelta:  0.01,
    longitudeDelta: 0.01,
  };

  return (
    <View style={styles.mapContainer}>
      <MapView
        style={styles.map}
        provider={null}
        initialRegion={defaultRegion}
        region={riderLocation ? { ...riderLocation, latitudeDelta: 0.01, longitudeDelta: 0.01 } : undefined}
        scrollEnabled={false}
        zoomEnabled={false}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {UrlTile && (
          <UrlTile
            urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maximumZ={19}
            flipY={false}
          />
        )}
        {riderLocation && (
          <Marker
            coordinate={riderLocation}
            title="Rider"
            description="Your delivery rider"
          >
            <View style={styles.riderMarker}>
              <Bike size={16} color={Colors.white} strokeWidth={2.5} />
            </View>
          </Marker>
        )}
      </MapView>

      {/* Address overlay */}
      <View style={styles.mapAddressOverlay}>
        <MapPin size={13} color={Colors.primary} strokeWidth={2.5} />
        <Text style={styles.mapAddressOverlayText} numberOfLines={1}>{address}</Text>
      </View>
    </View>
  );
}

// Rider contact bar
function RiderContactBar({ rider }) {
  if (!rider) return null;

  const callRider = () => {
    if (rider.phone) Linking.openURL(`tel:${rider.phone}`);
  };

  return (
    <SectionCard style={styles.riderCard}>
      <View style={styles.riderRow}>
        <View style={styles.riderAvatar}>
          <Bike size={20} color={Colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.riderInfo}>
          <Text style={styles.riderName}>{rider.name ?? 'Your Rider'}</Text>
          <Text style={styles.riderRole}>Delivery Partner</Text>
        </View>
        <View style={styles.riderActions}>
          <TouchableOpacity
            style={[styles.riderActionBtn, { backgroundColor: Colors.primaryBg }]}
            onPress={callRider}
            activeOpacity={0.7}
          >
            <Phone size={16} color={Colors.primary} strokeWidth={2.5} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.riderActionBtn, { backgroundColor: Colors.infoBg }]}
            activeOpacity={0.7}
          >
            <MessageCircle size={16} color={Colors.info} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </View>
    </SectionCard>
  );
}

// Single order item row
function OrderItemRow({ item }) {
  return (
    <View style={styles.itemRow}>
      <View style={styles.itemQtyBadge}>
        <Text style={styles.itemQty}>{item.quantity ?? 1}</Text>
      </View>
      <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
      <Text style={styles.itemPrice}>{formatCurrency((item.price ?? 0) * (item.quantity ?? 1))}</Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function OrderTrackingScreen() {
  const { id: orderId }   = useLocalSearchParams();
  const router            = useRouter();
  const { token }         = useAuthStore();

  const [order,         setOrder]         = useState(null);
  const [riderLocation, setRiderLocation] = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [error,         setError]         = useState(null);
  const [socketStatus,  setSocketStatus]  = useState('connecting'); // connecting | connected | error

  const socketRef = useRef(null);
  const etaMinutes = getETA(order);

  // ── Fetch order ─────────────────────────────────────────────────────────────
  const fetchOrder = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Error ${res.status}`);
      }
      const data = await res.json();
      setOrder(data);
    } catch (err) {
      console.error('[OrderTracking] fetch error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderId, token]);

  // ── Pull-to-refresh ──────────────────────────────────────────────────────────
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchOrder(true);
  }, [fetchOrder]);

  // ── Socket.IO ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!orderId || !token) return;

    const socket = io(SOCKET_BASE, {
      transports:       ['websocket'],
      auth:             { token },
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketStatus('connected');
      socket.emit('joinOrder', orderId);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] connect error:', err.message);
      setSocketStatus('error');
    });

    socket.on('disconnect', () => {
      setSocketStatus('connecting');
    });

    // Real-time order status updates
    socket.on('statusUpdated', ({ status }) => {
      setOrder(prev => prev ? { ...prev, status } : prev);
    });

    // Real-time rider GPS updates
    socket.on('locationUpdated', ({ lat, lng }) => {
      if (lat !== undefined && lng !== undefined) {
        setRiderLocation({ latitude: Number(lat), longitude: Number(lng) });
      }
    });

    // Fetch initial order data
    fetchOrder();

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [orderId, token]);

  // ── Render states ──────────────────────────────────────────────────────────

  if (loading && !order) {
    return (
      <SafeAreaView style={styles.centered} edges={['top']}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading your order…</Text>
      </SafeAreaView>
    );
  }

  if (error && !order) {
    return (
      <SafeAreaView style={styles.centered} edges={['top']}>
        <AlertCircle size={48} color={Colors.error} strokeWidth={1.5} />
        <Text style={styles.errorTitle}>Couldn't load order</Text>
        <Text style={styles.errorSub}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => fetchOrder()} activeOpacity={0.8}>
          <RefreshCw size={15} color={Colors.white} strokeWidth={2.5} />
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isActiveOrder = !['delivered', 'cancelled'].includes(order?.status);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={22} color={Colors.textPrimary} strokeWidth={2.5} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Track Order</Text>
          <Text style={styles.headerSub}>#{String(orderId).slice(-8).toUpperCase()}</Text>
        </View>

        {/* Socket live indicator */}
        <View style={styles.liveIndicator}>
          <View
            style={[
              styles.liveDot,
              socketStatus === 'connected' && styles.liveDotActive,
              socketStatus === 'error'     && styles.liveDotError,
            ]}
          />
          <Text style={styles.liveText}>
            {socketStatus === 'connected' ? 'LIVE' : socketStatus === 'error' ? 'OFF' : '…'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors.primary]}
            tintColor={Colors.primary}
          />
        }
      >
        {/* ── Status + ETA banner ── */}
        <View style={styles.statusBanner}>
          <View style={styles.statusBadgeWrap}>
            <View style={[styles.statusDot, { backgroundColor: statusColor(order?.status) }]} />
            <Text style={[styles.statusBadgeText, { color: statusColor(order?.status) }]}>
              {statusLabel(order?.status)}
            </Text>
          </View>
          <ETABadge minutes={etaMinutes} />
        </View>

        {/* ── Order Status Stepper ── */}
        <SectionCard>
          <OrderStatusStepper status={order?.status ?? 'pending'} />
        </SectionCard>

        {/* ── Map / Rider location ── */}
        {isActiveOrder && (
          <>
            <MapSection riderLocation={riderLocation} order={order} />
            <RiderContactBar rider={order?.rider} />
          </>
        )}

        {/* ── Delivered / Cancelled confirmation ── */}
        {order?.status === 'delivered' && (
          <SectionCard style={styles.deliveredCard}>
            <CheckCircle size={32} color={Colors.success} strokeWidth={2} />
            <Text style={styles.deliveredTitle}>Order Delivered! 🎉</Text>
            <Text style={styles.deliveredSub}>We hope you enjoy your meal. Rate your experience!</Text>
          </SectionCard>
        )}

        {/* ── Restaurant info ── */}
        <SectionCard>
          <SectionHeader title="Restaurant" icon={Package} />
          <Text style={styles.restaurantName}>
            {order?.restaurant?.name ?? order?.restaurantName ?? '—'}
          </Text>
          {order?.restaurant?.address && (
            <View style={styles.addressRow}>
              <MapPin size={12} color={Colors.textMuted} strokeWidth={2} />
              <Text style={styles.restaurantAddress} numberOfLines={2}>
                {order.restaurant.address}
              </Text>
            </View>
          )}
        </SectionCard>

        {/* ── Items list ── */}
        <SectionCard>
          <SectionHeader title="Your Items" icon={Package} />
          {(order?.items ?? []).map((item, idx) => (
            <OrderItemRow key={item._id ?? idx} item={item} />
          ))}

          {/* Divider */}
          <View style={styles.divider} />

          {/* Price breakdown */}
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Subtotal</Text>
            <Text style={styles.priceValue}>{formatCurrency(order?.subtotal ?? order?.total)}</Text>
          </View>
          {order?.deliveryFee !== undefined && (
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Delivery Fee</Text>
              <Text style={styles.priceValue}>{formatCurrency(order.deliveryFee)}</Text>
            </View>
          )}
          {order?.tax !== undefined && (
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Tax &amp; GST</Text>
              <Text style={styles.priceValue}>{formatCurrency(order.tax)}</Text>
            </View>
          )}
          {order?.discount > 0 && (
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>Discount</Text>
              <Text style={[styles.priceValue, { color: Colors.success }]}>
                -{formatCurrency(order.discount)}
              </Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.priceRow}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{formatCurrency(order?.total)}</Text>
          </View>
        </SectionCard>

        {/* ── Delivery address ── */}
        <SectionCard style={{ marginBottom: Spacing['2xl'] }}>
          <SectionHeader title="Delivery Address" icon={Home} iconColor={Colors.info} />
          <View style={styles.addressRow}>
            <MapPin size={14} color={Colors.info} strokeWidth={2} />
            <Text style={styles.deliveryAddressText}>
              {typeof order?.deliveryAddress === 'string'
                ? order.deliveryAddress
                : order?.deliveryAddress?.address ?? 'No address on record'}
            </Text>
          </View>
          {order?.deliveryAddress?.landmark && (
            <Text style={styles.landmarkText}>Near: {order.deliveryAddress.landmark}</Text>
          )}
        </SectionCard>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex:            1,
    backgroundColor: Colors.background,
  },

  centered: {
    flex:            1,
    backgroundColor: Colors.background,
    justifyContent:  'center',
    alignItems:      'center',
    padding:         Spacing.xl,
    gap:             Spacing.md,
  },
  loadingText: {
    fontSize:  FontSizes.base,
    color:     Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  errorTitle: {
    fontSize:   FontSizes.lg,
    fontWeight: '700',
    color:      Colors.textPrimary,
    marginTop:  Spacing.md,
  },
  errorSub: {
    fontSize:  FontSizes.sm,
    color:     Colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            Spacing.xs,
    backgroundColor: Colors.primary,
    paddingVertical:  Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius:   Radius.full,
    marginTop:      Spacing.sm,
  },
  retryText: {
    color:      Colors.white,
    fontWeight: '700',
    fontSize:   FontSizes.base,
  },

  // Header
  header: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingHorizontal: Spacing.base,
    paddingVertical:   Spacing.md,
    backgroundColor:   Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    ...Shadow.sm,
  },
  backBtn: {
    width:          38,
    height:         38,
    borderRadius:   Radius.md,
    backgroundColor: Colors.borderLight,
    justifyContent: 'center',
    alignItems:     'center',
  },
  headerCenter: {
    flex:       1,
    alignItems: 'center',
    marginLeft: -38, // visually center despite back button
  },
  headerTitle: {
    fontSize:   FontSizes.md,
    fontWeight: '800',
    color:      Colors.textPrimary,
  },
  headerSub: {
    fontSize: FontSizes.xs,
    color:    Colors.textMuted,
    marginTop: 1,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           4,
    paddingVertical:   4,
    paddingHorizontal: 8,
    borderRadius:   Radius.full,
    backgroundColor: Colors.borderLight,
  },
  liveDot: {
    width:           7,
    height:          7,
    borderRadius:    4,
    backgroundColor: Colors.textMuted,
  },
  liveDotActive: {
    backgroundColor: Colors.success,
  },
  liveDotError: {
    backgroundColor: Colors.error,
  },
  liveText: {
    fontSize:   FontSizes.xs,
    fontWeight: '800',
    color:      Colors.textMuted,
    letterSpacing: 0.5,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingTop:        Spacing.md,
    gap:               Spacing.md,
  },

  // Status banner
  statusBanner: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'center',
    paddingHorizontal: Spacing.xs,
  },
  statusBadgeWrap: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           6,
  },
  statusDot: {
    width:        8,
    height:       8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize:   FontSizes.base,
    fontWeight: '800',
  },

  // ETA badge
  etaBadge: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               5,
    backgroundColor:   Colors.primaryBg,
    paddingVertical:   5,
    paddingHorizontal: 10,
    borderRadius:      Radius.full,
  },
  etaText: {
    fontSize:   FontSizes.sm,
    fontWeight: '700',
    color:      Colors.primary,
  },

  // Section card
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius:    Radius.lg,
    padding:         Spacing.base,
    ...Shadow.sm,
  },
  sectionHeader: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            6,
    marginBottom:   Spacing.md,
  },
  sectionTitle: {
    fontSize:   FontSizes.sm,
    fontWeight: '700',
    color:      Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing:  0.6,
  },

  // Map
  mapContainer: {
    borderRadius:  Radius.lg,
    overflow:      'hidden',
    ...Shadow.md,
  },
  map: {
    width:  '100%',
    height: 200,
  },
  mapAddressOverlay: {
    position:        'absolute',
    bottom:          0,
    left:            0,
    right:           0,
    backgroundColor: 'rgba(255,255,255,0.93)',
    flexDirection:   'row',
    alignItems:      'center',
    gap:             6,
    paddingVertical:   8,
    paddingHorizontal: Spacing.base,
  },
  mapAddressOverlayText: {
    flex:       1,
    fontSize:   FontSizes.sm,
    color:      Colors.textPrimary,
    fontWeight: '600',
  },

  // Map placeholder
  mapPlaceholder: {
    overflow:    'hidden',
    borderWidth: 0,
    padding:     0,
  },
  mapPlaceholderInner: {
    backgroundColor: Colors.primaryBg,
    borderRadius:    Radius.lg,
    alignItems:      'center',
    paddingVertical: Spacing['2xl'],
    paddingHorizontal: Spacing.xl,
    gap:             Spacing.sm,
  },
  mapIconBubble: {
    width:           60,
    height:          60,
    borderRadius:    30,
    backgroundColor: Colors.primary,
    justifyContent:  'center',
    alignItems:      'center',
    marginBottom:    Spacing.xs,
  },
  mapPlaceholderTitle: {
    fontSize:   FontSizes.md,
    fontWeight: '800',
    color:      Colors.textPrimary,
  },
  mapAddressRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           5,
  },
  mapAddressText: {
    fontSize:  FontSizes.sm,
    color:     Colors.textSecondary,
    flexShrink: 1,
  },

  // Rider card
  riderCard: {},
  riderRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.md,
  },
  riderAvatar: {
    width:           44,
    height:          44,
    borderRadius:    22,
    backgroundColor: Colors.primaryBg,
    justifyContent:  'center',
    alignItems:      'center',
  },
  riderInfo: { flex: 1 },
  riderName: {
    fontSize:   FontSizes.base,
    fontWeight: '700',
    color:      Colors.textPrimary,
  },
  riderRole: {
    fontSize: FontSizes.xs,
    color:    Colors.textMuted,
    marginTop: 2,
  },
  riderActions: {
    flexDirection: 'row',
    gap:           Spacing.sm,
  },
  riderActionBtn: {
    width:          38,
    height:         38,
    borderRadius:   Radius.md,
    justifyContent: 'center',
    alignItems:     'center',
  },

  // Delivered card
  deliveredCard: {
    alignItems:      'center',
    backgroundColor: Colors.successBg,
    gap:             Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  deliveredTitle: {
    fontSize:   FontSizes.lg,
    fontWeight: '800',
    color:      Colors.success,
  },
  deliveredSub: {
    fontSize:  FontSizes.sm,
    color:     Colors.textSecondary,
    textAlign: 'center',
  },

  // Restaurant
  restaurantName: {
    fontSize:   FontSizes.md,
    fontWeight: '700',
    color:      Colors.textPrimary,
    marginBottom: Spacing.xs,
  },

  // Addresses
  addressRow: {
    flexDirection: 'row',
    alignItems:    'flex-start',
    gap:           5,
  },
  restaurantAddress: {
    fontSize:  FontSizes.sm,
    color:     Colors.textSecondary,
    flex:      1,
    lineHeight: 18,
  },
  deliveryAddressText: {
    fontSize:  FontSizes.base,
    color:     Colors.textPrimary,
    fontWeight: '500',
    flex:      1,
    lineHeight: 22,
  },
  landmarkText: {
    fontSize:   FontSizes.sm,
    color:      Colors.textMuted,
    marginTop:  Spacing.xs,
    marginLeft: 19,
  },

  // Items
  itemRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  itemQtyBadge: {
    width:           26,
    height:          26,
    borderRadius:    Radius.sm,
    backgroundColor: Colors.primaryBg,
    justifyContent:  'center',
    alignItems:      'center',
  },
  itemQty: {
    fontSize:   FontSizes.sm,
    fontWeight: '700',
    color:      Colors.primary,
  },
  itemName: {
    flex:       1,
    fontSize:   FontSizes.base,
    color:      Colors.textPrimary,
    fontWeight: '500',
  },
  itemPrice: {
    fontSize:   FontSizes.base,
    fontWeight: '600',
    color:      Colors.textPrimary,
  },

  // Prices
  divider: {
    height:           1,
    backgroundColor:  Colors.borderLight,
    marginVertical:   Spacing.sm,
  },
  priceRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginBottom:   Spacing.xs,
  },
  priceLabel: {
    fontSize: FontSizes.sm,
    color:    Colors.textSecondary,
  },
  priceValue: {
    fontSize:   FontSizes.sm,
    fontWeight: '600',
    color:      Colors.textPrimary,
  },
  totalLabel: {
    fontSize:   FontSizes.base,
    fontWeight: '800',
    color:      Colors.textPrimary,
  },
  totalValue: {
    fontSize:   FontSizes.lg,
    fontWeight: '800',
    color:      Colors.primary,
  },

  // Rider marker
  riderMarker: {
    width:           36,
    height:          36,
    borderRadius:    18,
    backgroundColor: Colors.primary,
    justifyContent:  'center',
    alignItems:      'center',
    borderWidth:     3,
    borderColor:     Colors.white,
    ...Shadow.md,
  },
});
