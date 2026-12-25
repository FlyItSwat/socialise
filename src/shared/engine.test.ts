import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coerceCandidateToExperience,
  formatBudget,
  formatDuration,
  parseBudgetBandMax,
  validateExperienceCandidate,
} from './validator.ts';
import { personalizeReason, rankExperiences } from './personalization.ts';
import {
  buildCompletionLedgerEvent,
  computeXpTotal,
  evaluateNewAchievements,
} from './xp.ts';
import { SAMPLE_EXPERIENCES } from './sampleData.ts';
import {
  composeAdaptiveOutings,
  resolveBudgetProfile,
  resolveDurationProfile,
  type PlaceCandidateLike,
} from './itinerary.ts';

test('formatBudget and formatDuration produce clean human labels', () => {
  assert.equal(formatBudget(0, 0, '₹'), 'Free');
  assert.equal(formatBudget(650, 1150, '₹'), '₹650–₹1,150');
  assert.equal(formatDuration(45), '45 mins');
  assert.equal(formatDuration(60), '1 hour');
  assert.equal(formatDuration(150), '2.5 hours');
  assert.equal(parseBudgetBandMax('Under ₹300'), 350);
  assert.equal(parseBudgetBandMax('₹700–₹1,500'), 1600);
});

test('validator rejects fabricated coordinates and enforces honest grounding tiers', () => {
  const groundedUrls = new Set(['https://example.com/verified-venue']);
  const candidate = coerceCandidateToExperience(
    {
      title: 'Evening Walk & Tea',
      description: 'A grounded evening walk around the heritage square ending at a local tea room.',
      family: 'Micro-adventure',
      category: 'Culture',
      budgetMin: 200,
      budgetMax: 450,
      durationMins: 120,
      locations: [
        {
          name: 'Verified Tea House',
          sourceUrl: 'https://example.com/verified-venue',
          lat: 12.9716,
          lng: 77.5946,
        },
        {
          name: 'Unverified Stop',
          sourceUrl: 'https://fake-hallucinated.invalid/stop',
          lat: 12.98,
          lng: 77.6,
        },
      ],
      steps: [{ title: 'Start walking', description: 'Walk 1km along the lane', durationMins: 60 }],
      sources: [
        { label: 'Verified Listing', url: 'https://example.com/verified-venue' },
        { label: 'Fake Listing', url: 'https://fake-hallucinated.invalid/stop' },
      ],
    },
    0,
    { city: 'Bengaluru', neighbourhood: 'Indiranagar' },
    groundedUrls
  );

  // Hallucinated URL must be stripped during coercion
  assert.equal(candidate.sources.length, 1);
  assert.equal(candidate.locations[0].verifiedFact, true);
  assert.equal(candidate.locations[1].verifiedFact, false);
  assert.equal(candidate.locations[1].sourceUrl, null);

  const report = validateExperienceCandidate(candidate, groundedUrls, {
    budgetBand: '₹300–₹700',
  });
  assert.equal(report.isValid, true);
  assert.equal(report.groundingTier, 'verified');

  // Out-of-bounds latitude must fail deterministic validation
  candidate.locations[0].lat = 199;
  const badReport = validateExperienceCandidate(candidate, groundedUrls);
  assert.equal(badReport.isValid, false);
  assert.ok(badReport.issues.some((i) => i.includes('Invalid coordinates')));
});

test('validator marks ungrounded AI output as estimated with warning', () => {
  const emptyUrls = new Set<string>();
  const candidate = coerceCandidateToExperience(
    {
      title: 'Weekend Sketch Walk',
      description: 'Bring a sketchbook to explore the shaded park corners and grab coffee after.',
      family: 'Do-something',
      category: 'Art',
      budgetMin: 900,
      budgetMax: 1200,
      durationMins: 120,
      steps: [{ title: 'Sketch', description: 'Spend 45 mins sketching trees', durationMins: 45 }],
    },
    1,
    { city: 'Bengaluru', neighbourhood: 'Basavanagudi' },
    emptyUrls
  );

  const report = validateExperienceCandidate(candidate, emptyUrls, {
    budgetBand: 'Under ₹300',
  });
  assert.equal(report.isValid, true);
  assert.equal(report.groundingTier, 'estimated');
  assert.ok(report.warnings.some((w) => w.includes('budget')));
});

test('personalization ranking prioritizes explicit query and user feedback', () => {
  const ranked = rankExperiences(SAMPLE_EXPERIENCES, {
    city: 'Bengaluru',
    queryText: 'pottery stoneware',
    feedback: {
      'sample-three-stop-dessert': 'not_interested',
    },
  });

  assert.equal(ranked[0].id, 'sample-pottery-slow-afternoon');
  assert.equal(ranked[ranked.length - 1].id, 'sample-three-stop-dessert');
  assert.ok(
    personalizeReason(SAMPLE_EXPERIENCES[1], { interests: ['Pottery'] }).includes('pottery')
  );
});

test('XP ledger prevents duplicate awards and unlocks achievements accurately', () => {
  const existingKeys = new Set<string>();
  const first = buildCompletionLedgerEvent('plan-1', 'Lake Loop', 'self_reported', existingKeys);
  assert.ok(first);
  assert.equal(first.xpDelta, 50);

  existingKeys.add(first.eventKey);
  const duplicate = buildCompletionLedgerEvent('plan-1', 'Lake Loop', 'partner_verified', existingKeys);
  assert.equal(duplicate, null);

  const second = buildCompletionLedgerEvent('plan-2', 'Pottery', 'evidence_submitted', existingKeys);
  assert.ok(second);
  assert.equal(second.xpDelta, 85);

  assert.equal(computeXpTotal([first, second]), 135);

  const newlyUnlocked = evaluateNewAchievements(
    {
      completedCount: 2,
      memoryCount: 1,
      distinctNeighbourhoods: 2,
      socialCompletedCount: 1,
      evidenceCount: 1,
    },
    new Set(['first-experience'])
  );
  assert.equal(newlyUnlocked.length, 4);
  assert.ok(newlyUnlocked.some((a) => a.id === 'neighbourhood-explorer'));
  assert.ok(!newlyUnlocked.some((a) => a.id === 'first-experience'));
});

test('resolveDurationProfile scales stop counts and hours from Under one hour to Full-day', () => {
  const quick = resolveDurationProfile('Under one hour');
  assert.equal(quick.key, 'under_hour');
  assert.equal(quick.targetMins, 45);
  assert.equal(quick.targetStops, 1);
  assert.equal(quick.targetSteps, 3);

  const fullDay = resolveDurationProfile('Full-day');
  assert.equal(fullDay.key, 'full_day');
  assert.equal(fullDay.targetMins, 480);
  assert.equal(fullDay.targetStops, 4);
  assert.equal(fullDay.targetSteps, 6);

  const sumStepMins = fullDay.stepSlots.reduce((acc, s) => acc + s.mins, 0);
  assert.equal(sumStepMins, 480);
});

test('resolveBudgetProfile honors Under ₹300 cap even on Full-day and scales across currencies', () => {
  const tightFullDay = resolveBudgetProfile('Under ₹300', '₹', 'full_day');
  assert.equal(tightFullDay.tier, 'free_low');
  assert.ok(tightFullDay.max <= 300);

  const splurgeFullDay = resolveBudgetProfile('₹1,500+', '₹', 'full_day');
  assert.equal(splurgeFullDay.tier, 'splurge');
  assert.ok(splurgeFullDay.min >= 1500);

  const usdLight = resolveBudgetProfile('₹300–₹700', '$', 'medium');
  assert.equal(usdLight.currency, '$');
  assert.ok(usdLight.max <= 50);
});

test('composeAdaptiveOutings produces 8-hour multi-stop Full-day and <1h micro itineraries within budget', () => {
  const samplePlaces: PlaceCandidateLike[] = [
    {
      id: 'p1',
      name: 'Third Wave Coffee',
      address: '100 Feet Rd, Indiranagar',
      lat: 12.97,
      lng: 77.64,
      googleMapsUrl: 'https://maps.google.com/?q=Third+Wave',
      rating: 4.5,
      userRatingCount: 500,
      priceLevel: 'PRICE_LEVEL_INEXPENSIVE',
      primaryType: 'Coffee shop',
      editorialSummary: null,
      openingHoursToday: null,
      types: ['cafe'],
      vibeKey: 'coffee',
      category: 'Food',
      family: 'Curated moment',
      mood: 'Relaxed',
      imageKey: 'hero',
    },
    {
      id: 'p2',
      name: 'Cubbon Park',
      address: 'Kasturba Rd, Bengaluru',
      lat: 12.976,
      lng: 77.592,
      googleMapsUrl: 'https://maps.google.com/?q=Cubbon+Park',
      rating: 4.7,
      userRatingCount: 12000,
      priceLevel: 'PRICE_LEVEL_FREE',
      primaryType: 'Park',
      editorialSummary: null,
      openingHoursToday: null,
      types: ['park'],
      vibeKey: 'park',
      category: 'Nature',
      family: 'Escape',
      mood: 'Peaceful',
      imageKey: 'lake',
    },
    {
      id: 'p3',
      name: 'Blossoms Book House',
      address: 'Church St, Bengaluru',
      lat: 12.975,
      lng: 77.604,
      googleMapsUrl: 'https://maps.google.com/?q=Blossoms',
      rating: 4.8,
      userRatingCount: 8000,
      priceLevel: 'PRICE_LEVEL_INEXPENSIVE',
      primaryType: 'Bookstore',
      editorialSummary: null,
      openingHoursToday: null,
      types: ['book_store'],
      vibeKey: 'culture',
      category: 'Culture',
      family: 'Micro-adventure',
      mood: 'Exploratory',
      imageKey: 'market',
    },
    {
      id: 'p4',
      name: 'Bologna Bakery',
      address: '12th Main, Indiranagar',
      lat: 12.972,
      lng: 77.638,
      googleMapsUrl: 'https://maps.google.com/?q=Bologna',
      rating: 4.6,
      userRatingCount: 300,
      priceLevel: 'PRICE_LEVEL_MODERATE',
      primaryType: 'Bakery',
      editorialSummary: null,
      openingHoursToday: null,
      types: ['bakery'],
      vibeKey: 'dessert',
      category: 'Food',
      family: 'Social mission',
      mood: 'Playful',
      imageKey: 'dessert',
    },
  ];

  const fullDayOutings = composeAdaptiveOutings({
    places: samplePlaces,
    city: 'Bengaluru',
    neighbourhood: 'Indiranagar',
    currency: '₹',
    durationPref: 'Full-day',
    budgetBand: 'Under ₹300',
    company: 'friend',
    weatherSummary: null,
    count: 2,
    seedNonce: 42,
  });

  assert.equal(fullDayOutings.length, 2);
  assert.equal(fullDayOutings[0].durationMins, 480);
  assert.equal(fullDayOutings[0].durationLabel, '8 hours');
  assert.equal(fullDayOutings[0].steps.length, 6);
  assert.equal(fullDayOutings[0].locations.length, 4);
  assert.ok(fullDayOutings[0].budgetMax <= 300);
  assert.ok(!/full[- ]day|half[- ]day/i.test(fullDayOutings[0].title));
  assert.ok(!/full[- ]day|half[- ]day/i.test(fullDayOutings[0].subtitle || ''));
  assert.ok(!/full[- ]day|half[- ]day/i.test(fullDayOutings[0].description));
  assert.ok(!/full[- ]day|half[- ]day/i.test(fullDayOutings[0].durationLabel));

  const quickOutings = composeAdaptiveOutings({
    places: samplePlaces,
    city: 'Bengaluru',
    neighbourhood: 'Indiranagar',
    currency: '₹',
    durationPref: 'Under one hour',
    budgetBand: '₹1,500+',
    company: 'solo',
    weatherSummary: null,
    count: 2,
    seedNonce: 99,
  });

  assert.equal(quickOutings[0].durationMins, 45);
  assert.equal(quickOutings[0].steps.length, 3);
  assert.equal(quickOutings[0].locations.length, 1);
  assert.ok(quickOutings[0].budgetMin >= 1500);
});
