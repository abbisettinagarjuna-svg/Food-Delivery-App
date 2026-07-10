/**
 * Main Search Orchestration Service
 * Connects Query Normalization, Spell Correction, Candidate Retrieval,
 * Relevance Ranking, Personalization, Autocomplete Suggestions, and Empty States.
 */

const QueryNormalizer = require('./queryNormalizer');
const { spellCorrector } = require('./spellCorrector');
const CandidateRetriever = require('./candidateRetriever');
const RankingEngine = require('./rankingEngine');
const SearchLogger = require('./searchLogger');

class SearchService {
  /**
   * Main intelligent search execution
   */
  static async search({ query, filters = {}, sortBy = 'relevance', page = 1, limit = 20, userLat = null, userLng = null, userId = null, db }) {
    const startMs = Date.now();

    // Ensure spell corrector dictionary is dynamically populated from DB
    await spellCorrector.buildDictionary(db);

    // 1. Query Normalization
    const { normalizedQuery, tokens, originalQuery } = QueryNormalizer.normalize(query, { removeStopWords: true });

    // 2. Spell Correction
    const { correctedQuery, isCorrected, corrections } = spellCorrector.correctQuery(normalizedQuery);

    // 3. Fetch User Context for Personalization
    let userContext = null;
    if (userId && db && db.Order) {
      try {
        const userOrders = await db.Order.find({ userId: String(userId) });
        const pastRestIds = new Set(userOrders.map(o => String(o.restaurant || o.restaurantId || '')).filter(Boolean));
        userContext = {
          pastOrderRestaurantIds: pastRestIds,
          favoriteRestaurantIds: new Set(),
          preferredCuisines: new Set(['biryani', 'pizza', 'burgers', 'south indian', 'chinese'])
        };
      } catch (err) {
        // Continue without personalization if DB lookup fails
      }
    }

    // 4. Candidate Retrieval
    let candidates = await CandidateRetriever.retrieve(normalizedQuery, filters, db);

    // If zero or few candidates and spell check found a correction, retrieve with corrected query
    if ((candidates.length === 0 || isCorrected) && correctedQuery && correctedQuery !== normalizedQuery) {
      const correctedCandidates = await CandidateRetriever.retrieve(correctedQuery, filters, db);
      const existingIds = new Set(candidates.map(c => String(c._id)));
      for (const cc of correctedCandidates) {
        if (!existingIds.has(String(cc._id))) {
          candidates.push(cc);
          existingIds.add(String(cc._id));
        }
      }
    }

    // 5. Apply Ranking Algorithm
    const latNum = userLat !== null && userLat !== undefined ? parseFloat(userLat) : null;
    const lngNum = userLng !== null && userLng !== undefined ? parseFloat(userLng) : null;
    const activeQuery = isCorrected ? correctedQuery : normalizedQuery;

    const rankedCandidates = candidates
      .map(item => RankingEngine.rankItem(item, activeQuery, latNum, lngNum, isCorrected, userContext))
      .filter(item => !item.isOutsideRadius && item.finalScore >= 0); // Exclude items outside 15 km delivery radius

    // 6. Sort Candidates
    const sortedCandidates = RankingEngine.sortCandidates(rankedCandidates, sortBy);

    // 7. Pagination
    const total = sortedCandidates.length;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const totalPages = Math.ceil(total / limitNum) || 1;
    const paginatedData = sortedCandidates.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    // 8. Handle Empty States (Never return a blank page without recommendations)
    let emptyStateRecommendations = null;
    if (total === 0) {
      emptyStateRecommendations = await SearchService.buildEmptyStateRecommendations(activeQuery, latNum, lngNum, db);
    }

    const responseTimeMs = Date.now() - startMs;

    // 9. Asynchronous Search Logging
    SearchLogger.logSearch({
      query: originalQuery,
      normalizedQuery,
      responseTimeMs,
      resultsCount: total,
      isFailed: total === 0,
      userLat: latNum,
      userLng: lngNum,
      db,
      userId,
      filters
    });

    return {
      success: true,
      query: originalQuery || '',
      normalizedQuery,
      correctedQuery: isCorrected ? correctedQuery : null,
      didYouMean: isCorrected ? correctedQuery : null,
      isCorrected,
      corrections,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1
      },
      filtersApplied: filters,
      sortBy,
      responseTimeMs,
      data: paginatedData,
      emptyStateRecommendations
    };
  }

  /**
   * Build rich recommendations when search yields 0 exact matches
   */
  static async buildEmptyStateRecommendations(query, userLat, userLng, db) {
    if (!db || !db.Restaurant || !db.MenuItem) return null;

    try {
      const [allRestaurants, allMenuItems, trending] = await Promise.all([
        db.Restaurant.find({ isClosed: false }),
        db.MenuItem.find({ isAvailable: true }),
        db.TrendingSearch ? db.TrendingSearch.find({ period: 'day' }) : []
      ]);

      // Nearby Restaurants (top 5 by distance/rating)
      const nearbyRestaurants = allRestaurants
        .map(r => RankingEngine.rankItem(r, '', userLat, userLng, false, null))
        .filter(r => !r.isOutsideRadius)
        .sort((a, b) => (a.distanceKm || 0) - (b.distanceKm || 0) || b.rating - a.rating)
        .slice(0, 5);

      // Popular Dishes (top 5 by popularity score)
      const popularDishes = allMenuItems
        .sort((a, b) => (b.popularity?.score || 50) - (a.popularity?.score || 50))
        .slice(0, 5);

      // Similar Cuisines
      const similarCuisines = trending && trending.length > 0
        ? trending.filter(t => t.type === 'cuisine').map(t => t.keyword).slice(0, 5)
        : ['Biryani', 'Pizza', 'Burgers', 'South Indian', 'Chinese'];

      return {
        message: query ? `No exact matches found for "${query}". Check out these recommendations below!` : 'Explore popular dishes and restaurants nearby!',
        didYouMean: spellCorrector.correctQuery(query || '').correctedQuery || null,
        similarCuisines,
        nearbyRestaurants,
        popularDishes
      };
    } catch (err) {
      return {
        message: 'No exact matches found. Try searching for Biryani, Pizza, or Burgers!',
        similarCuisines: ['Biryani', 'Pizza', 'Burgers', 'South Indian', 'Chinese'],
        nearbyRestaurants: [],
        popularDishes: []
      };
    }
  }

  /**
   * Live Autocomplete Suggestions (target latency <100ms, max 10 suggestions)
   * Priority: Popularity -> Prefix Match -> User Search History
   */
  static async getSuggestions({ query, userId = null, db }) {
    const startMs = Date.now();
    const qRaw = (query || '').trim();
    const qLower = qRaw.toLowerCase();

    if (!db || !db.Restaurant || !db.MenuItem) {
      return { success: true, suggestions: [], responseTimeMs: Date.now() - startMs };
    }

    // If query is empty, return popular/trending searches
    if (!qLower) {
      let trendingSuggestions = [];
      if (db.TrendingSearch) {
        const trending = await db.TrendingSearch.find({ period: 'day' });
        trendingSuggestions = trending
          .sort((a, b) => b.score - a.score)
          .slice(0, 10)
          .map(t => ({
            text: t.keyword,
            type: t.type || 'keyword',
            subtitle: t.type === 'cuisine' ? 'Trending Cuisine' : 'Trending Search',
            score: t.score + 50
          }));
      }
      return {
        success: true,
        suggestions: trendingSuggestions,
        responseTimeMs: Date.now() - startMs
      };
    }

    const suggestionsMap = new Map();
    const addSuggestion = (key, text, type, subtitle, score, id = null) => {
      const k = key.toLowerCase();
      if (!suggestionsMap.has(k) || suggestionsMap.get(k).score < score) {
        suggestionsMap.set(k, { text, type, subtitle, score, id });
      }
    };

    // 1. Check User Search History (Highest priority boost: +30)
    if (userId && db.SearchHistory) {
      try {
        const history = await db.SearchHistory.find({ userId: String(userId) });
        history.forEach(h => {
          if (h.normalizedQuery.startsWith(qLower) || h.normalizedQuery.includes(qLower)) {
            const isPrefix = h.normalizedQuery.startsWith(qLower);
            addSuggestion(`hist_${h.query}`, h.query, 'history', 'Recent Search', (isPrefix ? 90 : 70) + 30);
          }
        });
      } catch (err) {
        // Ignore history lookup errors
      }
    }

    // 2. Check Cuisines / Trending Keywords
    const commonCuisines = ['Biryani', 'Burgers', 'Pizza', 'South Indian', 'North Indian', 'Chinese', 'Desserts', 'Healthy', 'Fast Food', 'Sushi', 'Tacos', 'Rolls', 'Salads', 'Drinks', 'Bakery', 'Italian', 'Mexican'];
    commonCuisines.forEach(c => {
      if (c.toLowerCase().startsWith(qLower)) {
        addSuggestion(`cuisine_${c}`, c, 'cuisine', 'Cuisine', 85);
      } else if (c.toLowerCase().includes(qLower)) {
        addSuggestion(`cuisine_${c}`, c, 'cuisine', 'Cuisine', 65);
      }
    });

    // 3. Check Restaurants (Prefix & Substring)
    const restaurants = await db.Restaurant.find({ isClosed: false });
    restaurants.forEach(r => {
      const nameLower = r.name.toLowerCase();
      const brandLower = (r.brand || '').toLowerCase();
      if (nameLower.startsWith(qLower) || brandLower.startsWith(qLower)) {
        addSuggestion(`rest_${r._id}`, r.name, 'restaurant', `Restaurant • ${r.cuisineTags?.slice(0, 2).join(', ') || 'Food'}`, r.popularity?.score ? r.popularity.score + 20 : 80, r._id);
      } else if (nameLower.includes(qLower)) {
        addSuggestion(`rest_${r._id}`, r.name, 'restaurant', `Restaurant • ${r.address || ''}`, r.popularity?.score || 60, r._id);
      }
    });

    // 4. Check Menu Items (Dishes)
    const menuItems = await db.MenuItem.find({ isAvailable: true });
    menuItems.forEach(m => {
      const nameLower = m.name.toLowerCase();
      const catLower = (m.category || '').toLowerCase();
      if (nameLower.startsWith(qLower)) {
        addSuggestion(`dish_${nameLower}`, m.name, 'dish', `Dish • in ${m.category || 'Menu'}`, m.popularity?.score ? m.popularity.score + 15 : 75, m._id);
      } else if (catLower.startsWith(qLower)) {
        addSuggestion(`cat_${m.category}`, m.category, 'category', 'Category', 80);
      } else if (nameLower.includes(qLower)) {
        addSuggestion(`dish_${nameLower}`, m.name, 'dish', `Dish • ₹${m.price}`, m.popularity?.score || 55, m._id);
      }
    });

    // Sort all suggestions by priority score descending and limit to 10
    const sortedSuggestions = Array.from(suggestionsMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    return {
      success: true,
      suggestions: sortedSuggestions,
      responseTimeMs: Date.now() - startMs
    };
  }
}

module.exports = SearchService;
