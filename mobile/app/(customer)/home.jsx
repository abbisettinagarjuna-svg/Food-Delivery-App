import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, FlatList, TextInput,
  TouchableOpacity, Image, Dimensions, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MapPin, Search, Sparkles, Bike, ChevronRight, Bell,
} from 'lucide-react-native';
import RestaurantCard from '../../components/RestaurantCard';
import { useAuthStore } from '../../store/authStore';
import { API_BASE } from '../../constants/api';
import { apiFetch } from '../../utils/apiFetch';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

const { width } = Dimensions.get('window');

const cuisines = [
  { name: 'Biryani', image: 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=120&h=120&fit=crop', tag: 'Biryani' },
  { name: 'Burgers', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=120&h=120&fit=crop', tag: 'Burgers' },
  { name: 'Pizza', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=120&h=120&fit=crop', tag: 'Pizza' },
  { name: 'Sushi', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=120&h=120&fit=crop', tag: 'Sushi' },
  { name: 'Healthy', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=120&h=120&fit=crop', tag: 'Healthy' },
  { name: 'Dosa', image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=120&h=120&fit=crop', tag: 'South Indian' },
  { name: 'Desserts', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=120&h=120&fit=crop', tag: 'Desserts' },
  { name: 'Noodles', image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=120&h=120&fit=crop', tag: 'Noodles' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [restaurants, setRestaurants] = useState([]);
  const [banners, setBanners] = useState([]);
  const [currentBanner, setCurrentBanner] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [foodAvailable, setFoodAvailable] = useState(true);
  const [rideAvailable, setRideAvailable] = useState(true);
  const bannerRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [restRes, bannerRes, availRes] = await Promise.all([
          apiFetch(`${API_BASE}/restaurants`),
          apiFetch(`${API_BASE}/restaurants/banners`),
          apiFetch(`${API_BASE}/auth/driver-availability`),
        ]);
        if (restRes.ok) {
          const d = await restRes.json();
          setRestaurants(d.slice(0, 6));
        }
        if (bannerRes.ok) setBanners(await bannerRes.json());
        if (availRes.ok) {
          const d = await availRes.json();
          setFoodAvailable(d.foodAvailable ?? true);
          setRideAvailable(d.rideAvailable ?? true);
        }
      } catch (err) {
        console.error('Home fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // Auto-scroll banners
  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setCurrentBanner(prev => {
        const next = (prev + 1) % banners.length;
        bannerRef.current?.scrollTo({ x: next * (width - Spacing.base * 2), animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [banners.length]);

  const handleSearch = () => {
    router.push(searchText.trim() ? `/restaurants?search=${encodeURIComponent(searchText)}` : '/restaurants');
  };

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hello, {firstName} 👋</Text>
            <View style={styles.locationRow}>
              <MapPin size={14} color={Colors.primary} />
              <Text style={styles.locationText}>Nandikotkur, AP</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.notifBtn} onPress={() => {}}>
            <Bell size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchWrap}>
          <Search size={18} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search restaurants or dishes..."
            placeholderTextColor={Colors.textMuted}
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={handleSearch} style={styles.searchBtn}>
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Action Cards */}
        <View style={styles.quickRow}>
          <TouchableOpacity style={styles.quickCard} onPress={() => router.push('/restaurants')} activeOpacity={0.85}>
            <View style={styles.quickContent}>
              <Text style={styles.quickTag}>Fast Food</Text>
              <Text style={styles.quickTitle}>Order Food</Text>
              <View style={styles.availRow}>
                <View style={[styles.dot, { backgroundColor: foodAvailable ? Colors.success : Colors.error }]} />
                <Text style={[styles.availText, { color: foodAvailable ? Colors.success : Colors.error }]}>
                  {foodAvailable ? 'Available' : 'Unavailable'}
                </Text>
              </View>
            </View>
            <View style={[styles.quickIcon, { backgroundColor: Colors.primaryBg }]}>
              <Sparkles size={22} color={Colors.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.quickCard, styles.quickCardYellow]} onPress={() => router.push('/ride')} activeOpacity={0.85}>
            <View style={styles.quickContent}>
              <Text style={[styles.quickTag, { color: '#D97706' }]}>Instant Ride</Text>
              <Text style={styles.quickTitle}>Book Ride</Text>
              <View style={styles.availRow}>
                <View style={[styles.dot, { backgroundColor: rideAvailable ? Colors.success : Colors.error }]} />
                <Text style={[styles.availText, { color: rideAvailable ? '#D97706' : Colors.error }]}>
                  {rideAvailable ? 'Available' : 'Unavailable'}
                </Text>
              </View>
            </View>
            <View style={[styles.quickIcon, { backgroundColor: '#FEF3C7' }]}>
              <Bike size={22} color="#D97706" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Banner Carousel */}
        {banners.length > 0 ? (
          <View style={styles.bannerSection}>
            <ScrollView
              ref={bannerRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.bannerScroll}
            >
              {banners.map((b, idx) => (
                <View key={b._id || idx} style={styles.bannerItem}>
                  <Image source={{ uri: b.imageUrl }} style={styles.bannerImage} resizeMode="cover" />
                  <View style={styles.bannerOverlay} />
                  <View style={styles.bannerContent}>
                    <Text style={styles.bannerTitle}>{b.title || 'Corior Delivery'}</Text>
                    <Text style={styles.bannerSub}>Fresh meals delivered in 25 min. Free delivery over ₹200!</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.bannerDots}>
              {banners.map((_, i) => (
                <View key={i} style={[styles.bannerDot, i === currentBanner && styles.bannerDotActive]} />
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.heroBanner}>
            <View style={styles.heroContent}>
              <Text style={styles.heroTag}>🍔 Corior Delivery</Text>
              <Text style={styles.heroTitle}>Hungry? Get your{'\n'}meal in 25 min!</Text>
              <Text style={styles.heroSub}>100+ restaurants · Free delivery over ₹200</Text>
            </View>
          </View>
        )}

        {/* Cuisine Categories */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What's on your mind?</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisineScroll}>
            {cuisines.map((c, i) => (
              <TouchableOpacity
                key={i}
                style={styles.cuisineItem}
                onPress={() => router.push(`/restaurants?cuisine=${encodeURIComponent(c.tag)}`)}
                activeOpacity={0.8}
              >
                <View style={styles.cuisineImgWrap}>
                  <Image source={{ uri: c.image }} style={styles.cuisineImg} />
                </View>
                <Text style={styles.cuisineName}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Top Restaurants */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Top Restaurants</Text>
            <TouchableOpacity onPress={() => router.push('/restaurants')} style={styles.seeAll}>
              <Text style={styles.seeAllText}>See all</Text>
              <ChevronRight size={16} color={Colors.primary} />
            </TouchableOpacity>
          </View>
          {isLoading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={Colors.primary} />
            </View>
          ) : (
            <View style={styles.restaurantGrid}>
              {restaurants.map(r => (
                <View key={r._id} style={styles.restaurantItem}>
                  <RestaurantCard restaurant={r} />
                </View>
              ))}
            </View>
          )}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { paddingBottom: 32, gap: 20 },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingTop: Spacing.base },
  greeting: { fontSize: FontSizes.xl, fontWeight: '800', color: Colors.textPrimary },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locationText: { fontSize: FontSizes.xs, color: Colors.textSecondary, fontWeight: '600' },
  notifBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, justifyContent: 'center', alignItems: 'center', ...Shadow.sm },

  // Search
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: Radius.xl, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm + 2, marginHorizontal: Spacing.base, gap: 10, ...Shadow.sm, borderWidth: 1, borderColor: Colors.border },
  searchInput: { flex: 1, fontSize: FontSizes.base, color: Colors.textPrimary, paddingVertical: 4 },
  searchBtn: { backgroundColor: Colors.primary, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.md },
  searchBtnText: { color: Colors.white, fontSize: FontSizes.xs, fontWeight: '700' },

  // Quick Action Cards
  quickRow: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.base },
  quickCard: { flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...Shadow.md },
  quickCardYellow: {},
  quickContent: { flex: 1 },
  quickTag: { fontSize: 10, fontWeight: '800', color: Colors.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  quickTitle: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, marginTop: 2 },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  availText: { fontSize: 10, fontWeight: '700' },
  quickIcon: { width: 44, height: 44, borderRadius: Radius.lg, justifyContent: 'center', alignItems: 'center' },

  // Banner
  bannerSection: { marginHorizontal: Spacing.base },
  bannerScroll: { borderRadius: Radius.xl, overflow: 'hidden' },
  bannerItem: { width: width - Spacing.base * 2, height: 180, position: 'relative' },
  bannerImage: { width: '100%', height: '100%' },
  bannerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  bannerContent: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  bannerTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.white },
  bannerSub: { fontSize: FontSizes.xs, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  bannerDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  bannerDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  bannerDotActive: { width: 20, backgroundColor: Colors.primary },

  // Hero (fallback)
  heroBanner: { marginHorizontal: Spacing.base, borderRadius: Radius.xl, backgroundColor: Colors.primary, padding: Spacing.xl, overflow: 'hidden' },
  heroContent: {},
  heroTag: { fontSize: FontSizes.sm, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  heroTitle: { fontSize: FontSizes['2xl'], fontWeight: '900', color: Colors.white, marginTop: 6, lineHeight: 32 },
  heroSub: { fontSize: FontSizes.sm, color: 'rgba(255,255,255,0.75)', marginTop: 8 },

  // Sections
  section: { paddingHorizontal: Spacing.base },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  sectionTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary, marginBottom: Spacing.md },
  seeAll: { flexDirection: 'row', alignItems: 'center' },
  seeAllText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.primary },

  // Cuisine
  cuisineScroll: { gap: Spacing.base, paddingBottom: 4 },
  cuisineItem: { alignItems: 'center', gap: 8 },
  cuisineImgWrap: { width: 70, height: 70, borderRadius: 35, overflow: 'hidden', borderWidth: 1.5, borderColor: Colors.border },
  cuisineImg: { width: '100%', height: '100%' },
  cuisineName: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.textPrimary },

  // Restaurants grid
  loadingWrap: { height: 200, justifyContent: 'center', alignItems: 'center' },
  restaurantGrid: { gap: Spacing.base },
  restaurantItem: { width: '100%' },
});
