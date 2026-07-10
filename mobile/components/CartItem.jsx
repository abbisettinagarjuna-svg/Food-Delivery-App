import React, { useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Plus, Minus, Trash2 } from 'lucide-react-native';
import { useCartStore } from '../store/cartStore';
import { VegBadge } from './ui/Badge';
import { Colors, Spacing, Radius, FontSizes, Shadow } from '../constants/theme';

// ─── Main Component ────────────────────────────────────────────────────────────
/**
 * CartItem
 *
 * Props:
 *  item: {
 *    menuItemId: string,
 *    name: string,
 *    price: number,
 *    quantity: number,
 *    image: string,
 *    isVeg: boolean,
 *  }
 */
export default function CartItem({ item }) {
  const { addItem, removeItem, restaurant } = useCartStore();

  const { menuItemId, name, price, quantity, image, isVeg } = item;

  // addItem needs an item-like shape with _id
  const handleIncrement = useCallback(() => {
    addItem({ _id: menuItemId, name, price, image, isVeg }, restaurant);
  }, [addItem, menuItemId, name, price, image, isVeg, restaurant]);

  const handleDecrement = useCallback(() => {
    removeItem(menuItemId);
  }, [removeItem, menuItemId]);

  const formattedPrice = `₹${price.toLocaleString('en-IN')}`;
  const formattedTotal = `₹${(price * quantity).toLocaleString('en-IN')}`;

  return (
    <View style={styles.container}>
      {/* Left: Image */}
      <View style={styles.imageWrap}>
        <Image
          source={{
            uri: image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=200',
          }}
          style={styles.image}
          resizeMode="cover"
        />
        {/* Veg / Non-veg badge overlaid at bottom-left of image */}
        <View style={styles.vegOverlay}>
          <VegBadge isVeg={isVeg} />
        </View>
      </View>

      {/* Middle: Details */}
      <View style={styles.details}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>

        {/* Price per unit */}
        <Text style={styles.unitPrice}>{formattedPrice} each</Text>

        {/* Row total */}
        <Text style={styles.totalPrice}>{formattedTotal}</Text>
      </View>

      {/* Right: Quantity controls */}
      <View style={styles.controls}>
        {/* Decrement / remove */}
        <TouchableOpacity
          style={[
            styles.qtyBtn,
            quantity === 1 ? styles.qtyBtnRemove : styles.qtyBtnMinus,
          ]}
          onPress={handleDecrement}
          activeOpacity={0.75}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          {quantity === 1 ? (
            <Trash2 size={13} color={Colors.error} strokeWidth={2.5} />
          ) : (
            <Minus size={13} color={Colors.primary} strokeWidth={2.5} />
          )}
        </TouchableOpacity>

        {/* Quantity badge */}
        <View style={styles.qtyBadge}>
          <Text style={styles.qtyText}>{quantity}</Text>
        </View>

        {/* Increment */}
        <TouchableOpacity
          style={[styles.qtyBtn, styles.qtyBtnPlus]}
          onPress={handleIncrement}
          activeOpacity={0.75}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Plus size={13} color={Colors.white} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadow.sm,
    marginBottom: Spacing.sm,
  },

  // Image
  imageWrap: {
    width: 60,
    height: 60,
    borderRadius: Radius.md,
    overflow: 'hidden',
    position: 'relative',
    flexShrink: 0,
    backgroundColor: Colors.borderLight,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  vegOverlay: {
    position: 'absolute',
    bottom: 3,
    left: 3,
    backgroundColor: Colors.white,
    borderRadius: 3,
    padding: 1,
  },

  // Details
  details: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    color: Colors.textPrimary,
    lineHeight: 18,
    marginBottom: 3,
  },
  unitPrice: {
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    marginBottom: 2,
  },
  totalPrice: {
    fontSize: FontSizes.base,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -0.2,
  },

  // Quantity controls column
  controls: {
    alignItems: 'center',
    gap: Spacing.xs,
    flexShrink: 0,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnPlus: {
    backgroundColor: Colors.primary,
  },
  qtyBtnMinus: {
    backgroundColor: Colors.primaryBg,
    borderWidth: 1,
    borderColor: 'rgba(255,107,53,0.2)',
  },
  qtyBtnRemove: {
    backgroundColor: Colors.errorBg,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
  },
  qtyBadge: {
    width: 28,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.borderLight,
    borderRadius: Radius.sm,
  },
  qtyText: {
    fontSize: FontSizes.sm,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
});
