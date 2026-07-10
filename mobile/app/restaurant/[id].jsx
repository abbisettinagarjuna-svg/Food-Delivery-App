import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Image, ActivityIndicator, SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, Star, Clock, ShoppingCart, Plus, Minus } from 'lucide-react-native';
import { useCartStore } from '../../store/cartStore';
import { VegBadge } from '../../components/ui/Badge';
import { API_BASE } from '../../constants/api';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

function MenuItemRow({ item, restaurant }) {
  const addItem = useCartStore(s => s.addItem);
  const removeItem = useCartStore(s => s.removeItem);
  const cartItems = useCartStore(s => s.items);
  const qty = cartItems.find(i => String(i.menuItemId) === String(item._id))?.quantity || 0;

  return (
    <View style={styles.menuItem}>
      <View style={styles.menuInfo}>
        <View style={styles.menuTop}>
          <VegBadge isVeg={item.isVeg !== false} />
          {item.isBestseller && (
            <View style={styles.bestsellerBadge}>
              <Text style={styles.bestsellerText}>⭐ Bestseller</Text>
            </View>
          )}
        </View>
        <Text style={styles.menuName}>{item.name}</Text>
        <Text style={styles.menuDesc} numberOfLines={2}>{item.description}</Text>
        <Text style={styles.menuPrice}>₹{item.price}</Text>
      </View>

      <View style={styles.menuRight}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.menuImage} />
        ) : (
          <View style={[styles.menuImage, { backgroundColor: Colors.borderLight, justifyContent: 'center', alignItems: 'center' }]}>
            <Text style={{ fontSize: 28 }}>🍽️</Text>
          </View>
        )}
        {qty === 0 ? (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => addItem(item, restaurant)}
            activeOpacity={0.8}
          >
            <Plus size={16} color={Colors.primary} />
            <Text style={styles.addBtnText}>ADD</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.qtyControl}>
            <TouchableOpacity onPress={() => removeItem(item._id)} style={styles.qtyBtn} activeOpacity={0.8}>
              <Minus size={14} color={Colors.primary} />
            </TouchableOpacity>
            <Text style={styles.qtyText}>{qty}</Text>
            <TouchableOpacity onPress={() => addItem(item, restaurant)} style={styles.qtyBtn} activeOpacity={0.8}>
              <Plus size={14} color={Colors.primary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

export default function RestaurantDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [restaurant, setRestaurant] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const cartItems = useCartStore(s => s.items);
  const totalQty = cartItems.reduce((s, i) => s + i.quantity, 0);
  const { subtotal } = useCartStore(s => s.getCalculations());

  useEffect(() => {
    const fetchRestaurant = async () => {
      try {
        const res = await fetch(`${API_BASE}/restaurants/${id}`);
        if (res.ok) setRestaurant(await res.json());
      } catch (err) {
        console.error('Fetch restaurant detail error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRestaurant();
  }, [id]);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  if (!restaurant) {
    return (
      <View style={styles.loading}>
        <Text style={styles.errorText}>Restaurant not found</Text>
      </View>
    );
  }

  // Group menu items by category
  const sections = [];
  const categoryMap = {};
  (restaurant.menuItems || []).forEach(item => {
    const cat = item.category || 'Main Menu';
    if (!categoryMap[cat]) { categoryMap[cat] = []; }
    categoryMap[cat].push(item);
  });
  Object.entries(categoryMap).forEach(([title, data]) => sections.push({ title, data }));

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <SectionList
        sections={sections}
        keyExtractor={item => item._id}
        stickySectionHeadersEnabled
        ListHeaderComponent={() => (
          <View>
            {/* Back Button + Hero Image */}
            <View style={styles.heroWrap}>
              <Image
                source={{ uri: restaurant.image || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600' }}
                style={styles.heroImage}
                resizeMode="cover"
              />
              <View style={styles.heroOverlay} />
              <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                <ChevronLeft size={22} color={Colors.white} />
              </TouchableOpacity>
              {restaurant.isClosed && (
                <View style={styles.closedBanner}>
                  <Text style={styles.closedText}>Restaurant Currently Closed</Text>
                </View>
              )}
            </View>

            {/* Restaurant Info */}
            <View style={styles.infoCard}>
              <Text style={styles.restName}>{restaurant.name}</Text>
              <Text style={styles.restCuisine}>{restaurant.cuisine || 'Multi-Cuisine'}</Text>
              <Text style={styles.restAddress} numberOfLines={1}>{restaurant.address}</Text>
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Star size={14} color={Colors.warning} fill={Colors.warning} />
                  <Text style={styles.metaText}>{restaurant.rating || '4.0'} Rating</Text>
                </View>
                <View style={styles.separator} />
                <View style={styles.metaItem}>
                  <Clock size={14} color={Colors.textMuted} />
                  <Text style={styles.metaText}>{restaurant.deliveryTime || 30} min</Text>
                </View>
                {restaurant.minOrder && (
                  <>
                    <View style={styles.separator} />
                    <Text style={styles.metaText}>₹{restaurant.minOrder} min order</Text>
                  </>
                )}
              </View>
            </View>
            <Text style={styles.menuHeading}>Menu</Text>
          </View>
        )}
        renderSectionHeader={({ section: { title } }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{title}</Text>
          </View>
        )}
        renderItem={({ item }) => <MenuItemRow item={item} restaurant={restaurant} />}
        contentContainerStyle={{ paddingBottom: totalQty > 0 ? 100 : 32 }}
        showsVerticalScrollIndicator={false}
      />

      {/* Floating Cart Button */}
      {totalQty > 0 && (
        <TouchableOpacity style={styles.cartFab} onPress={() => router.push('/(customer)/cart')} activeOpacity={0.9}>
          <View style={styles.cartFabInner}>
            <View style={styles.cartFabLeft}>
              <Text style={styles.cartFabQty}>{totalQty} item{totalQty > 1 ? 's' : ''}</Text>
            </View>
            <Text style={styles.cartFabCenter}>View Cart</Text>
            <Text style={styles.cartFabRight}>₹{subtotal}</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  errorText: { fontSize: FontSizes.base, color: Colors.textMuted },

  // Hero
  heroWrap: { height: 220, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.25)' },
  backBtn: { position: 'absolute', top: 48, left: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  closedBanner: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(239,68,68,0.9)', paddingVertical: 10, alignItems: 'center' },
  closedText: { color: Colors.white, fontWeight: '800', fontSize: FontSizes.sm },

  // Info Card
  infoCard: { backgroundColor: Colors.surface, marginHorizontal: Spacing.base, marginTop: -Spacing.xl, borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.md, marginBottom: Spacing.base },
  restName: { fontSize: FontSizes['2xl'], fontWeight: '900', color: Colors.textPrimary },
  restCuisine: { fontSize: FontSizes.sm, color: Colors.textMuted, marginTop: 2 },
  restAddress: { fontSize: FontSizes.xs, color: Colors.textMuted, marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, gap: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: FontSizes.xs, color: Colors.textSecondary, fontWeight: '600' },
  separator: { width: 1, height: 14, backgroundColor: Colors.border },
  menuHeading: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary, paddingHorizontal: Spacing.base, marginBottom: 4 },

  // Section
  sectionHeader: { backgroundColor: Colors.background, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sectionTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, textTransform: 'uppercase', letterSpacing: 0.5 },

  // Menu Item
  menuItem: { flexDirection: 'row', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.borderLight, gap: Spacing.md, backgroundColor: Colors.surface },
  menuInfo: { flex: 1, gap: 4 },
  menuTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bestsellerBadge: { backgroundColor: Colors.warningBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  bestsellerText: { fontSize: 10, fontWeight: '700', color: Colors.warning },
  menuName: { fontSize: FontSizes.base, fontWeight: '700', color: Colors.textPrimary },
  menuDesc: { fontSize: FontSizes.xs, color: Colors.textMuted, lineHeight: 16 },
  menuPrice: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, marginTop: 4 },
  menuRight: { width: 100, alignItems: 'center', gap: 8 },
  menuImage: { width: 90, height: 80, borderRadius: Radius.lg, overflow: 'hidden' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: Colors.primary, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 6 },
  addBtnText: { fontSize: FontSizes.xs, fontWeight: '800', color: Colors.primary },
  qtyControl: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primaryBg, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.primary },
  qtyBtn: { padding: 8 },
  qtyText: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.primary, minWidth: 24, textAlign: 'center' },

  // Cart FAB
  cartFab: { position: 'absolute', bottom: 16, left: Spacing.base, right: Spacing.base, backgroundColor: Colors.primary, borderRadius: Radius.xl, ...Shadow.lg },
  cartFabInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md },
  cartFabLeft: { backgroundColor: 'rgba(0,0,0,0.2)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  cartFabQty: { color: Colors.white, fontSize: FontSizes.xs, fontWeight: '700' },
  cartFabCenter: { color: Colors.white, fontSize: FontSizes.base, fontWeight: '800' },
  cartFabRight: { color: Colors.white, fontSize: FontSizes.base, fontWeight: '800' },
});
