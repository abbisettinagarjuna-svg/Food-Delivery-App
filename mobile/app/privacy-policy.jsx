import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ShieldCheck, ChevronLeft, Lock, Eye, Server, RefreshCw, Mail } from 'lucide-react-native';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../constants/theme';

function PolicySection({ icon, title, children }) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.iconWrap}>{icon}</View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      <Text style={styles.sectionBody}>{children}</Text>
    </View>
  );
}

export default function PrivacyPolicyScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <ShieldCheck size={40} color={Colors.primary} />
          </View>
          <Text style={styles.heroTitle}>Your Privacy Matters</Text>
          <Text style={styles.heroSub}>
            Effective Date: July 2025 · Corior Food Delivery & Ride Booking
          </Text>
        </View>

        <Text style={styles.intro}>
          At Corior, we are committed to protecting your personal data and ensuring transparency in how we collect, use, and share information. This Privacy Policy is crafted in full compliance with the Google Play Store Developer Program Policies and applicable data protection laws.
        </Text>

        <PolicySection icon={<Eye size={20} color={Colors.primary} />} title="1. Information We Collect">
          • Account Information: Name, email address, phone number, and encrypted password.{'\n'}
          • Location Data: We collect precise and approximate location data when the app is running in the foreground to facilitate food delivery tracking, rider navigation, and distance estimation.{'\n'}
          • Transaction & Order History: Details of your food orders, ride bookings, payment methods, and digital wallet balance.{'\n'}
          • KYC & Partner Documents: For Restaurant Partners and Delivery Riders, we collect identity documents (e.g., Driving License, GSTIN) solely for verification and compliance.
        </PolicySection>

        <PolicySection icon={<Server size={20} color={Colors.info} />} title="2. How We Use Your Data">
          • Providing Services: To process your orders, dispatch delivery riders, and enable real-time GPS tracking.{'\n'}
          • Account Management: To manage your digital wallet, addresses, and authentication sessions.{'\n'}
          • Safety & Security: To prevent fraud, verify driver identity, and maintain platform security.{'\n'}
          • Communication: To send transactional updates, order status notifications, and customer support replies.
        </PolicySection>

        <PolicySection icon={<Lock size={20} color={Colors.warning} />} title="3. Data Sharing & Disclosure">
          We never sell your personal information to third parties. We share data only when strictly necessary:{'\n'}
          • With Delivery Riders & Restaurants: Your name, delivery address, and phone number are shared with the specific restaurant and rider fulfilling your active order.{'\n'}
          • With Service Providers: Cloud hosting, secure payment gateways, and mapping services required for app functionality.{'\n'}
          • Legal Compliance: When required by law or to respond to valid legal process.
        </PolicySection>

        <PolicySection icon={<RefreshCw size={20} color={Colors.success} />} title="4. Data Retention & Account Deletion">
          In compliance with Google Play Account Deletion requirements, you have total control over your data:{'\n'}
          • In-App Deletion: You can permanently delete your account and all associated data directly within the app by navigating to Profile → Delete Account.{'\n'}
          • Data Erasure: Upon verification of your deletion request, your profile, addresses, wallet history, and authentication tokens are permanently erased. Transaction records required for financial accounting are anonymized.
        </PolicySection>

        <PolicySection icon={<Mail size={20} color={Colors.textSecondary} />} title="5. Contact Us & User Rights">
          You have the right to access, correct, or request the deletion of your personal data at any time. If you have any questions or concerns regarding this Privacy Policy, please contact our Data Protection Officer at:{'\n\n'}
          📧 Email: privacy@corior.com{'\n'}
          🏢 Address: Corior Technologies Pvt. Ltd., Bengaluru, Karnataka, India.
        </PolicySection>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center', ...Shadow.sm },
  headerTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },
  content: { paddingHorizontal: Spacing.base, paddingBottom: 40, gap: 16 },
  hero: { alignItems: 'center', paddingVertical: Spacing.lg },
  heroIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.primaryBg, justifyContent: 'center', alignItems: 'center', marginBottom: 12, ...Shadow.sm },
  heroTitle: { fontSize: FontSizes['2xl'], fontWeight: '900', color: Colors.textPrimary },
  heroSub: { fontSize: FontSizes.xs, color: Colors.textMuted, marginTop: 4 },
  intro: { fontSize: FontSizes.sm, color: Colors.textSecondary, lineHeight: 22, backgroundColor: Colors.surface, padding: Spacing.base, borderRadius: Radius.xl, ...Shadow.sm },
  sectionCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.sm, gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { width: 36, height: 36, borderRadius: Radius.lg, backgroundColor: Colors.borderLight, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, flex: 1 },
  sectionBody: { fontSize: FontSizes.sm, color: Colors.textSecondary, lineHeight: 22 },
});
