import React, { useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {
  TriangleAlert,
  Lock,
  Trash2,
  X,
  Eye,
  EyeOff,
} from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { Colors, Spacing, Radius, FontSizes } from '../constants/theme';

// ─── Warning bullet ────────────────────────────────────────────────────────────
function WarningItem({ text }) {
  return (
    <View style={styles.warnItem}>
      <View style={styles.warnDot} />
      <Text style={styles.warnItemText}>{text}</Text>
    </View>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function DeleteAccountModal({ visible, onClose }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const { deleteAccount, loading } = useAuthStore();

  const handleDelete = useCallback(async () => {
    setError('');

    if (!password.trim()) {
      setError('Please enter your password to confirm account deletion.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    // Final confirmation alert
    Alert.alert(
      'Permanently Delete Account?',
      'This action cannot be undone. All your orders, addresses, and data will be permanently erased.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteAccount(password);
            if (!result.success) {
              setError(result.message || 'Deletion failed. Please check your password and try again.');
            }
            // On success authStore clears state so the app will navigate away automatically
          },
        },
      ]
    );
  }, [password, deleteAccount]);

  const handleClose = useCallback(() => {
    if (loading) return;
    setPassword('');
    setError('');
    setShowPassword(false);
    onClose();
  }, [loading, onClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Backdrop */}
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={handleClose}
        />

        {/* Sheet */}
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.dangerIconWrap}>
                <Trash2 size={20} color={Colors.error} strokeWidth={2.2} />
              </View>
              <Text style={styles.headerTitle}>Delete Account</Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={handleClose}
              disabled={loading}
            >
              <X size={20} color={Colors.textSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Warning banner */}
            <View style={styles.warningBanner}>
              <View style={styles.warningIconRow}>
                <TriangleAlert size={22} color={Colors.error} strokeWidth={2} />
                <Text style={styles.warningTitle}>
                  This action is irreversible
                </Text>
              </View>
              <View style={styles.warnList}>
                <WarningItem text="All your personal data will be permanently deleted" />
                <WarningItem text="Your order history and receipts will be erased" />
                <WarningItem text="Saved addresses and preferences will be lost" />
                <WarningItem text="Any pending refunds may be forfeited" />
              </View>
            </View>

            {/* Explanation */}
            <Text style={styles.explanation}>
              To confirm account deletion, please enter your current password
              below. This helps us verify your identity before permanently
              removing your account.
            </Text>

            {/* Password field */}
            <Text style={styles.label}>Confirm Password</Text>
            <View style={[styles.inputWrap, error ? styles.inputError : null]}>
              <Lock
                size={18}
                color={error ? Colors.error : Colors.textMuted}
                strokeWidth={2}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor={Colors.textMuted}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (error) setError('');
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleDelete}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showPassword ? (
                  <EyeOff size={18} color={Colors.textMuted} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={Colors.textMuted} strokeWidth={2} />
                )}
              </TouchableOpacity>
            </View>

            {/* Inline error */}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {/* Action buttons */}
            <View style={styles.actions}>
              {/* Cancel */}
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={handleClose}
                disabled={loading}
                activeOpacity={0.75}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              {/* Delete */}
              <TouchableOpacity
                style={[styles.deleteBtn, loading && styles.deleteBtnDisabled]}
                onPress={handleDelete}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <>
                    <Trash2 size={16} color={Colors.white} strokeWidth={2.5} />
                    <Text style={styles.deleteText}>Delete Account</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Legal note */}
            <Text style={styles.legalNote}>
              After deletion, you may request a data export within 30 days by
              contacting support@corior.app
            </Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex: { flex: 1 },

  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.overlay,
  },

  // Bottom sheet
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    paddingHorizontal: Spacing.xl,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
    paddingTop: Spacing.lg,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 20,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dangerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FontSizes.lg,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Warning banner
  warningBanner: {
    backgroundColor: Colors.errorBg,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    borderLeftWidth: 4,
    borderLeftColor: Colors.error,
  },
  warningIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  warningTitle: {
    fontSize: FontSizes.base,
    fontWeight: '800',
    color: Colors.error,
  },
  warnList: { gap: 6 },
  warnItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  warnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.error,
    marginTop: 5,
    flexShrink: 0,
  },
  warnItemText: {
    flex: 1,
    fontSize: FontSizes.xs,
    color: '#B91C1C',
    lineHeight: 18,
  },

  // Explanation
  explanation: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },

  // Password input
  label: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    height: 52,
    marginBottom: Spacing.xs,
  },
  inputError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorBg,
  },
  inputIcon: { marginRight: Spacing.sm },
  input: {
    flex: 1,
    fontSize: FontSizes.base,
    color: Colors.textPrimary,
    height: '100%',
  },
  eyeBtn: { paddingLeft: Spacing.sm },
  errorText: {
    fontSize: FontSizes.xs,
    color: Colors.error,
    fontWeight: '600',
    marginBottom: Spacing.md,
    marginTop: 2,
  },

  // Actions
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  cancelBtn: {
    flex: 1,
    height: 52,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: FontSizes.base,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  deleteBtn: {
    flex: 2,
    height: 52,
    borderRadius: Radius.lg,
    backgroundColor: Colors.error,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    shadowColor: Colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  deleteBtnDisabled: { opacity: 0.65 },
  deleteText: {
    fontSize: FontSizes.base,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: 0.2,
  },

  // Legal
  legalNote: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
});
