/**
 * Automated Verification Script for Intelligent Search Engine
 * Verifies Query Normalization, Spell Correction, 7-Factor Ranking Math,
 * Distance & Radius Filtering, Autocomplete Latency/Priority, and API Integration.
 */

const assert = require('assert');
const db = require('./config/db');
const QueryNormalizer = require('./services/search/queryNormalizer');
const { spellCorrector, SpellCorrector } = require('./services/search/spellCorrector');
const RankingEngine = require('./services/search/rankingEngine');
const SearchService = require('./services/search/searchService');

async function runTests() {
  console.log('=== STARTING INTELLIGENT SEARCH ENGINE VERIFICATION ===\n');

  // 1. TEST QUERY NORMALIZATION
  console.log('1. Testing Query Normalization...');
  const normRes1 = QueryNormalizer.normalize('  Chiken   Biryani!! ');
  assert.strictEqual(normRes1.normalizedQuery, 'chiken biryani', `Expected "chiken biryani", got "${normRes1.normalizedQuery}"`);
  
  const normRes2 = QueryNormalizer.normalize('café  best restaurant near me in mumbai');
  assert.strictEqual(normRes2.normalizedQuery, 'cafe mumbai', `Expected stop words removed "cafe mumbai", got "${normRes2.normalizedQuery}"`);
  console.log('✔ Query Normalization PASSED\n');

  // 2. TEST SPELL CORRECTION (LEVENSHTEIN EDIT DISTANCE)
  console.log('2. Testing Spell Correction...');
  await spellCorrector.buildDictionary(db);
  
  const typos = [
    { input: 'chiken', expected: 'chicken' },
    { input: 'biriyani', expected: 'biryani' },
    { input: 'piza', expected: 'pizza' },
    { input: 'momoss', expected: 'momos' }
  ];

  for (const t of typos) {
    const corrected = spellCorrector.correctToken(t.input);
    assert.strictEqual(corrected, t.expected, `Spell check for ${t.input} failed: expected ${t.expected}, got ${corrected}`);
  }
  
  const queryCheck = spellCorrector.correctQuery('chiken biriyani piza');
  assert.strictEqual(queryCheck.correctedQuery, 'chicken biryani pizza', `Query correction failed: got "${queryCheck.correctedQuery}"`);
  console.log('✔ Spell Correction PASSED\n');

  // 3. TEST RANKING FORMULA MATH
  console.log('3. Testing 7-Factor Ranking Math...');
  const sampleItem = {
    _id: 'rest_test_1',
    name: 'Burger Point',
    cuisineTags: ['Burgers', 'American'],
    rating: 4.5,          // Score: 90
    deliveryTime: 20,     // Score: 95
    popularity: { score: 90 },
    offers: [{ code: 'FREE50', discount: 50, active: true }], // Score: 100 (has FREE)
    lat: 19.0600,
    lng: 72.8347
  };

  // If user is at 19.0600, 72.8347 (0 km distance -> Score: 100)
  const ranked = RankingEngine.rankItem(sampleItem, 'burger point', 19.0600, 72.8347, false, null);
  assert.strictEqual(ranked.scoresBreakdown.textScore, 100, 'TextScore should be 100 for exact match');
  assert.strictEqual(ranked.scoresBreakdown.distanceScore, 100, 'DistanceScore should be 100 for 0 km');
  assert.strictEqual(ranked.scoresBreakdown.ratingScore, 90, 'RatingScore should be 90 for 4.5 rating');
  assert.strictEqual(ranked.scoresBreakdown.deliveryTimeScore, 95, 'DeliveryTimeScore should be 95 for 20 min');
  assert.strictEqual(ranked.scoresBreakdown.popularityScore, 90, 'PopularityScore should be 90');
  assert.strictEqual(ranked.scoresBreakdown.userPrefScore, 50, 'UserPrefScore should be default 50');
  assert.strictEqual(ranked.scoresBreakdown.offerScore, 100, 'OfferScore should be 100 for free delivery offer');

  // Compute expected FinalScore: (100*0.35) + (100*0.20) + (90*0.15) + (95*0.10) + (90*0.10) + (50*0.05) + (100*0.05)
  // = 35 + 20 + 13.5 + 9.5 + 9.0 + 2.5 + 5.0 = 94.5
  assert.strictEqual(ranked.finalScore, 94.5, `Expected FinalScore 94.5, got ${ranked.finalScore}`);
  console.log('✔ Ranking Formula Math PASSED (FinalScore: 94.5)\n');

  // 4. TEST DISTANCE & DELIVERY RADIUS FILTERING
  console.log('4. Testing Distance & Delivery Radius (> 15 km exclusion)...');
  const farItem = {
    _id: 'rest_far_1',
    name: 'Faraway Hotel',
    lat: 19.3000, // ~27 km away from 19.0600
    lng: 72.8347
  };
  const farRanked = RankingEngine.rankItem(farItem, 'faraway hotel', 19.0600, 72.8347, false, null);
  assert.strictEqual(farRanked.isOutsideRadius, true, 'Faraway hotel > 15 km should be flagged outside radius');
  assert.strictEqual(farRanked.finalScore, -1, 'Outside radius items should receive score -1');
  console.log('✔ Distance & Delivery Radius Filtering PASSED\n');

  // 5. TEST AUTOCOMPLETE SUGGESTIONS LATENCY & PRIORITY
  console.log('5. Testing Autocomplete Suggestions Latency & Sorting Priority...');
  const startSuggest = Date.now();
  const suggestRes = await SearchService.getSuggestions({ query: 'bir', db });
  const suggestTime = Date.now() - startSuggest;
  
  assert.ok(suggestTime < 100, `Autocomplete latency should be <100ms, took ${suggestTime}ms`);
  assert.ok(suggestRes.suggestions.length <= 10, 'Suggestions should not exceed 10 items');
  assert.ok(suggestRes.suggestions.length > 0, 'Should return suggestions for "bir"');
  assert.strictEqual(suggestRes.suggestions[0].text.toLowerCase(), 'biryani', `Top suggestion for "bir" should be Biryani, got ${suggestRes.suggestions[0].text}`);
  console.log(`✔ Autocomplete Suggestions PASSED (${suggestRes.suggestions.length} items in ${suggestTime}ms)\n`);

  // 6. TEST FULL PIPELINE EXECUTION & EMPTY STATES
  console.log('6. Testing Full Pipeline Execution & Empty States...');
  const searchRes = await SearchService.search({ query: 'chiken', db });
  assert.strictEqual(searchRes.isCorrected, true, 'Should detect typo and correct "chiken" to "chicken"');
  assert.strictEqual(searchRes.correctedQuery, 'chicken', `Expected correctedQuery "chicken", got "${searchRes.correctedQuery}"`);
  assert.ok(searchRes.data.length > 0, 'Should return matching restaurants/dishes for corrected "chicken"');
  
  // Test empty state
  const emptyRes = await SearchService.search({ query: 'xyznonexistentfood123', db });
  assert.strictEqual(emptyRes.data.length, 0, 'Should have 0 exact results');
  assert.ok(emptyRes.emptyStateRecommendations, 'Should provide recommendations on empty state');
  assert.ok(emptyRes.emptyStateRecommendations.similarCuisines.length > 0, 'Should suggest similar cuisines');
  console.log('✔ Full Pipeline & Empty States PASSED\n');

  console.log('=== ALL 6 INTELLIGENT SEARCH ENGINE VERIFICATION SUITES PASSED ===');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
