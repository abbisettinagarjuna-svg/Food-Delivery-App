import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  StyleSheet,
} from 'react-native';
import {
  ShoppingBag,
  CheckCircle,
  Flame,
  Bike,
  Home,
} from 'lucide-react-native';
import { Colors, Spacing, Radius, FontSizes } from '../constants/theme';

// ─── Step definitions ──────────────────────────────────────────────────────────
const STEPS = [
  {
    key: 'pending',
    label: 'Order\nPlaced',
    shortLabel: 'Placed',
    Icon: ShoppingBag,
  },
  {
    key: 'confirmed',
    label: 'Order\nConfirmed',
    shortLabel: 'Confirmed',
    Icon: CheckCircle,
  },
  {
    key: 'preparing',
    label: 'Being\nPrepared',
    shortLabel: 'Preparing',
    Icon: Flame,
  },
  {
    key: 'out_for_delivery',
    label: 'On the\nWay',
    shortLabel: 'On the Way',
    Icon: Bike,
  },
  {
    key: 'delivered',
    label: 'Delivered',
    shortLabel: 'Delivered',
    Icon: Home,
  },
];

// Map order status → step index (0-based)
const STATUS_INDEX = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  out_for_delivery: 3,
  delivered: 4,
  cancelled: -1, // special case
};

// ─── Single step node ─────────────────────────────────────────────────────────
function StepNode({ step, index, currentIndex, isCancelled, pulseAnim }) {
  const isCompleted = !isCancelled && index < currentIndex;
  const isCurrent = !isCancelled && index === currentIndex;
  const isFuture = isCancelled || index > currentIndex;

  // Background colour
  let bgColor = Colors.borderLight;           // future / cancelled
  if (isCompleted) bgColor = Colors.primary;
  if (isCurrent) bgColor = Colors.primary;

  // Icon colour
  let iconColor = Colors.textMuted;
  if (isCompleted || isCurrent) iconColor = Colors.white;
  if (isCancelled) iconColor = Colors.textMuted;

  const { Icon } = step;

  const nodeStyle = isCurrent
    ? [
        styles.stepNode,
        { backgroundColor: bgColor },
        {
          transform: [{ scale: pulseAnim }],
          shadowColor: Colors.primary,
          shadowOffset: { width: 0, height: 0 },
          shadowOpacity: pulseAnim.interpolate({
            inputRange: [1, 1.15],
            outputRange: [0.3, 0.65],
          }),
          shadowRadius: 10,
          elevation: 8,
        },
      ]
    : [styles.stepNode, { backgroundColor: bgColor }];

  return (
    <View style={styles.stepWrapper}>
      {/* Animated or static node */}
      <Animated.View style={nodeStyle}>
        {/* Completed checkmark ring for done steps */}
        {isCompleted && (
          <View style={styles.completedRing} />
        )}
        <Icon
          size={20}
          color={iconColor}
          strokeWidth={isCurrent ? 2.5 : 2}
        />
      </Animated.View>

      {/* Label */}
      <Text
        style={[
          styles.stepLabel,
          isCompleted && styles.stepLabelCompleted,
          isCurrent && styles.stepLabelCurrent,
          isFuture && styles.stepLabelFuture,
        ]}
        numberOfLines={2}
      >
        {step.label}
      </Text>
    </View>
  );
}

// ─── Connector line between steps ─────────────────────────────────────────────
function StepConnector({ filled }) {
  return (
    <View style={styles.connectorWrap}>
      <View style={[styles.connectorBase]} />
      {filled && <View style={styles.connectorFill} />}
    </View>
  );
}

// ─── Cancelled banner ────────────────────────────────────────────────────────
function CancelledBanner() {
  return (
    <View style={styles.cancelledBanner}>
      <View style={styles.cancelledIcon}>
        <ShoppingBag size={22} color={Colors.error} strokeWidth={2} />
      </View>
      <View style={styles.cancelledTextWrap}>
        <Text style={styles.cancelledTitle}>Order Cancelled</Text>
        <Text style={styles.cancelledSub}>
          This order has been cancelled. Contact support if you were charged.
        </Text>
      </View>
    </View>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function OrderStatusStepper({ status }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const currentIndex = STATUS_INDEX[status] ?? 0;
  const isCancelled = status === 'cancelled';

  // Pulse animation for the current active step
  useEffect(() => {
    if (isCancelled) return;

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [currentIndex, isCancelled, pulseAnim]);

  if (isCancelled) {
    return <CancelledBanner />;
  }

  return (
    <View style={styles.container}>
      {/* Step row */}
      <View style={styles.row}>
        {STEPS.map((step, index) => (
          <React.Fragment key={step.key}>
            {/* Step node */}
            <StepNode
              step={step}
              index={index}
              currentIndex={currentIndex}
              isCancelled={isCancelled}
              pulseAnim={index === currentIndex ? pulseAnim : new Animated.Value(1)}
            />

            {/* Connector (between steps) */}
            {index < STEPS.length - 1 && (
              <StepConnector filled={index < currentIndex} />
            )}
          </React.Fragment>
        ))}
      </View>

      {/* Current status label */}
      <View style={styles.statusLabelWrap}>
        <View style={styles.statusDot} />
        <Text style={styles.statusLabel}>
          {STEPS[currentIndex]?.shortLabel ?? ''}
        </Text>
      </View>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },

  // Step row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  // Step wrapper — label + node stacked vertically
  stepWrapper: {
    alignItems: 'center',
    width: 52,
  },

  // Step circle node
  stepNode: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    position: 'relative',
  },
  completedRing: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: 'rgba(255,107,53,0.3)',
  },

  // Labels
  stepLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 13,
  },
  stepLabelCompleted: {
    color: Colors.primary,
    fontWeight: '700',
  },
  stepLabelCurrent: {
    color: Colors.textPrimary,
    fontWeight: '800',
  },
  stepLabelFuture: {
    color: Colors.textMuted,
  },

  // Connector
  connectorWrap: {
    flex: 1,
    height: 3,
    marginBottom: 22, // push up to align with node centres
    position: 'relative',
    marginHorizontal: 2,
  },
  connectorBase: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.borderLight,
    borderRadius: 2,
  },
  connectorFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },

  // Status label strip
  statusLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.base,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.primaryBg,
    borderRadius: Radius.full,
    alignSelf: 'center',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  statusLabel: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.3,
  },

  // Cancelled banner
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: Colors.errorBg,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    borderLeftWidth: 4,
    borderLeftColor: Colors.error,
    margin: Spacing.sm,
  },
  cancelledIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  cancelledTextWrap: { flex: 1 },
  cancelledTitle: {
    fontSize: FontSizes.base,
    fontWeight: '800',
    color: Colors.error,
    marginBottom: 3,
  },
  cancelledSub: {
    fontSize: FontSizes.xs,
    color: '#B91C1C',
    lineHeight: 17,
  },
});
