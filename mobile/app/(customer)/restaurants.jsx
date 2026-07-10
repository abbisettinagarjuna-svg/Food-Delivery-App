import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import RestaurantCard from '../../components/RestaurantCard';
import { API_BASE } from '../../constants/api';
import { apiFetch } from '../../utils/apiFetch';
import { Colors, Spacing, FontSizes, Radius, Shadow } from '../../constants/theme';

const cuisineTags = ['All', 'Biryani', 'Burgers', 'Pizza', 'South Indian', 'Desserts', 'Healthy', 'Noodles', 'Sushi'];
const sortOptions = [
  { label: 'Relevance', value: '' },
  { label: 'Rating', value: 'rating' },
  { label: 'Fastest', value: 'time' },
];

export default function RestaurantsScreen() {
  const params = useLocalSearchParams();
  const [restaurants, setRestaurants] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [searchText, setSearchText] = useState(params.search || '');
  const [activeCuisine, setActiveCuisine] = useState(params.cuisine || 'All');
  const [activeSort, setActiveSort] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showVegOnly, setShowVegOnly] = useState(false);

  useEffect(() => {
    const fetchRestaurants = async () => {
      try {
        const res = await apiFetch(`${API_BASE}/restaurants`);
        if (res.ok) {
          const data = await res.json();
          setRestaurants(data);
        }
      } catch (err) {
        console.error('Fetch restaurants error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRestaurants();
  }, []);

  useEffect(() => {
    let result = [...restaurants];

    // Search filter
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      result = result.filter(r =>
        r.name?.toLowerCase().includes(q) ||
        r.cuisine?.toLowerCase().includes(q)
      );
    }

    // Cuisine filter
    if (activeCuisine && activeCuisine !== 'All') {
      result = result.filter(r =>
        r.cuisine?.toLowerCase().includes(activeCuisine.toLowerCase())
      );
    }

    // Veg filter
    if (showVegOnly) {
      result = result.filter(r => r.isVeg);
    }

    // Sort
    if (activeSort === 'rating') {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (activeSort === 'time') {
      result.sort((a, b) => (a.deliveryTime || 30) - (b.deliveryTime || 30));
    }

    setFiltered(result);
  }, [restaurants, searchText, activeCuisine, activeSort, showVegOnly]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Restaurants</Text>
          <Text style={styles.headerCount}>{filtered.length} found</Text>
        </View>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Search size={18} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search restaurants or cuisines..."
            placeholderTextColor={Colors.textMuted}
            value={searchText}
            onChangeText={setSearchText}
            returnKeyType="search"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <X size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Cuisine Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {cuisineTags.map(tag => (
            <TouchableOpacity
              key={tag}
              style={[styles.chip, activeCuisine === tag && styles.chipActive]}
              onPress={() => setActiveCuisine(tag)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, activeCuisine === tag && styles.chipTextActive]}>{tag}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Sort + Veg Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersRow}>
          {sortOptions.map(opt => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.filterChip, activeSort === opt.value && styles.filterChipActive]}
              onPress={() => setActiveSort(opt.value)}
            >
              <Text style={[styles.filterChipText, activeSort === opt.value && styles.filterChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.filterChip, showVegOnly && styles.vegChipActive]}
            onPress={() => setShowVegOnly(v => !v)}
          >
            <View style={[styles.vegDot, { backgroundColor: showVegOnly ? Colors.veg : Colors.textMuted }]} />
            <Text style={[styles.filterChipText, showVegOnly && { color: Colors.veg }]}>Veg Only</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Results */}
        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No restaurants found</Text>
            <Text style={styles.emptyText}>Try adjusting your search or filters</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={r => r._id}
            renderItem={({ item }) => <RestaurantCard restaurant={item} />}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, paddingTop: Spacing.base },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, marginBottom: Spacing.md },
  headerTitle: { fontSize: FontSizes['2xl'], fontWeight: '800', color: Colors.textPrimary },
  headerCount: { fontSize: FontSizes.sm, color: Colors.textMuted, fontWeight: '600' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: Radius.xl, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm + 2, marginHorizontal: Spacing.base, gap: 10, ...Shadow.sm, borderWidth: 1, borderColor: Colors.border, marginBottom: Spacing.md },
  searchInput: { flex: 1, fontSize: FontSizes.base, color: Colors.textPrimary },
  chipsRow: { paddingHorizontal: Spacing.base, gap: 10, marginBottom: Spacing.md, paddingBottom: 4 },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: FontSizes.sm, fontWeight: '700', color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  filtersRow: { paddingHorizontal: Spacing.base, gap: 8, marginBottom: Spacing.base, paddingBottom: 4 },
  filterChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.full, backgroundColor: Colors.borderLight, borderWidth: 1, borderColor: Colors.border },
  filterChipActive: { backgroundColor: Colors.primaryBg, borderColor: Colors.primary },
  filterChipText: { fontSize: FontSizes.xs, fontWeight: '700', color: Colors.textSecondary },
  filterChipTextActive: { color: Colors.primary },
  vegChipActive: { backgroundColor: Colors.successBg, borderColor: Colors.veg },
  vegDot: { width: 8, height: 8, borderRadius: 4 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: FontSizes.lg, fontWeight: '800', color: Colors.textPrimary },
  emptyText: { fontSize: FontSizes.sm, color: Colors.textMuted },
  listContent: { paddingHorizontal: Spacing.base, paddingBottom: 32 },
});
