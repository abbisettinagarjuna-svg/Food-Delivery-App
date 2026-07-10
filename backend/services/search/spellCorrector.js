/**
 * Spell Correction Service using Damerau-Levenshtein Edit Distance
 * Provides fast fuzzy matching against food items, restaurants, cuisines, and categories.
 */

const BASE_DICTIONARY = [
  'chicken', 'biryani', 'pizza', 'momos', 'burger', 'burgers', 'paneer', 'tandoori',
  'masala', 'dosa', 'idli', 'vada', 'salad', 'avocado', 'quinoa', 'buddha', 'bowl',
  'sushi', 'salmon', 'tempura', 'edamame', 'matcha', 'noodles', 'szechuan', 'hakka',
  'spring', 'rolls', 'darsaan', 'lemonade', 'dessert', 'desserts', 'cake', 'pastry',
  'truffle', 'macaron', 'apple', 'pie', 'milkshake', 'mango', 'quesadilla', 'tacos',
  'nachos', 'salsa', 'churros', 'margarita', 'thali', 'tikka', 'shahi', 'tukda',
  'lassi', 'kulhad', 'coffee', 'filter', 'tea', 'peach', 'peri', 'fries', 'cheese',
  'classic', 'pepperoni', 'feast', 'garden', 'veggie', 'garlic', 'bread', 'tiramisu',
  'cola', 'coca', 'chinese', 'italian', 'mexican', 'japanese', 'south', 'north',
  'indian', 'american', 'healthy', 'fast', 'food', 'bakery', 'starters', 'drinks',
  'pure', 'veg', 'nonveg', 'combo', 'point', 'paradiso', 'green', 'kitchen', 'wok',
  'roll', 'zen', 'delights', 'sweet', 'treat', 'confectionery', 'loco', 'punjab',
  'grill', 'express', 'rice', 'makhani', 'roti', 'naan', 'kulcha', 'shawarma', 'wrap'
];

class SpellCorrector {
  constructor() {
    this.dictionary = new Set(BASE_DICTIONARY);
    this.wordList = Array.from(this.dictionary);
  }

  /**
   * Populate dictionary dynamically from DB models (Restaurants, MenuItems)
   */
  async buildDictionary(db) {
    try {
      if (!db || !db.Restaurant || !db.MenuItem) return;
      const [restaurants, menuItems] = await Promise.all([
        db.Restaurant.find(),
        db.MenuItem.find()
      ]);

      const words = new Set(BASE_DICTIONARY);

      restaurants.forEach(r => {
        if (r.name) r.name.toLowerCase().split(/\s+/).forEach(w => words.add(w.replace(/[^a-z]/g, '')));
        if (r.brand) r.brand.toLowerCase().split(/\s+/).forEach(w => words.add(w.replace(/[^a-z]/g, '')));
        if (r.cuisineTags) r.cuisineTags.forEach(c => c.toLowerCase().split(/\s+/).forEach(w => words.add(w.replace(/[^a-z]/g, ''))));
      });

      menuItems.forEach(m => {
        if (m.name) m.name.toLowerCase().split(/\s+/).forEach(w => words.add(w.replace(/[^a-z]/g, '')));
        if (m.category) m.category.toLowerCase().split(/\s+/).forEach(w => words.add(w.replace(/[^a-z]/g, '')));
      });

      words.delete('');
      this.dictionary = words;
      this.wordList = Array.from(this.dictionary);
    } catch (err) {
      console.warn('Error building spell corrector dictionary:', err.message);
    }
  }

  /**
   * Calculates Levenshtein edit distance between two strings
   */
  static levenshteinDistance(s1, s2) {
    const len1 = s1.length;
    const len2 = s2.length;
    
    if (len1 === 0) return len2;
    if (len2 === 0) return len1;

    const matrix = Array(len1 + 1).fill(null).map(() => Array(len2 + 1).fill(null));

    for (let i = 0; i <= len1; i++) {
      matrix[i][0] = i;
    }
    for (let j = 0; j <= len2; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,       // deletion
          matrix[i][j - 1] + 1,       // insertion
          matrix[i - 1][j - 1] + cost // substitution
        );
      }
    }

    return matrix[len1][len2];
  }

  /**
   * Corrects a single word token if edit distance is within threshold
   */
  correctToken(token) {
    if (!token || typeof token !== 'string') return token;
    const lower = token.toLowerCase();
    
    // If exact match exists in dictionary, no correction needed
    if (this.dictionary.has(lower)) {
      return lower;
    }

    // Determine max allowed edit distance based on word length
    // e.g., chiken (6 chars) -> max 2 edits. piza (4 chars) -> max 1 edit.
    const maxDistance = lower.length <= 4 ? 1 : 2;

    let bestWord = lower;
    let minDistance = maxDistance + 1;

    for (let i = 0; i < this.wordList.length; i++) {
      const candidate = this.wordList[i];
      // Quick length difference check before computing matrix
      if (Math.abs(candidate.length - lower.length) > maxDistance) continue;

      const dist = SpellCorrector.levenshteinDistance(lower, candidate);
      if (dist < minDistance) {
        minDistance = dist;
        bestWord = candidate;
        if (minDistance === 1 && candidate[0] === lower[0]) {
          // Early exit if 1 edit distance and matching first letter
          break;
        }
      }
    }

    return minDistance <= maxDistance ? bestWord : lower;
  }

  /**
   * Corrects a multi-word search query
   */
  correctQuery(normalizedQuery) {
    if (!normalizedQuery || typeof normalizedQuery !== 'string') {
      return { correctedQuery: '', isCorrected: false, corrections: {} };
    }

    const tokens = normalizedQuery.split(' ').filter(Boolean);
    const correctedTokens = [];
    const corrections = {};
    let isCorrected = false;

    for (const token of tokens) {
      const corrected = this.correctToken(token);
      correctedTokens.push(corrected);
      if (corrected !== token) {
        isCorrected = true;
        corrections[token] = corrected;
      }
    }

    return {
      correctedQuery: correctedTokens.join(' '),
      isCorrected,
      corrections
    };
  }
}

// Export singleton instance
const spellCorrectorInstance = new SpellCorrector();
module.exports = {
  SpellCorrector,
  spellCorrector: spellCorrectorInstance
};
