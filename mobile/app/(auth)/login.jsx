import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Mail, Lock, Eye, EyeOff, ChefHat, ArrowRight } from 'lucide-react-native';

import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  Colors,
  Spacing,
  FontSizes,
  Radius,
  Shadow,
} from '../../constants/theme';

const { width, height } = Dimensions.get('window');

// ─── Route helper ────────────────────────────────────────────────────────────
function getDashboardRoute(role) {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'restaurant':
      return '/restaurant-dashboard';
    case 'delivery':
      return '/rider';
    default:
      return '/(customer)/home';
  }
}

// ─── Decorative circle blob ───────────────────────────────────────────────────
function Circle({ size, top, left, right, opacity = 0.15 }) {
  return (
    <View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: Colors.white,
        top,
        left,
        right,
        opacity,
      }}
    />
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LoginScreen() {
  const router = useRouter();
  const { login, loading, error } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  // ── Validation ──────────────────────────────────────────────────────────────
  const validate = useCallback(() => {
    const errs = {};
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      errs.email = 'Enter a valid email address';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'Password must be at least 6 characters';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }, [email, password]);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleLogin = useCallback(async () => {
    if (!validate()) return;
    const result = await login(email.trim().toLowerCase(), password);
    if (result?.success) {
      const { user } = useAuthStore.getState();
      router.replace(getDashboardRoute(user?.role));
    }
  }, [email, password, login, router, validate]);

  // ── Navigate to Register ────────────────────────────────────────────────────
  const goToRegister = () => router.push('/(auth)/register');

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor={Colors.primary} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Header ───────────────────────────────────────────────────── */}
        <View style={styles.hero}>
          {/* Decorative blobs */}
          <Circle size={180} top={-60} left={-50} opacity={0.12} />
          <Circle size={120} top={20} right={-30} opacity={0.10} />
          <Circle size={80}  top={100} left={width * 0.4} opacity={0.08} />

          {/* Logo area */}
          <View style={styles.logoContainer}>
            <View style={styles.logoIconWrap}>
              <ChefHat size={32} color={Colors.primary} strokeWidth={2.5} />
            </View>
            <Text style={styles.logoText}>Corior</Text>
          </View>

          <Text style={styles.heroTagline}>
            Delicious food,{'\n'}delivered fast 🍽️
          </Text>
          <Text style={styles.heroSub}>
            Sign in to continue your food journey
          </Text>

          {/* Wave bottom shape */}
          <View style={styles.wave} />
        </View>

        {/* ── Form Card ─────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Welcome back</Text>
          <Text style={styles.cardSub}>Enter your credentials to continue</Text>

          {/* Global API error */}
          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>⚠️  {error}</Text>
            </View>
          ) : null}

          {/* Email */}
          <Input
            label="Email address"
            placeholder="you@example.com"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            keyboardType="email-address"
            leftIcon={<Mail size={18} color={Colors.textMuted} strokeWidth={2} />}
            error={fieldErrors.email}
            style={styles.inputSpacing}
          />

          {/* Password */}
          <Input
            label="Password"
            placeholder="Your password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
            }}
            secureTextEntry={!showPassword}
            leftIcon={<Lock size={18} color={Colors.textMuted} strokeWidth={2} />}
            rightIcon={
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showPassword ? (
                  <EyeOff size={18} color={Colors.textMuted} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={Colors.textMuted} strokeWidth={2} />
                )}
              </TouchableOpacity>
            }
            error={fieldErrors.password}
            style={styles.inputSpacing}
          />

          {/* Forgot password */}
          <TouchableOpacity style={styles.forgotWrap} activeOpacity={0.7}>
            <Text style={styles.forgotText}>Forgot your password?</Text>
          </TouchableOpacity>

          {/* Login button */}
          <Button
            onPress={handleLogin}
            loading={loading}
            fullWidth
            size="lg"
            style={styles.loginBtn}
            icon={!loading ? <ArrowRight size={18} color={Colors.white} strokeWidth={2.5} /> : null}
          >
            Sign In
          </Button>

          {/* ── Divider ─────────────────────────────────────────────────────── */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* ── Sign Up link ─────────────────────────────────────────────────── */}
          <TouchableOpacity
            style={styles.signupRow}
            onPress={goToRegister}
            activeOpacity={0.8}
          >
            <Text style={styles.signupPrompt}>Don't have an account?</Text>
            <Text style={styles.signupLink}>  Create one →</Text>
          </TouchableOpacity>
        </View>

        {/* ── Footer note ───────────────────────────────────────────────────── */}
        <Text style={styles.footerNote}>
          By continuing, you agree to our{' '}
          <Text style={styles.footerLink}>Terms of Service</Text>
          {' '}and{' '}
          <Text style={styles.footerLink}>Privacy Policy</Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const HERO_HEIGHT = height * 0.38;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: Spacing['3xl'],
  },

  // ── Hero ──────────────────────────────────────────────────────────────────
  hero: {
    height: HERO_HEIGHT,
    backgroundColor: Colors.primary,
    paddingTop: Platform.OS === 'ios' ? 56 : StatusBar.currentHeight + 20,
    paddingHorizontal: Spacing.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  logoIconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.md,
  },
  logoText: {
    fontSize: FontSizes['3xl'],
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: -0.5,
  },
  heroTagline: {
    fontSize: FontSizes['2xl'],
    fontWeight: '700',
    color: Colors.white,
    lineHeight: 34,
    marginBottom: Spacing.xs,
  },
  heroSub: {
    fontSize: FontSizes.base,
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '400',
  },
  wave: {
    position: 'absolute',
    bottom: -30,
    left: -20,
    right: -20,
    height: 60,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
  },

  // ── Card ──────────────────────────────────────────────────────────────────
  card: {
    marginHorizontal: Spacing.base,
    marginTop: -Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius['2xl'],
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing['2xl'],
    ...Shadow.lg,
  },
  cardTitle: {
    fontSize: FontSizes['2xl'],
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  cardSub: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },

  // ── Error banner ──────────────────────────────────────────────────────────
  errorBanner: {
    backgroundColor: Colors.errorBg,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.base,
    borderLeftWidth: 3,
    borderLeftColor: Colors.error,
  },
  errorBannerText: {
    color: Colors.error,
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },

  // ── Inputs ────────────────────────────────────────────────────────────────
  inputSpacing: {
    marginBottom: Spacing.base,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginBottom: Spacing.lg,
    marginTop: -Spacing.xs,
  },
  forgotText: {
    fontSize: FontSizes.sm,
    color: Colors.primary,
    fontWeight: '600',
  },

  // ── Buttons ───────────────────────────────────────────────────────────────
  loginBtn: {
    borderRadius: Radius.xl,
    ...Shadow.md,
    shadowColor: Colors.primary,
    shadowOpacity: 0.4,
  },

  // ── Divider ───────────────────────────────────────────────────────────────
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: Spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    marginHorizontal: Spacing.md,
    color: Colors.textMuted,
    fontSize: FontSizes.sm,
    fontWeight: '500',
  },

  // ── Sign up row ───────────────────────────────────────────────────────────
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primaryBg,
  },
  signupPrompt: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  signupLink: {
    fontSize: FontSizes.base,
    color: Colors.primary,
    fontWeight: '700',
  },

  // ── Footer ────────────────────────────────────────────────────────────────
  footerNote: {
    textAlign: 'center',
    marginTop: Spacing.xl,
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    paddingHorizontal: Spacing['2xl'],
    lineHeight: 18,
  },
  footerLink: {
    color: Colors.primary,
    fontWeight: '600',
  },
});
