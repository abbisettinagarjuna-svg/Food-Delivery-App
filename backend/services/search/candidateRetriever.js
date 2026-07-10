/**
 * Candidate Retrieval Service
 * Performs multi-field retrieval across 9 searchable fields:
 * Restaurant Name, Description, Cuisine, Menu Item Name, Category, Tags, Brand, City, and Area.
 * Automatically deduplicates restaurants and attaches matching menu items.
 */

class CandidateRetriever {
  /**
   * Helper to check if any text field matches the search tokens or query
   */
  static matchesText(item, query, additionalFields = []) {
    if (!query || typeof query !== 'string') return true;
    const qLower = query.toLowerCase().trim();
    if (!qLower) return true;

    const tokens = qLower.split(/\s+/).filter(Boolean);

    const fields = [
      item.name,
      item.brand,
      item.category,
      item.description,
      item.city,
      item.area,
      ...(Array.isArray(item.cuisineTags) ? item.cuisineTags : []),
      ...(Array.isArray(item.tags) ? item.tags : []),
      ...additionalFields
    ].filter(Boolean).map(str => String(str).toLowerCase());

    // Check if entire query is substring of any field or if all tokens are found in fields
    const fullPhraseMatch = fields.some(f => f.includes(qLower));
    if (fullPhraseMatch) return true;

    // Check token-based matching (at least one token must match a field word or prefix)
    const tokenMatch = tokens.some(tok => 
      fields.some(f => f.includes(tok) || f.split(/\s+/).some(word => word.startsWith(tok)))
    );

    return tokenMatch;
  }

  /**
   * Retrieve candidate restaurants and group matching dishes
   */
  static async retrieve(query, filters = {}, db) {
    if (!db || !db.Restaurant || !db.MenuItem) {
      return [];
    }

    // Fetch all restaurants and available menu items
    // Works transparently across MongoDB and Local JSON DB
    const [allRestaurants, allMenuItems] = await Promise.all([
      db.Restaurant.find({}),
      db.MenuItem.find({})
    ]);

    // Build menu item lookup map by restaurantId
    const menuByRestId = new Map();
    allMenuItems.forEach(item => {
      if (!item.isAvailable) return;
      const rId = String(item.restaurantId);
      if (!menuByRestId.has(rId)) menuByRestId.set(rId, []);
      menuByRestId.get(rId).push(item);
    });

    const candidates = [];
    const qLower = (query || '').toLowerCase().trim();

    for (const rest of allRestaurants) {
      // 1. Apply Hard Filters First
      if (filters.isOpen || filters.openNow || filters.isClosed === false || filters.isClosed === 'false') {
        if (rest.isClosed) continue;
      }
      if (filters.isPureVeg || filters.isVeg || filters.vegOnly || filters.isPureVeg === 'true') {
        if (!rest.isPureVeg) continue;
      }
      if (filters.minRating && rest.rating < parseFloat(filters.minRating)) {
        continue;
      }
      if (filters.maxDeliveryTime && rest.deliveryTime > parseInt(filters.maxDeliveryTime, 10)) {
        continue;
      }
      if (filters.priceRange && rest.priceRange !== filters.priceRange) {
        continue;
      }
      if (filters.city && rest.city && rest.city.toLowerCase() !== String(filters.city).toLowerCase()) {
        continue;
      }
      if (filters.area && rest.area && !rest.area.toLowerCase().includes(String(filters.area).toLowerCase())) {
        continue;
      }
      if (filters.hasOffers || filters.offersOnly) {
        if (!rest.offers || rest.offers.length === 0 || !rest.offers.some(o => o.active)) continue;
      }
      if (filters.cuisine) {
        const cTarget = String(filters.cuisine).toLowerCase();
        const hasCuisine = Array.isArray(rest.cuisineTags) && rest.cuisineTags.some(c => c.toLowerCase().includes(cTarget));
        if (!hasCuisine && (!rest.name || !rest.name.toLowerCase().includes(cTarget))) continue;
      }

      // 2. Multi-field Text Retrieval across 9 fields
      const restMenuItems = menuByRestId.get(String(rest._id)) || [];
      
      // Find dishes within this restaurant that match the query
      const matchingItems = qLower ? restMenuItems.filter(m => CandidateRetriever.matchesText(m, qLower)) : [];

      // Check if restaurant itself matches across its fields
      const restMatches = CandidateRetriever.matchesText(rest, qLower);

      // If either the restaurant matches OR at least one of its menu items matches, include as candidate
      if (!qLower || restMatches || matchingItems.length > 0) {
        // Convert mongoose doc to plain object if needed
        const restObj = rest.toObject ? rest.toObject() : { ...rest };
        
        candidates.push({
          ...restObj,
          matchingItems: matchingItems.slice(0, 5) // Attach top 5 matching dishes for UI highlights
        });
      }
    }

    return candidates;
  }
}

module.exports = CandidateRetriever;
