/**
 * Ranking Algorithm Service
 * Calculates FinalScore based on multi-factor relevance ranking:
 * FinalScore = (TextMatch * 0.35) + (DistanceScore * 0.20) + (RatingScore * 0.15) +
 *              (DeliveryTimeScore * 0.10) + (PopularityScore * 0.10) + (UserPref * 0.05) + (Offer * 0.05)
 */

class RankingEngine {
  /**
   * Calculate Haversine GPS distance in kilometers between two lat/lng coordinates
   */
  static calculateDistanceKm(lat1, lon1, lat2, lon2) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  }

  /**
   * 7. Text Match Score
   * Exact Match = 100, Starts With = 90, Contains = 80, Fuzzy Match = 70, No Match = 0
   */
  static calculateTextMatchScore(item, query, isFuzzy = false) {
    if (!query || typeof query !== 'string') return 100; // No text query means full score for filter-only searches
    const qLower = query.toLowerCase().trim();
    if (!qLower) return 100;

    const fieldsToTest = [
      item.name,
      item.brand,
      item.category,
      item.description,
      ...(Array.isArray(item.cuisineTags) ? item.cuisineTags : []),
      ...(Array.isArray(item.tags) ? item.tags : []),
      ...(Array.isArray(item.matchingItems) ? item.matchingItems.map(m => m.name) : [])
    ].filter(Boolean).map(str => String(str).toLowerCase());

    let highestScore = 0;

    for (const text of fieldsToTest) {
      if (text === qLower) {
        return 100; // Exact match on any field
      }
      if (text.startsWith(qLower) || text.split(/\s+/).some(word => word.startsWith(qLower))) {
        highestScore = Math.max(highestScore, 90);
      } else if (text.includes(qLower)) {
        highestScore = Math.max(highestScore, 80);
      }
    }

    if (highestScore === 0 && isFuzzy) {
      return 70; // Spell corrected fuzzy match
    }

    return highestScore;
  }

  /**
   * 8. Distance Score
   * Distance <= 1km = 100, <= 3km = 90, <= 5km = 80, <= 10km = 60, > 10km = 40
   * Restaurants outside delivery radius (> 15km) return score -1 (signal to filter out)
   */
  static calculateDistanceScore(distanceKm, hasGps = true) {
    if (!hasGps) return 80; // Default reasonable score if GPS not provided
    if (distanceKm > 15.0) return -1; // Outside delivery radius
    if (distanceKm <= 1.0) return 100;
    if (distanceKm <= 3.0) return 90;
    if (distanceKm <= 5.0) return 80;
    if (distanceKm <= 10.0) return 60;
    return 40;
  }

  /**
   * 9. Rating Score
   * 5.0 = 100, 4.8 = 96, 4.5 = 90, 4.0 = 80, 3.5 = 70
   */
  static calculateRatingScore(rating = 4.0) {
    const r = parseFloat(rating) || 4.0;
    return Math.max(0, Math.min(100, Math.round((r / 5.0) * 100)));
  }

  /**
   * 10. Delivery Time Score
   * 15 min = 100, 20 min = 95, 30 min = 85, 45 min = 70, 60+ min = 50
   */
  static calculateDeliveryTimeScore(deliveryTime = 30) {
    const dt = parseInt(deliveryTime, 10) || 30;
    if (dt <= 15) return 100;
    if (dt <= 20) return Math.round(100 - (dt - 15) * ((100 - 95) / 5));
    if (dt <= 30) return Math.round(95 - (dt - 20) * ((95 - 85) / 10));
    if (dt <= 45) return Math.round(85 - (dt - 30) * ((85 - 70) / 15));
    if (dt <= 60) return Math.round(70 - (dt - 45) * ((70 - 50) / 15));
    return 50;
  }

  /**
   * 11. Popularity Score
   * Based on ordersToday, ordersThisWeek, completed orders, CTR, conversionRate
   */
  static calculatePopularityScore(popularity = {}) {
    if (typeof popularity.score === 'number' && popularity.score > 0) {
      return Math.min(100, Math.max(0, popularity.score));
    }
    const today = popularity.ordersToday || 5;
    const week = popularity.ordersThisWeek || 35;
    const total = popularity.totalCompletedOrders || popularity.ordersCount || 200;
    const ctr = popularity.clickThroughRate || 0.15;
    const conv = popularity.conversionRate || 0.05;

    const calc = Math.round((today * 1.5) + (week * 0.3) + (total * 0.02) + (ctr * 100) + (conv * 200));
    return Math.min(100, Math.max(20, calc));
  }

  /**
   * 12. User Preference Score
   * Boosts score if ordered previously, favorited, viewed, or matching preferred cuisines/price
   */
  static calculateUserPreferenceScore(item, userContext = null) {
    if (!userContext) return 50; // Neutral baseline if unauthenticated
    let score = 50;
    const restId = String(item._id || item.restaurantId || '');

    if (userContext.pastOrderRestaurantIds && userContext.pastOrderRestaurantIds.has(restId)) {
      score += 25; // Ordered previously
    }
    if (userContext.favoriteRestaurantIds && userContext.favoriteRestaurantIds.has(restId)) {
      score += 15; // Added to favourites
    }
    if (userContext.preferredCuisines && Array.isArray(item.cuisineTags)) {
      if (item.cuisineTags.some(c => userContext.preferredCuisines.has(c.toLowerCase()))) {
        score += 10; // Preferred cuisines
      }
    }
    return Math.min(100, score);
  }

  /**
   * 13. Offer Score
   * Free Delivery (100), Percentage Discounts (85), Flat Discounts (80), Combo Offers (75)
   */
  static calculateOfferScore(item) {
    const offers = item.offers || [];
    if (!Array.isArray(offers) || offers.length === 0) {
      return item.deliveryFee === 0 ? 100 : 0;
    }
    let maxScore = 0;
    for (const off of offers) {
      if (!off.active) continue;
      const code = (off.code || '').toUpperCase();
      const desc = (off.description || off.applicableItemName || '').toLowerCase();
      if (code.includes('FREE') || desc.includes('free delivery')) maxScore = Math.max(maxScore, 100);
      else if (off.discount > 0 && code.includes('%')) maxScore = Math.max(maxScore, 85);
      else if (off.discount > 0) maxScore = Math.max(maxScore, 80);
      else if (code.includes('COMBO') || desc.includes('combo')) maxScore = Math.max(maxScore, 75);
      else maxScore = Math.max(maxScore, 60);
    }
    return maxScore;
  }

  /**
   * Calculate FinalScore for an item and attach individual component breakdown
   */
  static rankItem(item, query, userLat = null, userLng = null, isFuzzy = false, userContext = null) {
    const textScore = RankingEngine.calculateTextMatchScore(item, query, isFuzzy);
    
    // Distance calculation
    const hasGps = userLat !== null && userLng !== null && !isNaN(userLat) && !isNaN(userLng);
    const itemLat = item.lat || (item.location && item.location.coordinates ? item.location.coordinates[1] : 19.0760);
    const itemLng = item.lng || (item.location && item.location.coordinates ? item.location.coordinates[0] : 72.8777);
    const distanceKm = hasGps ? RankingEngine.calculateDistanceKm(userLat, userLng, itemLat, itemLng) : 3.0;
    const distanceScore = RankingEngine.calculateDistanceScore(distanceKm, hasGps);

    // If distanceScore is -1, item is outside radius (> 15 km)
    if (distanceScore === -1) {
      return {
        ...item,
        isOutsideRadius: true,
        distanceKm,
        finalScore: -1
      };
    }

    const ratingScore = RankingEngine.calculateRatingScore(item.rating);
    const deliveryTimeScore = RankingEngine.calculateDeliveryTimeScore(item.deliveryTime);
    const popularityScore = RankingEngine.calculatePopularityScore(item.popularity);
    const userPrefScore = RankingEngine.calculateUserPreferenceScore(item, userContext);
    const offerScore = RankingEngine.calculateOfferScore(item);

    // FinalScore calculation
    const finalScore = parseFloat((
      (textScore * 0.35) +
      (distanceScore * 0.20) +
      (ratingScore * 0.15) +
      (deliveryTimeScore * 0.10) +
      (popularityScore * 0.10) +
      (userPrefScore * 0.05) +
      (offerScore * 0.05)
    ).toFixed(2));

    return {
      ...item,
      isOutsideRadius: false,
      distanceKm,
      scoresBreakdown: {
        textScore,
        distanceScore,
        ratingScore,
        deliveryTimeScore,
        popularityScore,
        userPrefScore,
        offerScore
      },
      finalScore
    };
  }

  /**
   * Sort array of ranked candidates by sort parameter
   */
  static sortCandidates(candidates, sortBy = 'relevance') {
    return [...candidates].sort((a, b) => {
      if (sortBy === 'fastestDelivery' || sortBy === 'deliveryTime') {
        return (a.deliveryTime || 30) - (b.deliveryTime || 30);
      }
      if (sortBy === 'highestRated' || sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      }
      if (sortBy === 'nearest' || sortBy === 'distance') {
        return (a.distanceKm || 0) - (b.distanceKm || 0);
      }
      if (sortBy === 'mostPopular' || sortBy === 'popularity') {
        return (b.scoresBreakdown?.popularityScore || 0) - (a.scoresBreakdown?.popularityScore || 0);
      }
      if (sortBy === 'lowestPrice' || sortBy === 'costAsc') {
        const getCostWeight = (r) => typeof r === 'string' ? r.length : (r || 2);
        return getCostWeight(a.priceRange || a.price) - getCostWeight(b.priceRange || b.price);
      }
      if (sortBy === 'highestDiscount') {
        const getMaxDisc = (r) => r.offers && r.offers.length > 0 ? Math.max(...r.offers.map(o => o.discount || 0)) : 0;
        return getMaxDisc(b) - getMaxDisc(a);
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
      // Default: relevance (finalScore descending)
      return (b.finalScore || 0) - (a.finalScore || 0);
    });
  }
}

module.exports = RankingEngine;
