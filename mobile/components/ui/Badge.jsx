import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Radius, Spacing, FontSizes } from '../../constants/theme';

export function Badge({ label, variant = 'default', size = 'sm', style }) {
  return (
    <View style={[styles.badge, styles[variant], style]}>
      <Text style={[styles.text, styles[`text_${variant}`], size === 'xs' && styles.textXs]}>
        {label}
      </Text>
    </View>
  );
}

export function VegBadge({ isVeg }) {
  return (
    <View style={[styles.vegBox, { borderColor: isVeg ? Colors.veg : Colors.nonVeg }]}>
      <View style={[styles.vegDot, { backgroundColor: isVeg ? Colors.veg : Colors.nonVeg }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  text: { fontSize: FontSizes.xs, fontWeight: '700', letterSpacing: 0.3 },
  textXs: { fontSize: 10 },

  // Variants
  default: { backgroundColor: Colors.borderLight },
  text_default: { color: Colors.textSecondary },

  primary: { backgroundColor: Colors.primaryBg },
  text_primary: { color: Colors.primary },

  success: { backgroundColor: Colors.successBg },
  text_success: { color: Colors.success },

  warning: { backgroundColor: Colors.warningBg },
  text_warning: { color: Colors.warning },

  error: { backgroundColor: Colors.errorBg },
  text_error: { color: Colors.error },

  info: { backgroundColor: Colors.infoBg },
  text_info: { color: Colors.info },

  // Veg indicator
  vegBox: { width: 16, height: 16, borderWidth: 1.5, borderRadius: 2, justifyContent: 'center', alignItems: 'center' },
  vegDot: { width: 8, height: 8, borderRadius: 4 },
});
