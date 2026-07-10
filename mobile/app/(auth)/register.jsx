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
import {
  User,
  Mail,
  Lock,
  Phone,
  Eye,
  EyeOff,
  Building2,
  MapPin,
  FileText,
  Truck,
  Hash,
  CreditCard,
  ChefHat,
  CheckCircle2,
} from 'lucide-react-native';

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

// ─── Role config ─────────────────────────────────────────────────────────────
const ROLES = [
  {
    key: 'customer',
    label: 'Customer',
    emoji: '🍕',
    description: 'Order food from restaurants',
    apiRole: 'customer',
    route: '/(customer)/home',
  },
  {
    key: 'restaurant',
    label: 'Restaurant',
    emoji: '🏪',
    description: 'List & manage your restaurant',
    apiRole: 'restaurant',
    route: '/restaurant-dashboard',
  },
  {
    key: 'rider',
    label: 'Rider',
    emoji: '🛵',
    description: 'Deliver orders & earn money',
    apiRole: 'delivery',
    route: '/rider',
  },
];

const VEHICLE_TYPES = ['Bicycle', 'Motorcycle', 'Scooter', 'Car', 'Van'];

// ─── Decorative circle ────────────────────────────────────────────────────────
function Circle({ size, top, left, right, opacity = 0.12 }) {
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

// ─── Vehicle type picker ──────────────────────────────────────────────────────
function VehicleTypePicker({ value, onChange, error }) {
  return (
    <View style={pickerStyles.container}>
      <Text style={pickerStyles.label}>Vehicle Type</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={pickerStyles.row}
      >
        {VEHICLE_TYPES.map((type) => {
          const selected = value === type;
          return (
            <TouchableOpacity
              key={type}
              onPress={() => onChange(type)}
              activeOpacity={0.8}
              style={[
                pickerStyles.chip,
                selected && pickerStyles.chipSelected,
              ]}
            >
              {selected && (
                <CheckCircle2
                  size={13}
                  color={Colors.white}
                  strokeWidth={2.5}
                  style={{ marginRight: 4 }}
                />
              )}
              <Text
                style={[
                  pickerStyles.chipText,
                  selected && pickerStyles.chipTextSelected,
                ]}
              >
                {type}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {error ? <Text style={pickerStyles.error}>{error}</Text> : null}
    </View>
  );
}

const pickerStyles = StyleSheet.create({
  container: { marginBottom: Spacing.base },
  label: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  row: { gap: Spacing.sm, paddingVertical: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  chipTextSelected: { color: Colors.white },
  error: {
    fontSize: FontSizes.xs,
    color: Colors.error,
    marginTop: Spacing.xs,
  },
});

// ─── Main Component ───────────────────────────────────────────────────────────
export default function RegisterScreen() {
  const router = useRouter();
  const { register, loading, error } = useAuthStore();

  // ── Role tab ─────────────────────────────────────────────────────────────────
  const [selectedRole, setSelectedRole] = useState('customer');

  // ── Common fields ─────────────────────────────────────────────────────────────
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ── Restaurant extra fields ───────────────────────────────────────────────────
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantAddress, setRestaurantAddress] = useState('');
  const [gstin, setGstin] = useState('');

  // ── Rider extra fields ────────────────────────────────────────────────────────
  const [vehicleType, setVehicleType] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [drivingLicense, setDrivingLicense] = useState('');

  // ── Field errors ──────────────────────────────────────────────────────────────
  const [fieldErrors, setFieldErrors] = useState({});

  const clearFieldError = (key) => {
    if (fieldErrors[key]) setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // ── Validation ────────────────────────────────────────────────────────────────
  const validate = useCallback(() => {
    const errs = {};

    // Common
    if (!name.trim()) errs.name = 'Full name is required';
    if (!email.trim()) errs.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      errs.email = 'Enter a valid email address';
    if (!phone.trim()) errs.phone = 'Phone number is required';
    else if (!/^\+?[\d\s\-]{7,15}$/.test(phone.trim()))
      errs.phone = 'Enter a valid phone number';
    if (!password) errs.password = 'Password is required';
    else if (password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (!confirmPassword) errs.confirmPassword = 'Please confirm your password';
    else if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match';

    // Restaurant
    if (selectedRole === 'restaurant') {
      if (!restaurantName.trim()) errs.restaurantName = 'Restaurant name is required';
      if (!restaurantAddress.trim()) errs.restaurantAddress = 'Restaurant address is required';
      if (gstin.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim()))
        errs.gstin = 'Enter a valid 15-digit GSTIN';
    }

    // Rider
    if (selectedRole === 'rider') {
      if (!vehicleType) errs.vehicleType = 'Please select a vehicle type';
      if (!vehicleNumber.trim()) errs.vehicleNumber = 'Vehicle registration number is required';
      if (!drivingLicense.trim()) errs.drivingLicense = 'Driving license number is required';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }, [
    name, email, phone, password, confirmPassword,
    selectedRole, restaurantName, restaurantAddress, gstin,
    vehicleType, vehicleNumber, drivingLicense,
  ]);

  // ── Submit ────────────────────────────────────────────────────────────────────
  const handleRegister = useCallback(async () => {
    if (!validate()) return;

    const roleConfig = ROLES.find((r) => r.key === selectedRole);
    const apiRole = roleConfig?.apiRole ?? 'customer';

    // Build partner details based on role
    let partnerDetails = {};
    if (selectedRole === 'restaurant') {
      partnerDetails = {
        restaurantName: restaurantName.trim(),
        restaurantAddress: restaurantAddress.trim(),
        ...(gstin.trim() ? { gstin: gstin.trim().toUpperCase() } : {}),
      };
    } else if (selectedRole === 'rider') {
      partnerDetails = {
        vehicleType,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
        drivingLicense: drivingLicense.trim().toUpperCase(),
      };
    }

    const result = await register(
      name.trim(),
      email.trim().toLowerCase(),
      password,
      phone.trim(),
      apiRole,
      partnerDetails,
    );

    if (result?.success) {
      router.replace(roleConfig?.route ?? '/(customer)/home');
    }
  }, [
    validate, selectedRole, name, email, password, phone,
    restaurantName, restaurantAddress, gstin,
    vehicleType, vehicleNumber, drivingLicense,
    register, router,
  ]);

  const goToLogin = () => router.push('/(auth)/login');

  // ── Render ─────────────────────────────────────────────────────────────────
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
        {/* ── Compact Hero ─────────────────────────────────────────────────── */}
        <View style={styles.hero}>
          <Circle size={150} top={-40} left={-40} />
          <Circle size={100} top={10}  right={-20} opacity={0.09} />

          <View style={styles.logoContainer}>
            <View style={styles.logoIconWrap}>
              <ChefHat size={28} color={Colors.primary} strokeWidth={2.5} />
            </View>
            <Text style={styles.logoText}>Corior</Text>
          </View>

          <Text style={styles.heroTagline}>Create your account</Text>
          <Text style={styles.heroSub}>Join thousands enjoying great food</Text>

          <View style={styles.wave} />
        </View>

        {/* ── Role Tabs ─────────────────────────────────────────────────────── */}
        <View style={styles.tabsCard}>
          <Text style={styles.tabsLabel}>I want to join as</Text>
          <View style={styles.tabsRow}>
            {ROLES.map((role) => {
              const isActive = selectedRole === role.key;
              return (
                <TouchableOpacity
                  key={role.key}
                  onPress={() => {
                    setSelectedRole(role.key);
                    setFieldErrors({});
                  }}
                  activeOpacity={0.8}
                  style={[styles.tab, isActive && styles.tabActive]}
                >
                  <Text style={styles.tabEmoji}>{role.emoji}</Text>
                  <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                    {role.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Role description badge */}
          <View style={styles.roleDescBadge}>
            <Text style={styles.roleDescText}>
              {ROLES.find((r) => r.key === selectedRole)?.description}
            </Text>
          </View>
        </View>

        {/* ── Form Card ─────────────────────────────────────────────────────── */}
        <View style={styles.card}>
          {/* Global error */}
          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>⚠️  {error}</Text>
            </View>
          ) : null}

          {/* ─ Section: Basic Info ─ */}
          <SectionHeader title="Personal Details" />

          <Input
            label="Full Name"
            placeholder="John Doe"
            value={name}
            onChangeText={(t) => { setName(t); clearFieldError('name'); }}
            leftIcon={<User size={18} color={Colors.textMuted} strokeWidth={2} />}
            error={fieldErrors.name}
            style={styles.inputSpacing}
            autoCapitalize="words"
          />

          <Input
            label="Email Address"
            placeholder="you@example.com"
            value={email}
            onChangeText={(t) => { setEmail(t); clearFieldError('email'); }}
            keyboardType="email-address"
            leftIcon={<Mail size={18} color={Colors.textMuted} strokeWidth={2} />}
            error={fieldErrors.email}
            style={styles.inputSpacing}
          />

          <Input
            label="Phone Number"
            placeholder="+91 98765 43210"
            value={phone}
            onChangeText={(t) => { setPhone(t); clearFieldError('phone'); }}
            keyboardType="phone-pad"
            leftIcon={<Phone size={18} color={Colors.textMuted} strokeWidth={2} />}
            error={fieldErrors.phone}
            style={styles.inputSpacing}
            autoCapitalize="none"
          />

          {/* ─ Section: Security ─ */}
          <SectionHeader title="Security" />

          <Input
            label="Password"
            placeholder="Minimum 6 characters"
            value={password}
            onChangeText={(t) => { setPassword(t); clearFieldError('password'); clearFieldError('confirmPassword'); }}
            secureTextEntry={!showPassword}
            leftIcon={<Lock size={18} color={Colors.textMuted} strokeWidth={2} />}
            rightIcon={
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showPassword
                  ? <EyeOff size={18} color={Colors.textMuted} strokeWidth={2} />
                  : <Eye size={18} color={Colors.textMuted} strokeWidth={2} />
                }
              </TouchableOpacity>
            }
            error={fieldErrors.password}
            style={styles.inputSpacing}
          />

          <Input
            label="Confirm Password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChangeText={(t) => { setConfirmPassword(t); clearFieldError('confirmPassword'); }}
            secureTextEntry={!showConfirmPassword}
            leftIcon={<Lock size={18} color={Colors.textMuted} strokeWidth={2} />}
            rightIcon={
              <TouchableOpacity
                onPress={() => setShowConfirmPassword((v) => !v)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                {showConfirmPassword
                  ? <EyeOff size={18} color={Colors.textMuted} strokeWidth={2} />
                  : <Eye size={18} color={Colors.textMuted} strokeWidth={2} />
                }
              </TouchableOpacity>
            }
            error={fieldErrors.confirmPassword}
            style={styles.inputSpacing}
          />

          {/* ── Restaurant Partner Extra Fields ─────────────────────────────── */}
          {selectedRole === 'restaurant' && (
            <>
              <SectionHeader title="Restaurant Details" accent />

              <Input
                label="Restaurant Name"
                placeholder="e.g. Spice Garden"
                value={restaurantName}
                onChangeText={(t) => { setRestaurantName(t); clearFieldError('restaurantName'); }}
                leftIcon={<Building2 size={18} color={Colors.textMuted} strokeWidth={2} />}
                error={fieldErrors.restaurantName}
                style={styles.inputSpacing}
                autoCapitalize="words"
              />

              <Input
                label="Restaurant Address"
                placeholder="Full address with city & pincode"
                value={restaurantAddress}
                onChangeText={(t) => { setRestaurantAddress(t); clearFieldError('restaurantAddress'); }}
                leftIcon={<MapPin size={18} color={Colors.textMuted} strokeWidth={2} />}
                error={fieldErrors.restaurantAddress}
                style={styles.inputSpacing}
                multiline
                numberOfLines={2}
                autoCapitalize="sentences"
              />

              <Input
                label="GSTIN (Optional)"
                placeholder="e.g. 22AAAAA0000A1Z5"
                value={gstin}
                onChangeText={(t) => { setGstin(t.toUpperCase()); clearFieldError('gstin'); }}
                leftIcon={<FileText size={18} color={Colors.textMuted} strokeWidth={2} />}
                error={fieldErrors.gstin}
                style={styles.inputSpacing}
                autoCapitalize="characters"
              />

              <View style={styles.infoBox}>
                <Text style={styles.infoBoxText}>
                  📋 Your restaurant listing will be reviewed within 24–48 hours before going live.
                </Text>
              </View>
            </>
          )}

          {/* ── Rider Extra Fields ───────────────────────────────────────────── */}
          {selectedRole === 'rider' && (
            <>
              <SectionHeader title="Vehicle Details" accent />

              <VehicleTypePicker
                value={vehicleType}
                onChange={(t) => { setVehicleType(t); clearFieldError('vehicleType'); }}
                error={fieldErrors.vehicleType}
              />

              <Input
                label="Vehicle Registration Number"
                placeholder="e.g. MH 12 AB 1234"
                value={vehicleNumber}
                onChangeText={(t) => { setVehicleNumber(t.toUpperCase()); clearFieldError('vehicleNumber'); }}
                leftIcon={<Truck size={18} color={Colors.textMuted} strokeWidth={2} />}
                error={fieldErrors.vehicleNumber}
                style={styles.inputSpacing}
                autoCapitalize="characters"
              />

              <Input
                label="Driving License Number"
                placeholder="e.g. DL1234567890123"
                value={drivingLicense}
                onChangeText={(t) => { setDrivingLicense(t.toUpperCase()); clearFieldError('drivingLicense'); }}
                leftIcon={<CreditCard size={18} color={Colors.textMuted} strokeWidth={2} />}
                error={fieldErrors.drivingLicense}
                style={styles.inputSpacing}
                autoCapitalize="characters"
              />

              <View style={styles.infoBox}>
                <Text style={styles.infoBoxText}>
                  🛵 Your rider profile will be verified. Keep documents handy for identity checks.
                </Text>
              </View>
            </>
          )}

          {/* ── Submit ──────────────────────────────────────────────────────── */}
          <Button
            onPress={handleRegister}
            loading={loading}
            fullWidth
            size="lg"
            style={styles.submitBtn}
          >
            Create Account
          </Button>

          {/* ── Divider ─────────────────────────────────────────────────────── */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>already a member?</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* ── Login link ──────────────────────────────────────────────────── */}
          <TouchableOpacity
            style={styles.loginRow}
            onPress={goToLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.loginPrompt}>Have an account?</Text>
            <Text style={styles.loginLink}>  Sign In →</Text>
          </TouchableOpacity>
        </View>

        {/* ── Footer ─────────────────────────────────────────────────────────── */}
        <Text style={styles.footerNote}>
          By creating an account, you agree to our{' '}
          <Text style={styles.footerLink}>Terms of Service</Text>
          {' '}and{' '}
          <Text style={styles.footerLink}>Privacy Policy</Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Section Header helper ────────────────────────────────────────────────────
function SectionHeader({ title, accent = false }) {
  return (
    <View style={sectionStyles.row}>
      <View style={[sectionStyles.bar, accent && sectionStyles.barAccent]} />
      <Text style={[sectionStyles.title, accent && sectionStyles.titleAccent]}>{title}</Text>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.base,
    marginTop: Spacing.sm,
  },
  bar: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: Colors.textMuted,
    marginRight: Spacing.sm,
  },
  barAccent: { backgroundColor: Colors.primary },
  title: {
    fontSize: FontSizes.sm,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  titleAccent: { color: Colors.primary },
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const HERO_HEIGHT = height * 0.26;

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
    paddingTop: Platform.OS === 'ios' ? 52 : StatusBar.currentHeight + 16,
    paddingHorizontal: Spacing.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  logoIconWrap: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.md,
  },
  logoText: {
    fontSize: FontSizes['2xl'],
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: -0.5,
  },
  heroTagline: {
    fontSize: FontSizes.xl,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: Spacing.xs,
  },
  heroSub: {
    fontSize: FontSizes.sm,
    color: 'rgba(255,255,255,0.78)',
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

  // ── Role Tabs Card ─────────────────────────────────────────────────────────
  tabsCard: {
    marginHorizontal: Spacing.base,
    marginTop: -Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius['2xl'],
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    marginBottom: Spacing.md,
    ...Shadow.md,
  },
  tabsLabel: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
    gap: Spacing.xs,
  },
  tabActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryBg,
  },
  tabEmoji: {
    fontSize: 22,
  },
  tabLabel: {
    fontSize: FontSizes.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  tabLabelActive: {
    color: Colors.primary,
  },
  roleDescBadge: {
    backgroundColor: Colors.primaryBg,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '33',
  },
  roleDescText: {
    fontSize: FontSizes.sm,
    color: Colors.primary,
    fontWeight: '600',
    textAlign: 'center',
  },

  // ── Form Card ──────────────────────────────────────────────────────────────
  card: {
    marginHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    borderRadius: Radius['2xl'],
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing['2xl'],
    ...Shadow.lg,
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

  // ── Info box ──────────────────────────────────────────────────────────────
  infoBox: {
    backgroundColor: Colors.infoBg,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: Colors.info,
  },
  infoBoxText: {
    color: Colors.info,
    fontSize: FontSizes.sm,
    fontWeight: '500',
    lineHeight: 20,
  },

  // ── Submit button ─────────────────────────────────────────────────────────
  submitBtn: {
    borderRadius: Radius.xl,
    marginTop: Spacing.md,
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
    fontSize: FontSizes.xs,
    fontWeight: '500',
  },

  // ── Login link ────────────────────────────────────────────────────────────
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Radius.xl,
    backgroundColor: Colors.primaryBg,
  },
  loginPrompt: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  loginLink: {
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
