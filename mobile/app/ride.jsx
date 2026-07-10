import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, MapPin, Navigation, Clock, Bike, Car, ArrowRight } from 'lucide-react-native';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { API_BASE } from '../constants/api';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../constants/theme';

const vehicleTypes = [
  { type: 'Motorcycle', icon: '🛵', desc: '1 passenger · ₹50 base', eta: '8 min' },
  { type: 'Auto', icon: '🛺', desc: '3 passengers · ₹80 base', eta: '12 min' },
  { type: 'Car', icon: '🚗', desc: '4 passengers · ₹150 base', eta: '15 min' },
];

export default function RideBookingScreen() {
  const router = useRouter();
  const { user, token, isAuthenticated } = useAuthStore();
  const { showToast } = useCartStore();
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('Motorcycle');
  const [note, setNote] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleBookRide = async () => {
    if (!isAuthenticated) { router.push('/(auth)/login'); return; }
    if (!pickup.trim() || !dropoff.trim()) {
      Alert.alert('Missing Info', 'Please enter both pickup and drop-off locations.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          type: 'ride',
          pickupAddress: pickup,
          deliveryAddress: dropoff,
          vehicleType: selectedVehicle,
          note,
          items: [],
          paymentMethod: 'cash',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Ride booked! Finding a rider for you...', 'success');
        router.replace(`/order/${data._id || data.order?._id}`);
      } else {
        Alert.alert('Booking Failed', data.message || 'Unable to book ride. Try again.');
      }
    } catch (err) {
      Alert.alert('Error', 'Network error. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Book a Ride</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>🛵</Text>
          <Text style={styles.heroTitle}>Where to?</Text>
          <Text style={styles.heroSub}>Quick rides & courier delivery within the city</Text>
        </View>

        {/* Location Inputs */}
        <View style={styles.locationCard}>
          <View style={styles.locationRow}>
            <View style={[styles.locationDot, { backgroundColor: Colors.success }]} />
            <Input
              placeholder="Pickup location"
              value={pickup}
              onChangeText={setPickup}
              leftIcon={<Navigation size={18} color={Colors.success} />}
              style={{ flex: 1 }}
            />
          </View>
          <View style={styles.locationLine} />
          <View style={styles.locationRow}>
            <View style={[styles.locationDot, { backgroundColor: Colors.primary }]} />
            <Input
              placeholder="Drop-off location"
              value={dropoff}
              onChangeText={setDropoff}
              leftIcon={<MapPin size={18} color={Colors.primary} />}
              style={{ flex: 1 }}
            />
          </View>
        </View>

        {/* Vehicle Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Select Vehicle</Text>
          <View style={styles.vehicleGrid}>
            {vehicleTypes.map(v => (
              <TouchableOpacity
                key={v.type}
                style={[styles.vehicleCard, selectedVehicle === v.type && styles.vehicleCardActive]}
                onPress={() => setSelectedVehicle(v.type)}
                activeOpacity={0.85}
              >
                <Text style={styles.vehicleEmoji}>{v.icon}</Text>
                <Text style={[styles.vehicleType, selectedVehicle === v.type && styles.vehicleTypeActive]}>
                  {v.type}
                </Text>
                <Text style={styles.vehicleDesc}>{v.desc}</Text>
                <View style={styles.vehicleEta}>
                  <Clock size={11} color={Colors.textMuted} />
                  <Text style={styles.vehicleEtaText}>{v.eta}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Note */}
        <View style={styles.section}>
          <Input
            label="Note for rider (optional)"
            placeholder="e.g. Ring the bell, handle with care..."
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Book Button */}
        <View style={styles.section}>
          <Button
            onPress={handleBookRide}
            loading={isLoading}
            fullWidth
            size="lg"
            icon={<ArrowRight size={18} color={Colors.white} />}
          >
            Book {selectedVehicle} Now
          </Button>
          <Text style={styles.disclaimer}>
            Estimated fare will be shown after rider accepts. Pay at drop-off.
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  content: { paddingBottom: 40, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingTop: Spacing.base },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center', ...Shadow.sm },
  headerTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },
  hero: { alignItems: 'center', paddingVertical: Spacing.lg },
  heroEmoji: { fontSize: 56 },
  heroTitle: { fontSize: FontSizes['2xl'], fontWeight: '900', color: Colors.textPrimary, marginTop: 8 },
  heroSub: { fontSize: FontSizes.sm, color: Colors.textMuted, marginTop: 4, textAlign: 'center' },
  locationCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginHorizontal: Spacing.base, ...Shadow.md, gap: 8 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locationDot: { width: 10, height: 10, borderRadius: 5 },
  locationLine: { width: 2, height: 16, backgroundColor: Colors.border, marginLeft: 4 },
  section: { paddingHorizontal: Spacing.base },
  sectionTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.md },
  vehicleGrid: { flexDirection: 'row', gap: Spacing.sm },
  vehicleCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.md, alignItems: 'center', borderWidth: 2, borderColor: Colors.border, ...Shadow.sm },
  vehicleCardActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryBg },
  vehicleEmoji: { fontSize: 28 },
  vehicleType: { fontSize: FontSizes.sm, fontWeight: '800', color: Colors.textPrimary, marginTop: 6 },
  vehicleTypeActive: { color: Colors.primary },
  vehicleDesc: { fontSize: 10, color: Colors.textMuted, textAlign: 'center', marginTop: 4 },
  vehicleEta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  vehicleEtaText: { fontSize: 10, color: Colors.textMuted, fontWeight: '600' },
  disclaimer: { fontSize: FontSizes.xs, color: Colors.textMuted, textAlign: 'center', marginTop: 12 },
});
