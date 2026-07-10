import React from 'react';
import {
  View, Text, Image, TouchableOpacity, StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Star, Clock, MapPin, Tag } from 'lucide-react-native';
import { Colors, Radius, Spacing, FontSizes, Shadow } from '../constants/theme';

export default function RestaurantCard({ restaurant, isLoading = false }) {
  const router = useRouter();

  if (isLoading) {
    return (
      <View style={[styles.card, styles.skeleton]}>
        <View style={[styles.imageSkeleton, styles.skeletonBg]} />
        <View style={styles.body}>
          <View style={[styles.skeletonLine, styles.skeletonBg, { width: '70%' }]} />
          <View style={[styles.skeletonLine, styles.skeletonBg, { width: '50%', height: 12 }]} />
          <View style={[styles.skeletonLine, styles.skeletonBg, { width: '80%', height: 12 }]} />
        </View>
      </View>
    );
  }

  const {
    _id, name, image, cuisine, rating, deliveryTime, minOrder, isClosed, offers,
  } = restaurant;

  return (
    <TouchableOpacity
      style={[styles.card, isClosed && styles.closedCard]}
      onPress={() => router.push(`/restaurant/${_id}`)}
      activeOpacity={0.92}
    >
      {/* Restaurant Image */}
      <View style={styles.imageWrap}>
        <Image
          source={{ uri: image || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=400' }}
          style={styles.image}
          resizeMode="cover"
        />
        {isClosed && (
          <View style={styles.closedOverlay}>
            <Text style={styles.closedText}>Currently Closed</Text>
          </View>
        )}
        {offers && offers.length > 0 && (
          <View style={styles.offerBadge}>
            <Tag size={10} color={Colors.white} />
            <Text style={styles.offerText}>{offers[0].code}</Text>
          </View>
        )}
      </View>

      {/* Card Body */}
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.cuisine} numberOfLines={1}>{cuisine || 'Multi-Cuisine'}</Text>

        <View style={styles.meta}>
          <View style={styles.metaItem}>
            <Star size={12} color={Colors.warning} fill={Colors.warning} />
            <Text style={styles.metaText}>{rating || '4.0'}</Text>
          </View>
          <View style={styles.dot} />
          <View style={styles.metaItem}>
            <Clock size={12} color={Colors.textMuted} />
            <Text style={styles.metaText}>{deliveryTime || 30} min</Text>
          </View>
          {minOrder && (
            <>
              <View style={styles.dot} />
              <Text style={styles.metaText}>₹{minOrder} min</Text>
            </>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadow.md,
  },
  closedCard: { opacity: 0.7 },
  imageWrap: { position: 'relative', height: 160 },
  image: { width: '100%', height: '100%' },
  closedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closedText: { color: Colors.white, fontWeight: '800', fontSize: FontSizes.base },
  offerBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  offerText: { color: Colors.white, fontSize: 10, fontWeight: '700' },
  body: { padding: Spacing.md },
  name: { fontSize: FontSizes.base, fontWeight: '800', color: Colors.textPrimary, marginBottom: 2 },
  cuisine: { fontSize: FontSizes.xs, color: Colors.textMuted, marginBottom: Spacing.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: FontSizes.xs, color: Colors.textSecondary, fontWeight: '600' },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: Colors.textMuted },

  // Skeleton
  skeleton: { opacity: 0.6 },
  imageSkeleton: { height: 160 },
  skeletonBg: { backgroundColor: Colors.border, borderRadius: 4 },
  skeletonLine: { height: 14, marginBottom: 8 },
});
