import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdaptiveQuizDeck,
  buildGeminiCreativeBrief,
  buildQuizDeck,
  calculateCombinationStats,
  resolveQuizImageKey,
  synthesizeVenueCopy,
  type VenueVibeKey,
} from './copyRepository.ts';

test('combination space exceeds lakhs across titles, why-lines, and 3-step plans', () => {
  const stats = calculateCombinationStats();
  assert.ok(stats.titleCombinations > 4000, `Expected >4k titles, got ${stats.titleCombinations}`);
  assert.ok(stats.whyLineCombinations > 15000, `Expected >15k why-lines, got ${stats.whyLineCombinations}`);
  assert.ok(
    stats.threeStepPlanCombinations > 1_000_000_000,
    `Expected >1B 3-step plans, got ${stats.threeStepPlanCombinations}`
  );
  console.log('Verified combinatorial capacity:', stats);
});

test('batch anti-repeat produces zero duplicate titles or step titles in a 6-card feed', () => {
  const vibes: VenueVibeKey[] = ['coffee', 'coffee', 'park', 'dessert', 'creative', 'meal'];
  const usedTitles = new Set<string>();
  const usedWhyOpeners = new Set<string>();
  const usedStepTitles = new Set<string>();
  const titles: string[] = [];

  vibes.forEach((vibeKey, i) => {
    const out = synthesizeVenueCopy({
      vibeKey,
      venueName: `Venue ${i + 1}`,
      seedKey: `place-${i}:seed-42`,
      company: i % 2 === 0 ? 'friend' : 'solo',
      usedTitles,
      usedWhyOpeners,
      usedStepTitles,
    });
    assert.ok(out.headline.includes(`Venue ${i + 1}`));
    assert.ok(!out.whyLine.includes('{venue}'));
    assert.equal(out.steps.length, 3);
    out.steps.forEach((s) => {
      assert.ok(!s.description.includes('{venue}'));
      assert.ok(s.photoPrompt && s.photoPrompt.length > 10);
    });
    assert.ok(out.thingsToCarry.length >= 4);
    titles.push(out.headline);
  });

  assert.equal(new Set(titles).size, 6, 'All 6 titles must be distinct');
  assert.equal(usedStepTitles.size, 18, 'All 18 step titles in a 6-card batch must be distinct');
});

test('deterministic seeding returns identical output for same seed and fresh wording for new seed', () => {
  const a = synthesizeVenueCopy({ vibeKey: 'coffee', venueName: 'Third Wave', seedKey: 'tw:1' });
  const b = synthesizeVenueCopy({ vibeKey: 'coffee', venueName: 'Third Wave', seedKey: 'tw:1' });
  assert.deepEqual(a, b);

  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const res = synthesizeVenueCopy({
      vibeKey: 'coffee',
      venueName: 'Third Wave',
      seedKey: `tw:${i + 100}`,
    });
    seen.add(res.headline);
  }
  assert.ok(seen.size >= 15, `Expected high title diversity across 20 seeds, got ${seen.size}`);
});

test('quiz deck has strictly 4 cards and shuffles phrasing across seeds', () => {
  const deckA = buildQuizDeck(101);
  assert.equal(deckA.length, 4);
  assert.deepEqual(
    deckA.map((c) => c.id),
    ['hunger', 'energy', 'occasion', 'company']
  );

  const qVariants = new Set<string>();
  const optVariants = new Set<string>();
  for (let s = 1; s <= 15; s++) {
    const d = buildQuizDeck(s * 37);
    qVariants.add(d[0].question);
    optVariants.add(d[0].options[0].label);
  }
  assert.ok(qVariants.size >= 3, 'Quiz questions should rotate wording across shuffles');
  assert.ok(optVariants.size >= 3, 'Quiz option labels should rotate wording across shuffles');
});

test('adaptive quiz deck rewrites Cards 2, 3, and 4 based on user selections', () => {
  const mealDeck = buildAdaptiveQuizDeck({ hunger: 'proper-meal' }, 77);
  const sweetDeck = buildAdaptiveQuizDeck({ hunger: 'sweet-craving' }, 77);
  const skipDeck = buildAdaptiveQuizDeck({ hunger: 'not-hungry' }, 77);

  assert.notEqual(mealDeck[1].question, sweetDeck[1].question);
  assert.notEqual(sweetDeck[1].question, skipDeck[1].question);
  assert.notEqual(mealDeck[1].options[0].label, skipDeck[1].options[0].label);

  const walkCard3 = buildAdaptiveQuizDeck({ hunger: 'coffee-light', energy: 'walk-move' }, 77)[2];
  const makeCard3 = buildAdaptiveQuizDeck({ hunger: 'not-hungry', energy: 'make-try' }, 77)[2];
  assert.notEqual(walkCard3.question, makeCard3.question);
  assert.notEqual(walkCard3.options[0].label, makeCard3.options[0].label);

  const mealBuzzCard4 = buildAdaptiveQuizDeck(
    { hunger: 'proper-meal', energy: 'buzzing-social' },
    77
  )[3];
  const makeCard4 = buildAdaptiveQuizDeck(
    { hunger: 'not-hungry', energy: 'make-try' },
    77
  )[3];
  assert.match(mealBuzzCard4.question, /feast/i);
  assert.match(makeCard4.question, /making/i);

  assert.equal(resolveQuizImageKey({ hunger: 'sweet-craving' }), 'dessert');
  assert.equal(resolveQuizImageKey({ hunger: 'not-hungry', energy: 'make-try' }), 'pottery');
  assert.equal(resolveQuizImageKey({ energy: 'walk-move' }), 'lake');
  assert.equal(resolveQuizImageKey({ energy: 'buzzing-social' }), 'vinyl');
});

test('gemini creative brief produces diverse non-empty framing seeds', () => {
  const briefs = new Set<string>();
  for (let i = 0; i < 12; i++) {
    const b = buildGeminiCreativeBrief(`prompt-${i}`);
    assert.ok(b.length > 40);
    briefs.add(b);
  }
  assert.ok(briefs.size >= 8, `Expected varied Gemini creative briefs, got ${briefs.size}`);
});
