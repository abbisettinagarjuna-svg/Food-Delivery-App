/**
 * Query Normalization Service
 * Handles lowercase conversion, Unicode NFD normalization, special character stripping,
 * duplicate space collapsing, word tokenization, and intelligent stop-word removal.
 */

const STOP_WORDS = new Set([
  'in', 'at', 'on', 'the', 'a', 'an', 'of', 'for', 'with', 'from', 'by', 'to',
  'and', 'or', 'is', 'are', 'near', 'me', 'around', 'best', 'good', 'top',
  'cheap', 'hot', 'new', 'order', 'delivery', 'food', 'restaurant', 'restaurants',
  'place', 'places', 'hotel', 'hotels', 'online', 'fast', 'quick'
]);

class QueryNormalizer {
  /**
   * Normalizes a search query string.
   * @param {string} rawQuery - The input search text from user
   * @param {object} options - Custom options (e.g. removeStopWords)
   * @returns {object} { normalizedQuery, tokens, originalQuery }
   */
  static normalize(rawQuery, options = { removeStopWords: true }) {
    if (!rawQuery || typeof rawQuery !== 'string') {
      return { normalizedQuery: '', tokens: [], originalQuery: rawQuery || '' };
    }

    // 1. Handle Unicode correctly (NFD decomposition to remove diacritics e.g. café -> cafe)
    let cleaned = rawQuery.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // 2. Convert to lowercase
    cleaned = cleaned.toLowerCase();

    // 3. Remove special characters (keep alphanumeric and spaces)
    cleaned = cleaned.replace(/[^a-z0-9\s]/g, ' ');

    // 4. Remove duplicate spaces and trim
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    // 5. Tokenize words
    let tokens = cleaned.split(' ').filter(Boolean);

    // 6. Ignore common stop words where appropriate (only if removing stop words leaves at least 1 meaningful token)
    if (options.removeStopWords && tokens.length > 1) {
      const filteredTokens = tokens.filter(word => !STOP_WORDS.has(word));
      if (filteredTokens.length > 0) {
        tokens = filteredTokens;
      }
    }

    const normalizedQuery = tokens.join(' ');

    return {
      normalizedQuery,
      tokens,
      originalQuery: rawQuery
    };
  }
}

module.exports = QueryNormalizer;
