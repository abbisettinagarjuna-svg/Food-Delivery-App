import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE } from '../constants/api';

export const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      restaurant: null,
      promoCode: null,
      promoDiscount: 0,
      cashbackAmount: 0,
      toasts: [],
      platformSettings: {
        commissionPercent: 15,
        deliveryBaseFee: 40,
        taxPercent: 5,
        isOpen: true,
      },

      showToast: (message, type = 'success') => {
        const id = Math.random().toString(36).substr(2, 9);
        set(state => ({ toasts: [...state.toasts, { id, message, type }] }));
        setTimeout(() => {
          set(state => ({ toasts: state.toasts.filter(t => t.id !== id) }));
        }, 3000);
      },

      addItem: (item, restaurant) => {
        const { items } = get();
        let updatedItems = [...items];
        const existingIndex = items.findIndex(
          i => String(i.menuItemId) === String(item._id)
        );
        if (existingIndex > -1) {
          updatedItems[existingIndex].quantity += 1;
        } else {
          updatedItems.push({
            menuItemId: item._id,
            name: item.name,
            price: item.price,
            image: item.image,
            isVeg: item.isVeg,
            quantity: 1,
            restaurantId: restaurant._id,
            restaurantName: restaurant.name,
            restaurantDeliveryTime: restaurant.deliveryTime || 30,
            restaurantOffers: restaurant.offers || [],
            restaurantIsClosed: restaurant.isClosed || false,
          });
        }
        set({ items: updatedItems, restaurant });
        get().showToast(`Added "${item.name}" to cart!`);
        return { success: true };
      },

      removeItem: (menuItemId) => {
        const { items } = get();
        const idx = items.findIndex(i => String(i.menuItemId) === String(menuItemId));
        if (idx === -1) return;
        let updatedItems = [...items];
        const item = updatedItems[idx];
        if (item.quantity > 1) {
          updatedItems[idx] = { ...item, quantity: item.quantity - 1 };
        } else {
          updatedItems.splice(idx, 1);
        }
        set({
          items: updatedItems,
          restaurant: updatedItems.length === 0 ? null : get().restaurant,
          promoCode: updatedItems.length === 0 ? null : get().promoCode,
          promoDiscount: updatedItems.length === 0 ? 0 : get().promoDiscount,
          cashbackAmount: updatedItems.length === 0 ? 0 : get().cashbackAmount,
        });
      },

      clearCart: () => set({ items: [], restaurant: null, promoCode: null, promoDiscount: 0, cashbackAmount: 0 }),

      applyPromo: (code) => {
        const { items } = get();
        if (items.length === 0) return { success: false, message: 'Cart is empty' };
        const { subtotal } = get().getCalculationsWithoutPromo();
        const normalizedCode = code.trim().toUpperCase();

        if (normalizedCode === 'WELCOME50') {
          if (subtotal < 200) return { success: false, message: 'Minimum order ₹200 for WELCOME50' };
          set({ promoCode: 'WELCOME50', promoDiscount: 50 });
          get().showToast('Flat ₹50 discount applied!');
          return { success: true };
        }
        if (normalizedCode === 'QUICK20') {
          if (subtotal < 400) return { success: false, message: 'Minimum order ₹400 for QUICK20' };
          const discount = Math.round(subtotal * 0.2);
          set({ promoCode: 'QUICK20', promoDiscount: discount, cashbackAmount: 0 });
          get().showToast('20% discount applied!');
          return { success: true };
        }
        if (normalizedCode === 'CASHBACK50') {
          if (subtotal < 200) return { success: false, message: 'Minimum order ₹200 for CASHBACK50' };
          set({ promoCode: 'CASHBACK50', promoDiscount: 0, cashbackAmount: 50 });
          get().showToast('₹50 cashback will be added after checkout!');
          return { success: true };
        }

        // Restaurant-specific codes
        for (const item of items) {
          if (item.restaurantOffers) {
            const found = item.restaurantOffers.find(
              o => o.code.toUpperCase() === normalizedCode && o.active
            );
            if (found) {
              const restaurantItems = items.filter(
                i => String(i.restaurantId) === String(item.restaurantId)
              );
              const restaurantSubtotal = restaurantItems.reduce(
                (sum, i) => sum + i.price * i.quantity, 0
              );
              if (restaurantSubtotal < found.minAmount) {
                return { success: false, message: `Minimum ₹${found.minAmount} required` };
              }
              const discount = Math.min(found.discount, restaurantSubtotal);
              set({ promoCode: found.code, promoDiscount: discount, cashbackAmount: 0 });
              get().showToast(`Applied ${found.code}! Saved ₹${discount}`);
              return { success: true };
            }
          }
        }
        return { success: false, message: 'Invalid promo code' };
      },

      removePromo: () => set({ promoCode: null, promoDiscount: 0, cashbackAmount: 0 }),

      fetchPlatformSettings: async () => {
        try {
          const res = await fetch(`${API_BASE}/auth/platform-settings`);
          if (res.ok) {
            const data = await res.json();
            set({ platformSettings: data });
          }
        } catch (err) {
          console.error('Error fetching platform settings:', err);
        }
      },

      getCalculationsWithoutPromo: () => {
        const { items, platformSettings } = get();
        const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const uniqueRestaurants = {};
        items.forEach(item => {
          if (!uniqueRestaurants[item.restaurantId]) {
            uniqueRestaurants[item.restaurantId] = { deliveryTime: item.restaurantDeliveryTime || 30 };
          }
        });
        const baseFee = platformSettings?.deliveryBaseFee || 40;
        let deliveryFee = 0;
        const restaurantFees = {};
        Object.keys(uniqueRestaurants).forEach(rId => {
          const fee = baseFee + Math.floor(uniqueRestaurants[rId].deliveryTime / 10) * 5;
          restaurantFees[rId] = fee;
          deliveryFee += fee;
        });
        const taxPercent = platformSettings?.taxPercent || 5;
        const taxes = Math.round(subtotal * (taxPercent / 100) * 100) / 100;
        return { subtotal, deliveryFee, taxes, restaurantFees };
      },

      getCalculations: () => {
        const { subtotal, deliveryFee, taxes, restaurantFees } = get().getCalculationsWithoutPromo();
        const { promoDiscount } = get();
        const total = Math.max(0, subtotal + deliveryFee + taxes - promoDiscount);
        return { subtotal, deliveryFee, taxes, promoDiscount, total, restaurantFees };
      },
    }),
    {
      name: 'corior-cart',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({
        items: state.items,
        restaurant: state.restaurant,
        promoCode: state.promoCode,
        promoDiscount: state.promoDiscount,
        cashbackAmount: state.cashbackAmount,
      }),
    }
  )
);
