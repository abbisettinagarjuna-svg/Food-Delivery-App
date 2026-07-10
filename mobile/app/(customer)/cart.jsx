import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ShoppingCart, Trash2, Tag, ChevronRight, ArrowRight } from 'lucide-react-native';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { VegBadge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

function CartItemRow({ item }) {
  const addItem = useCartStore(s => s.addItem);
  const removeItem = useCartStore(s => s.removeItem);
  const restaurant = useCartStore(s => s.restaurant);

  return (
    <View style={styles.itemRow}>
      {item.image ? (
        <Image source={{ uri: item.image }} style={styles.itemImg} />
      ) : (
        <View style={[styles.itemImg, styles.imgPlaceholder]}>
          <Text style={{ fontSize: 24 }}>🍽️</Text>
        </View>
      )}
      <View style={styles.itemInfo}>
        <View style={styles.itemTop}>
          <VegBadge isVeg={item.isVeg !== false} />
          <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
        </View>
        <Text style={styles.itemPrice}>₹{item.price} × {item.quantity} = <Text style={styles.itemTotal}>₹{item.price * item.quantity}</Text></Text>
      </View>
      <View style={styles.qtyControls}>
        <TouchableOpacity style={styles.qtyBtn} onPress={() => removeItem(item.menuItemId)}>
          <Text style={styles.qtyBtnText}>{item.quantity === 1 ? '🗑' : '−'}</Text>
        </TouchableOpacity>
        <Text style={styles.qtyNum}>{item.quantity}</Text>
        <TouchableOpacity style={styles.qtyBtn} onPress={() => addItem({ _id: item.menuItemId, name: item.name, price: item.price, image: item.image, isVeg: item.isVeg }, restaurant)}>
          <Text style={styles.qtyBtnText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function CartScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const { items, restaurant, promoCode, promoDiscount, clearCart, applyPromo, removePromo, getCalculations } = useCartStore();
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const calcs = getCalculations();

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyContainer}>
          <Text style={{ fontSize: 60 }}>🛒</Text>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyText}>Add items from a restaurant to get started</Text>
          <Button onPress={() => router.push('/(customer)/restaurants')} style={{ marginTop: 20 }}>
            Browse Restaurants
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const handleApplyPromo = () => {
    setPromoError('');
    if (!promoInput.trim()) return;
    const result = applyPromo(promoInput);
    if (!result.success) setPromoError(result.message);
    else setPromoInput('');
  };

  const handleCheckout = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    router.push('/checkout');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Your Cart</Text>
          <TouchableOpacity onPress={() => Alert.alert('Clear Cart', 'Remove all items?', [{ text: 'Cancel' }, { text: 'Clear', onPress: clearCart, style: 'destructive' }])}>
            <Trash2 size={20} color={Colors.error} />
          </TouchableOpacity>
        </View>
        {restaurant && (
          <View style={styles.restaurantBanner}>
            <Text style={styles.restaurantBannerText}>🍽️ {restaurant.name}</Text>
          </View>
        )}

        <FlatList
          data={items}
          keyExtractor={i => String(i.menuItemId)}
          renderItem={({ item }) => <CartItemRow item={item} />}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          ListFooterComponent={() => (
            <View style={styles.footer}>
              {/* Promo Code */}
              <View style={styles.promoSection}>
                <Text style={styles.sectionTitle}>Promo Code</Text>
                {promoCode ? (
                  <View style={styles.appliedPromo}>
                    <Tag size={16} color={Colors.success} />
                    <Text style={styles.appliedPromoText}>{promoCode} applied!</Text>
                    <TouchableOpacity onPress={removePromo}>
                      <Text style={styles.removePromo}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.promoRow}>
                    <Input
                      placeholder="Enter code (e.g. WELCOME50)"
                      value={promoInput}
                      onChangeText={setPromoInput}
                      error={promoError}
                      style={{ flex: 1 }}
                    />
                    <Button onPress={handleApplyPromo} variant="secondary" size="sm" style={{ marginLeft: 8, marginTop: 6 }}>
                      Apply
                    </Button>
                  </View>
                )}
              </View>

              {/* Bill Summary */}
              <View style={styles.billCard}>
                <Text style={styles.sectionTitle}>Bill Summary</Text>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Subtotal</Text>
                  <Text style={styles.billValue}>₹{calcs.subtotal.toFixed(2)}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Delivery Fee</Text>
                  <Text style={styles.billValue}>₹{calcs.deliveryFee.toFixed(2)}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Taxes & Charges</Text>
                  <Text style={styles.billValue}>₹{calcs.taxes.toFixed(2)}</Text>
                </View>
                {calcs.promoDiscount > 0 && (
                  <View style={styles.billRow}>
                    <Text style={[styles.billLabel, { color: Colors.success }]}>Promo Discount</Text>
                    <Text style={[styles.billValue, { color: Colors.success }]}>−₹{calcs.promoDiscount}</Text>
                  </View>
                )}
                <View style={[styles.billRow, styles.totalRow]}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>₹{calcs.total.toFixed(2)}</Text>
                </View>
              </View>

              <Button onPress={handleCheckout} fullWidth size="lg" icon={<ArrowRight size={18} color={Colors.white} />}>
                Proceed to Checkout
              </Button>
            </View>
          )}
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md },
  headerTitle: { fontSize: FontSizes['2xl'], fontWeight: '800', color: Colors.textPrimary },
  restaurantBanner: { backgroundColor: Colors.primaryBg, marginHorizontal: Spacing.base, borderRadius: Radius.lg, padding: Spacing.sm, marginBottom: Spacing.sm },
  restaurantBannerText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.primary },
  divider: { height: 1, backgroundColor: Colors.borderLight, marginHorizontal: Spacing.base },

  // Cart Item
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, gap: Spacing.md, backgroundColor: Colors.surface },
  itemImg: { width: 70, height: 64, borderRadius: Radius.md, overflow: 'hidden' },
  imgPlaceholder: { justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.borderLight },
  itemInfo: { flex: 1, gap: 4 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary, flex: 1 },
  itemPrice: { fontSize: FontSizes.xs, color: Colors.textMuted },
  itemTotal: { fontWeight: '800', color: Colors.textPrimary },
  qtyControls: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primaryBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.primary },
  qtyBtn: { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { fontSize: FontSizes.base, fontWeight: '700', color: Colors.primary },
  qtyNum: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.primary, minWidth: 24, textAlign: 'center' },

  // Footer
  footer: { padding: Spacing.base, gap: Spacing.base },
  sectionTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.sm },
  promoSection: {},
  promoRow: { flexDirection: 'row', alignItems: 'flex-start' },
  appliedPromo: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.successBg, padding: Spacing.md, borderRadius: Radius.lg },
  appliedPromoText: { flex: 1, fontSize: FontSizes.sm, fontWeight: '700', color: Colors.success },
  removePromo: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.error },
  billCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, gap: 10, ...Shadow.sm },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  billLabel: { fontSize: FontSizes.sm, color: Colors.textSecondary },
  billValue: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textPrimary },
  totalRow: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 10, marginTop: 4 },
  totalLabel: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary },
  totalValue: { fontSize: FontSizes.lg, fontWeight: '900', color: Colors.primary },

  // Empty
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: Spacing.base, gap: 12 },
  emptyTitle: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary },
  emptyText: { fontSize: FontSizes.sm, color: Colors.textMuted, textAlign: 'center' },
});
