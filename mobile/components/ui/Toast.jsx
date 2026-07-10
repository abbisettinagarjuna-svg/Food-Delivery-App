import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCartStore } from '../../store/cartStore';
import { Colors, Radius, Spacing, FontSizes, Shadow } from '../../constants/theme';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react-native';

function ToastItem({ toast }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
    ]).start();
  }, []);

  const iconMap = {
    success: <CheckCircle size={16} color={Colors.success} />,
    error: <AlertCircle size={16} color={Colors.error} />,
    info: <Info size={16} color={Colors.info} />,
  };

  return (
    <Animated.View style={[styles.toast, styles[toast.type] || styles.success, { opacity, transform: [{ translateY }] }]}>
      <View style={styles.toastInner}>
        {iconMap[toast.type] || iconMap.success}
        <Text style={styles.toastText} numberOfLines={2}>{toast.message}</Text>
      </View>
    </Animated.View>
  );
}

export default function ToastContainer() {
  const toasts = useCartStore(s => s.toasts);
  const insets = useSafeAreaInsets();

  if (!toasts.length) return null;

  return (
    <View style={[styles.container, { top: insets.top + 10 }]} pointerEvents="none">
      {toasts.map(t => <ToastItem key={t.id} toast={t} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    ...Shadow.lg,
  },
  toastInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toastText: { flex: 1, fontSize: FontSizes.sm, fontWeight: '600', color: Colors.textPrimary },
  success: { backgroundColor: Colors.surface, borderLeftWidth: 3, borderLeftColor: Colors.success },
  error: { backgroundColor: Colors.surface, borderLeftWidth: 3, borderLeftColor: Colors.error },
  info: { backgroundColor: Colors.surface, borderLeftWidth: 3, borderLeftColor: Colors.info },
});
