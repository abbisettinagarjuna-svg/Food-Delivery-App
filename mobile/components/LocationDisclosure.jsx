import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Dimensions,
} from 'react-native';
import { MapPin, Navigation, Clock, ShieldCheck } from 'lucide-react-native';
import { Colors, Spacing, Radius, FontSizes } from '../constants/theme';

const { width } = Dimensions.get('window');

// ─── Feature row helper ────────────────────────────────────────────────────────
function FeatureRow({ icon, title, description }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIconWrap}>{icon}</View>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDesc}>{description}</Text>
      </View>
    </View>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function LocationDisclosure({ visible, onAccept, onDecline }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDecline}
    >
      {/* Backdrop */}
      <View style={styles.backdrop}>
        {/* Card */}
        <View style={styles.card}>
          {/* Hero section */}
          <View style={styles.hero}>
            {/* Decorative concentric circles */}
            <View style={styles.circleOuter}>
              <View style={styles.circleInner}>
                <View style={styles.iconCircle}>
                  <MapPin size={36} color={Colors.white} strokeWidth={2.2} />
                </View>
              </View>
            </View>
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={styles.title}>Allow Location Access</Text>
            <Text style={styles.subtitle}>
              Corior uses your location to provide a better food ordering
              experience. Here's how we use it:
            </Text>

            {/* Feature list */}
            <View style={styles.features}>
              <FeatureRow
                icon={<Navigation size={18} color={Colors.primary} strokeWidth={2} />}
                title="Find nearby restaurants"
                description="Discover great food options within your delivery radius"
              />
              <FeatureRow
                icon={<Clock size={18} color={Colors.info} strokeWidth={2} />}
                title="Real-time delivery tracking"
                description="Watch your order move from kitchen to your door on a live map"
              />
              <FeatureRow
                icon={<ShieldCheck size={18} color={Colors.success} strokeWidth={2} />}
                title="Accurate delivery address"
                description="Auto-fill your address for faster and error-free checkout"
              />
            </View>

            {/* Privacy note */}
            <View style={styles.privacyNote}>
              <Text style={styles.privacyText}>
                {'🔒  '}Your location is only accessed while using the app and is{' '}
                <Text style={styles.privacyBold}>never shared</Text> with third
                parties without your consent.
              </Text>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              {/* Deny — outline */}
              <TouchableOpacity
                style={styles.denyBtn}
                onPress={onDecline}
                activeOpacity={0.75}
              >
                <Text style={styles.denyText}>Deny</Text>
              </TouchableOpacity>

              {/* Allow — primary orange */}
              <TouchableOpacity
                style={styles.allowBtn}
                onPress={onAccept}
                activeOpacity={0.85}
              >
                <MapPin size={16} color={Colors.white} strokeWidth={2.5} />
                <Text style={styles.allowText}>Allow Location</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    paddingHorizontal: Spacing.base,
  },

  // Card
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.surface,
    borderRadius: Radius['2xl'],
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },

  // Hero
  hero: {
    height: 140,
    backgroundColor: Colors.primaryBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleOuter: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,107,53,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleInner: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(255,107,53,0.20)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },

  // Content
  content: {
    padding: Spacing.xl,
    paddingTop: Spacing.lg,
  },
  title: {
    fontSize: FontSizes['2xl'],
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: Spacing.xs,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },

  // Feature rows
  features: {
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  featureIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: FontSizes.xs,
    color: Colors.textSecondary,
    lineHeight: 17,
  },

  // Privacy note
  privacyNote: {
    backgroundColor: Colors.successBg,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: Colors.success,
  },
  privacyText: {
    fontSize: FontSizes.xs,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  privacyBold: {
    fontWeight: '700',
    color: Colors.success,
  },

  // Actions
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  denyBtn: {
    flex: 1,
    height: 50,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.transparent,
  },
  denyText: {
    fontSize: FontSizes.base,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  allowBtn: {
    flex: 2,
    height: 50,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  allowText: {
    fontSize: FontSizes.base,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 0.2,
  },
});
