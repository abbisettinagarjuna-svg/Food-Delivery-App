import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  MapPin,
  Plus,
  ChevronLeft,
  Wallet,
  Banknote,
  CheckCircle2,
  ShoppingBag,
  Tag,
  Bike,
  Receipt,
  ChevronRight,
  CircleDot,
} from 'lucide-react-native';

import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { API_BASE } from '../constants/api';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../constants/theme';
import AddressSearch from '../components/AddressSearch';

// ─── Payment methods ────────────────────────────────────────────────────────────
const PAYMENT_METHODS = [
  { key: 'wallet', label: 'Wallet', Icon: Wallet },
  { key: 'cash_on_delivery', label: 'Cash on Delivery', Icon: Banknote },
];

// ─── Add Address Modal ──────────────────────────────────────────────────────────
function AddAddressSheet({ onClose, onSave }) {
  const [form, setForm] = useState({ label: 'Home', street: '', city: '', state: '', pincode: '', lat: null, lng: null });
  const [saving, setSaving] = useState(false);
  const { addAddress } = useAuthStore();

  const handleSave = async () => {
    if (!form.street.trim() || !form.city.trim()) {
      Alert.alert('Required', 'Please enter street and city.');
      return;
    }
    setSaving(true);
    const result = await addAddress({ street: form.street, city: form.city, state: form.state, zip: form.pincode, lat: form.lat, lng: form.lng, isDefault: false });
    setSaving(false);
    if (result.success) {
      onSave();
    } else {
      Alert.alert('Error', result.message || 'Failed to save address.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={StyleSheet.absoluteFill}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      pointerEvents="box-none"
    >
      <TouchableOpacity style={addStyles.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={addStyles.sheet}>
        <Text style={addStyles.title}>Add New Address</Text>

        {/* Street — replaced by Nominatim autocomplete */}
        <View style={addStyles.fieldWrap}>
          <Text style={addStyles.fieldLabel}>Street *</Text>
          <AddressSearch
            value={form.street}
            onChange={(v) => setForm((f) => ({ ...f, street: v }))}
            onSelect={({ street, city, state, zip, lat, lng }) =>
              setForm((f) => ({
                ...f,
                street,
                city:    city  || f.city,
                state:   state || f.state,
                pincode: zip   || f.pincode,
                lat:     lat ?? null,
                lng:     lng ?? null,
              }))
            }
          />
        </View>

        {/* Remaining fields — still manually editable for corrections */}
        {[
          { key: 'label',   placeholder: 'Label (e.g. Home, Work)', label: 'Label' },
          { key: 'city',    placeholder: 'City',                    label: 'City *' },
          { key: 'state',   placeholder: 'State',                   label: 'State' },
          { key: 'pincode', placeholder: '000000',                  label: 'Pincode', keyboardType: 'numeric', maxLength: 6 },
        ].map(({ key, placeholder, label, keyboardType, maxLength }) => (
          <View key={key} style={addStyles.fieldWrap}>
            <Text style={addStyles.fieldLabel}>{label}</Text>
            <TextInput
              style={addStyles.input}
              placeholder={placeholder}
              placeholderTextColor={Colors.textMuted}
              value={form[key]}
              onChangeText={(v) => setForm((f) => ({ ...f, [key]: v }))}
              keyboardType={keyboardType}
              maxLength={maxLength}
              autoCapitalize={key === 'pincode' ? 'none' : 'words'}
            />
          </View>
        ))}

        <View style={addStyles.buttons}>
          <TouchableOpacity style={addStyles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={addStyles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={addStyles.saveBtn} onPress={handleSave} disabled={saving} activeOpacity={0.85}>
            {saving ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={addStyles.saveText}>Save Address</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const addStyles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: Colors.overlay },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'],
    padding: Spacing.xl,
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.xl,
    shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.12, shadowRadius: 20, elevation: 20,
  },
  title: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.lg, letterSpacing: -0.3 },
  fieldWrap: { marginBottom: Spacing.md },
  fieldLabel: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.textSecondary, marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, fontSize: FontSizes.base, color: Colors.textPrimary, backgroundColor: Colors.background },
  buttons: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.md },
  cancelBtn: { flex: 1, height: 50, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.border, justifyContent: 'center', alignItems: 'center' },
  cancelText: { fontSize: FontSizes.base, fontWeight: '700', color: Colors.textSecondary },
  saveBtn: { flex: 2, height: 50, borderRadius: Radius.lg, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', ...Shadow.sm },
  saveText: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.white },
});

// ─── Bill Row ──────────────────────────────────────────────────────────────────
function BillRow({ icon: Icon, label, value, accent, total }) {
  return (
    <View style={[styles.billRow, total && styles.billRowTotal]}>
      <View style={styles.billRowLeft}>
        {Icon && <Icon size={14} color={accent || Colors.textMuted} strokeWidth={2} />}
        <Text style={[styles.billLabel, total && styles.billLabelTotal, accent && { color: accent }]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.billValue, total && styles.billValueTotal, accent && { color: accent }]}>
        {value}
      </Text>
    </View>
  );
}

// ─── Main Screen ───────────────────────────────────────────────────────────────
export default function CheckoutScreen() {
  const router = useRouter();
  const { user, token, isAuthenticated } = useAuthStore();
  const { items, restaurant, getCalculations, clearCart } = useCartStore();

  const [selectedAddressId, setSelectedAddressId] = useState(() => {
    const def = (user?.addresses || []).find((a) => a.isDefault);
    return def?._id || user?.addresses?.[0]?._id || null;
  });
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery');
  const [placing, setPlacing] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);

  const { subtotal, deliveryFee, taxes, promoDiscount, total } = useMemo(() => getCalculations(), [items]);
  const addresses = user?.addresses || [];
  const selectedAddress = addresses.find((a) => String(a._id) === String(selectedAddressId));

  const handlePlaceOrder = useCallback(async () => {
    if (!isAuthenticated || !token) {
      Alert.alert('Not signed in', 'Please log in to place an order.');
      router.push('/login');
      return;
    }
    if (!selectedAddress) {
      Alert.alert('No Address', 'Please select or add a delivery address.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('Empty Cart', 'Your cart is empty.');
      return;
    }

    const restaurantId = items[0]?.restaurantId || restaurant?._id;
    if (!restaurantId) {
      Alert.alert('Error', 'Restaurant information is missing. Please try again.');
      return;
    }

    setPlacing(true);
    try {
      const body = {
        items: items.map((i) => ({
          menuItemId: i.menuItemId,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          image: i.image,
        })),
        restaurantId,
        deliveryAddress: {
          label: selectedAddress.label || 'Home',
          street: selectedAddress.street,
          city: selectedAddress.city,
          state: selectedAddress.state,
          pincode: selectedAddress.pincode,
        },
        ...(selectedAddress?.lat != null && selectedAddress?.lng != null
          ? { deliveryLocation: { lat: selectedAddress.lat, lng: selectedAddress.lng } }
          : {}),
        paymentMethod,
      };

      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to place order');

      clearCart();
      const orderId = data._id || data.order?._id;
      if (orderId) {
        router.replace(`/order/${orderId}`);
      } else {
        router.replace('/(customer)/orders');
      }
    } catch (err) {
      Alert.alert('Order Failed', err.message || 'Something went wrong. Please try again.');
    } finally {
      setPlacing(false);
    }
  }, [isAuthenticated, token, selectedAddress, items, restaurant, paymentMethod, clearCart, router]);

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.notAuthContainer}>
          <Text style={styles.notAuthTitle}>Sign in to checkout</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.push('/login')}>
            <Text style={styles.signInBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.screenHeader}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft size={22} color={Colors.textPrimary} strokeWidth={2.5} />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Checkout</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.notAuthContainer}>
          <ShoppingBag size={52} color={Colors.primary} strokeWidth={1.5} />
          <Text style={styles.notAuthTitle}>Your cart is empty</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={() => router.back()}>
            <Text style={styles.signInBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.screenHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={22} color={Colors.textPrimary} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Checkout</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >

        {/* ── SECTION 1: Delivery Address ── */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <MapPin size={17} color={Colors.primary} strokeWidth={2.2} />
            <Text style={styles.sectionTitle}>Delivery Address</Text>
          </View>

          {addresses.length === 0 ? (
            <View style={styles.noAddressBox}>
              <Text style={styles.noAddressText}>No saved addresses.</Text>
            </View>
          ) : (
            addresses.map((addr) => {
              const selected = String(addr._id) === String(selectedAddressId);
              return (
                <TouchableOpacity
                  key={addr._id}
                  style={[styles.addressOption, selected && styles.addressOptionSelected]}
                  onPress={() => setSelectedAddressId(addr._id)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                    {selected && <View style={styles.radioInner} />}
                  </View>
                  <View style={styles.addressContent}>
                    <View style={styles.addressLabelRow}>
                      {addr.label ? <Text style={styles.addrLabel}>{addr.label}</Text> : null}
                      {addr.isDefault && (
                        <View style={styles.defaultBadge}>
                          <Text style={styles.defaultBadgeText}>Default</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.addrText} numberOfLines={2}>
                      {[addr.street, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}
                    </Text>
                  </View>
                  {selected && <CheckCircle2 size={18} color={Colors.primary} strokeWidth={2.2} />}
                </TouchableOpacity>
              );
            })
          )}

          <TouchableOpacity
            style={styles.addAddressBtn}
            onPress={() => setShowAddAddress(true)}
            activeOpacity={0.8}
          >
            <Plus size={16} color={Colors.primary} strokeWidth={2.5} />
            <Text style={styles.addAddressBtnText}>Add New Address</Text>
          </TouchableOpacity>
        </View>

        {/* ── SECTION 2: Order Summary ── */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <ShoppingBag size={17} color={Colors.primary} strokeWidth={2.2} />
            <Text style={styles.sectionTitle}>Order Summary</Text>
          </View>

          {/* Item list */}
          <View style={styles.itemsList}>
            {items.map((item) => (
              <View key={item.menuItemId} style={styles.orderItem}>
                <View style={styles.orderItemLeft}>
                  <View style={[styles.vegDot, { backgroundColor: item.isVeg ? Colors.veg : Colors.nonVeg }]} />
                  <Text style={styles.orderItemName} numberOfLines={1}>{item.name}</Text>
                </View>
                <Text style={styles.orderItemQty}>×{item.quantity}</Text>
                <Text style={styles.orderItemPrice}>₹{(item.price * item.quantity).toFixed(2)}</Text>
              </View>
            ))}
          </View>

          {/* Divider */}
          <View style={styles.billDivider} />

          {/* Bill Breakdown */}
          <BillRow icon={ShoppingBag} label="Subtotal" value={`₹${subtotal.toFixed(2)}`} />
          <BillRow icon={Bike} label="Delivery Fee" value={`₹${deliveryFee.toFixed(2)}`} />
          <BillRow icon={Receipt} label="Taxes & Charges" value={`₹${taxes.toFixed(2)}`} />
          {promoDiscount > 0 && (
            <BillRow icon={Tag} label="Promo Discount" value={`-₹${promoDiscount.toFixed(2)}`} accent={Colors.success} />
          )}
          <View style={styles.billDivider} />
          <BillRow label="Total" value={`₹${total.toFixed(2)}`} total />
        </View>

        {/* ── SECTION 3: Payment Method ── */}
        <View style={styles.section}>
          <View style={styles.sectionTitleRow}>
            <Wallet size={17} color={Colors.primary} strokeWidth={2.2} />
            <Text style={styles.sectionTitle}>Payment Method</Text>
          </View>

          {PAYMENT_METHODS.map(({ key, label, Icon }) => {
            const selected = paymentMethod === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.paymentOption, selected && styles.paymentOptionSelected]}
                onPress={() => setPaymentMethod(key)}
                activeOpacity={0.8}
              >
                <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                  {selected && <View style={styles.radioInner} />}
                </View>
                <View style={[styles.paymentIconWrap, selected && styles.paymentIconWrapSelected]}>
                  <Icon size={18} color={selected ? Colors.primary : Colors.textSecondary} strokeWidth={2} />
                </View>
                <View style={styles.paymentLabelWrap}>
                  <Text style={[styles.paymentLabel, selected && styles.paymentLabelSelected]}>{label}</Text>
                  {key === 'wallet' && user?.walletBalance !== undefined && (
                    <Text style={styles.walletBalance}>
                      Balance: ₹{Number(user.walletBalance || 0).toFixed(2)}
                    </Text>
                  )}
                  {key === 'cash_on_delivery' && (
                    <Text style={styles.paymentSub}>Pay when your order arrives</Text>
                  )}
                </View>
                {selected && <CheckCircle2 size={18} color={Colors.primary} strokeWidth={2.2} />}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* ── Place Order Button ── */}
      <SafeAreaView edges={['bottom']} style={styles.placeOrderBar}>
        <View style={styles.placeOrderBarInner}>
          <View>
            <Text style={styles.placeOrderTotal}>₹{total.toFixed(2)}</Text>
            <Text style={styles.placeOrderSub}>{items.reduce((s, i) => s + i.quantity, 0)} items</Text>
          </View>
          <TouchableOpacity
            style={[styles.placeOrderBtn, placing && styles.placeOrderBtnDisabled]}
            onPress={handlePlaceOrder}
            disabled={placing}
            activeOpacity={0.85}
          >
            {placing ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <>
                <Text style={styles.placeOrderBtnText}>Place Order</Text>
                <ChevronRight size={18} color={Colors.white} strokeWidth={2.5} />
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ── Add Address Sheet ── */}
      {showAddAddress && (
        <AddAddressSheet
          onClose={() => setShowAddAddress(false)}
          onSave={() => {
            setShowAddAddress(false);
            // auto-select newly added address (last one)
            const updated = useAuthStore.getState().user?.addresses || [];
            if (updated.length > 0) setSelectedAddressId(updated[updated.length - 1]._id);
          }}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },

  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  backBtn: { width: 40, height: 40, borderRadius: Radius.full, justifyContent: 'center', alignItems: 'center' },
  screenTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.4 },

  scrollContent: { paddingHorizontal: Spacing.base, paddingBottom: 24 },

  // Not auth
  notAuthContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md, padding: Spacing.xl },
  notAuthTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center' },
  signInBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, borderRadius: Radius.full, marginTop: Spacing.sm },
  signInBtnText: { color: Colors.white, fontWeight: '700', fontSize: FontSizes.base },

  // Section
  section: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.md, ...Shadow.sm },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
  sectionTitle: { fontSize: FontSizes.md, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.2 },

  // Address options
  noAddressBox: { paddingVertical: Spacing.md, alignItems: 'center' },
  noAddressText: { color: Colors.textMuted, fontSize: FontSizes.sm },
  addressOption: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.sm, backgroundColor: Colors.background,
  },
  addressOptionSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.border, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  radioOuterSelected: { borderColor: Colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  addressContent: { flex: 1 },
  addressLabelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: 2 },
  addrLabel: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary },
  defaultBadge: { backgroundColor: Colors.successBg, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.full },
  defaultBadgeText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.success },
  addrText: { fontSize: FontSizes.xs, color: Colors.textSecondary, lineHeight: 17 },
  addAddressBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: Spacing.md, borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.lg, borderStyle: 'dashed', marginTop: Spacing.xs },
  addAddressBtnText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary },

  // Order items
  itemsList: { marginBottom: Spacing.sm },
  orderItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: Spacing.sm },
  orderItemLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  vegDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  orderItemName: { flex: 1, fontSize: FontSizes.sm, color: Colors.textPrimary, fontWeight: '600' },
  orderItemQty: { fontSize: FontSizes.xs, color: Colors.textMuted, fontWeight: '600', minWidth: 28, textAlign: 'center' },
  orderItemPrice: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary, minWidth: 60, textAlign: 'right' },

  // Bill
  billDivider: { height: 1, backgroundColor: Colors.borderLight, marginVertical: Spacing.sm },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  billRowTotal: { paddingVertical: Spacing.sm },
  billRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  billLabel: { fontSize: FontSizes.sm, color: Colors.textSecondary, fontWeight: '500' },
  billLabelTotal: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary },
  billValue: { fontSize: FontSizes.sm, color: Colors.textPrimary, fontWeight: '600' },
  billValueTotal: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },

  // Payment
  paymentOption: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.sm, backgroundColor: Colors.background,
  },
  paymentOptionSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  paymentIconWrap: { width: 38, height: 38, borderRadius: Radius.md, backgroundColor: Colors.borderLight, justifyContent: 'center', alignItems: 'center' },
  paymentIconWrapSelected: { backgroundColor: Colors.primaryBg },
  paymentLabelWrap: { flex: 1 },
  paymentLabel: { fontSize: FontSizes.base, fontWeight: '700', color: Colors.textPrimary },
  paymentLabelSelected: { color: Colors.primary },
  walletBalance: { fontSize: FontSizes.xs, color: Colors.success, fontWeight: '600', marginTop: 2 },
  paymentSub: { fontSize: FontSizes.xs, color: Colors.textMuted, marginTop: 2 },

  // Place Order bar
  placeOrderBar: { backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.borderLight, ...Shadow.lg },
  placeOrderBarInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  placeOrderTotal: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.3 },
  placeOrderSub: { fontSize: FontSizes.xs, color: Colors.textMuted },
  placeOrderBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
    borderRadius: Radius.full,
    ...Shadow.md,
  },
  placeOrderBtnDisabled: { opacity: 0.65 },
  placeOrderBtnText: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.white },

  bottomSpacer: { height: Spacing.xl },
});
