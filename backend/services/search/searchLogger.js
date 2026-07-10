/**
 * Search Logger Service
 * Asynchronously logs search analytics, response times, history, and updates trending keywords
 * without blocking API response times.
 */

class SearchLogger {
  /**
   * Log a search execution event and update user search history and trending queries
   */
  static async logSearch({ query, normalizedQuery, responseTimeMs, resultsCount, isFailed, userLat, userLng, db, userId, filters = {}, type = 'keyword' }) {
    if (!db || !db.SearchLog) return;

    // Run asynchronously without awaiting in route handler
    setTimeout(async () => {
      try {
        // 1. Record analytics log
        await db.SearchLog.create({
          query: query || '',
          normalizedQuery: normalizedQuery || '',
          responseTimeMs: Math.round(responseTimeMs || 0),
          resultsCount: resultsCount || 0,
          isFailed: !!isFailed,
          userLat: userLat || null,
          userLng: userLng || null,
          timestamp: new Date()
        });

        // 2. Save user search history if query is present
        if (userId && (query || normalizedQuery)) {
          const qText = (query || normalizedQuery).trim();
          if (qText) {
            await db.SearchHistory.create({
              userId: String(userId),
              query: qText,
              normalizedQuery: (normalizedQuery || qText).toLowerCase(),
              type: type || 'keyword',
              filters: filters || {},
              timestamp: new Date()
            });

            // Cap history at 20 items per user
            try {
              const history = await db.SearchHistory.find({ userId: String(userId) });
              if (history && history.length > 20) {
                const sorted = history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
                const toDelete = sorted.slice(20);
                for (const item of toDelete) {
                  if (db.SearchHistory.findByIdAndDelete) {
                    await db.SearchHistory.findByIdAndDelete(item._id);
                  }
                }
              }
            } catch (capErr) {
              // Ignore capping errors in local json mode
            }
          }
        }

        // 3. Update trending searches if query was successful and meaningful
        if (normalizedQuery && !isFailed && resultsCount > 0) {
          const kw = normalizedQuery.trim();
          if (kw.length >= 3 && db.TrendingSearch) {
            const allTrending = await db.TrendingSearch.find({ period: 'day', city: 'All' });
            const existing = allTrending.find(t => t.keyword.toLowerCase() === kw.toLowerCase());
            if (existing && existing._id) {
              if (db.TrendingSearch.findByIdAndUpdate) {
                await db.TrendingSearch.findByIdAndUpdate(existing._id, {
                  $inc: { searchCount: 1, score: 2 },
                  updatedAt: new Date()
                });
              }
            } else if (db.TrendingSearch.create) {
              await db.TrendingSearch.create({
                keyword: kw,
                type: type || 'keyword',
                city: 'All',
                score: 15,
                searchCount: 1,
                period: 'day',
                updatedAt: new Date()
              });
            }
          }
        }
      } catch (err) {
        console.warn('Asynchronous search logging error:', err.message);
      }
    }, 0);
  }

  /**
   * Log user click on a search result
   */
  static async logClick({ query, clickedResultId, clickedResultType, db }) {
    if (!db || !db.SearchLog || !clickedResultId) return;
    setTimeout(async () => {
      try {
        const logs = await db.SearchLog.find({ normalizedQuery: (query || '').toLowerCase().trim() });
        if (logs && logs.length > 0) {
          const latestLog = logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
          if (latestLog && latestLog._id && db.SearchLog.findByIdAndUpdate) {
            await db.SearchLog.findByIdAndUpdate(latestLog._id, {
              clickedResultId: String(clickedResultId),
              clickedResultType: clickedResultType || 'restaurant'
            });
          }
        }
      } catch (err) {
        console.warn('Error logging search click:', err.message);
      }
    }, 0);
  }

  /**
   * Log order conversion generated from search
   */
  static async logOrder({ query, orderId, db }) {
    if (!db || !db.SearchLog || !orderId) return;
    setTimeout(async () => {
      try {
        const logs = await db.SearchLog.find({ normalizedQuery: (query || '').toLowerCase().trim() });
        if (logs && logs.length > 0) {
          const latestLog = logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
          if (latestLog && latestLog._id && db.SearchLog.findByIdAndUpdate) {
            await db.SearchLog.findByIdAndUpdate(latestLog._id, {
              orderId: String(orderId)
            });
          }
        }
      } catch (err) {
        console.warn('Error logging search order conversion:', err.message);
      }
    }, 0);
  }
}

module.exports = SearchLogger;
