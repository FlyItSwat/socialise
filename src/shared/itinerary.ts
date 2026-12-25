import type {
  CompanyType,
  Experience,
  ExperienceStep,
  MoodSelection,
} from './types.ts';
import { formatBudget, formatDuration } from './validator.ts';
import { synthesizeVenueCopy, type VenueVibeKey } from './copyRepository.ts';

export type DurationKey =
  | 'under_hour'
  | 'short'
  | 'medium'
  | 'half_day'
  | 'full_day'
  | 'weekend';

export interface DurationProfile {
  key: DurationKey;
  label: string;
  targetMins: number;
  minMins: number;
  maxMins: number;
  targetStops: number;
  targetSteps: number;
  bestTime: string;
  arcDescription: string;
  stepSlots: Array<{ label: string; mins: number }>;
}

export type BudgetTier = 'free_low' | 'light' | 'moderate' | 'splurge' | 'flexible';

export interface BudgetProfile {
  tier: BudgetTier;
  min: number;
  max: number;
  currency: string;
  guidance: string;
}

export interface PlaceCandidateLike {
  id: string;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  googleMapsUrl: string | null;
  rating: number | null;
  userRatingCount: number | null;
  priceLevel: string | null;
  primaryType: string | null;
  editorialSummary: string | null;
  openingHoursToday: string | null;
  types: string[];
  vibeKey: VenueVibeKey;
  category: string;
  family: Experience['family'];
  mood: string;
  imageKey: Experience['imageKey'];
}

export function resolveDurationProfile(durationPref?: string): DurationProfile {
  const low = (durationPref || '').toLowerCase();

  if (low.includes('under') || low.includes('30') || low.includes('45') || low.includes('< 1')) {
    return {
      key: 'under_hour',
      label: durationPref || 'Under one hour',
      targetMins: 45,
      minMins: 25,
      maxMins: 60,
      targetStops: 1,
      targetSteps: 3,
      bestTime: 'Anytime you have a quick breather',
      arcDescription: 'A crisp, zero-fluff single-stop micro-escape under 60 minutes.',
      stepSlots: [
        { label: 'Quick arrival', mins: 10 },
        { label: 'The main moment', mins: 25 },
        { label: 'Clean wrap-up', mins: 10 },
      ],
    };
  }

  if (low.includes('1–2') || low.includes('1-2')) {
    return {
      key: 'short',
      label: durationPref || '1–2 hours',
      targetMins: 90,
      minMins: 60,
      maxMins: 120,
      targetStops: 1,
      targetSteps: 3,
      bestTime: 'Morning, late afternoon, or evening',
      arcDescription: 'A focused 90-minute single-anchor outing with room to linger.',
      stepSlots: [
        { label: 'Settle in', mins: 20 },
        { label: 'Main experience', mins: 45 },
        { label: 'Slow finish', mins: 25 },
      ],
    };
  }

  if (low.includes('half')) {
    return {
      key: 'half_day',
      label: durationPref || 'Half-day',
      targetMins: 270,
      minMins: 210,
      maxMins: 330,
      targetStops: 3,
      targetSteps: 4,
      bestTime: 'Morning to lunch or afternoon into sunset',
      arcDescription: 'A balanced 3-stop circuit (~4.5 hours) with effortless transitions.',
      stepSlots: [
        { label: 'Opening stop', mins: 55 },
        { label: 'Mid-arc explore', mins: 75 },
        { label: 'Main highlight', mins: 85 },
        { label: 'Golden-hour finish', mins: 55 },
      ],
    };
  }

  if (low.includes('full')) {
    return {
      key: 'full_day',
      label: durationPref || 'Full-day',
      targetMins: 480,
      minMins: 420,
      maxMins: 570,
      targetStops: 4,
      targetSteps: 6,
      bestTime: 'Morning to evening (10:00 AM – 6:30 PM)',
      arcDescription:
        'A complete morning-to-evening itinerary (~8 hours) spanning 4 distinct local stops with natural meal, walk, and unwind beats.',
      stepSlots: [
        { label: 'Morning kickoff (10:00 AM)', mins: 65 },
        { label: 'Late-morning wander (11:15 AM)', mins: 85 },
        { label: 'Midday meal & recharge (1:00 PM)', mins: 90 },
        { label: 'Afternoon discovery (2:45 PM)', mins: 85 },
        { label: 'Golden-hour treat & stroll (4:30 PM)', mins: 75 },
        { label: 'Evening wind-down (5:45 PM)', mins: 80 },
      ],
    };
  }

  if (low.includes('weekend')) {
    return {
      key: 'weekend',
      label: durationPref || 'Weekend',
      targetMins: 660,
      minMins: 540,
      maxMins: 720,
      targetStops: 4,
      targetSteps: 6,
      bestTime: 'Saturday & Sunday',
      arcDescription:
        'A spacious two-day weekend flow (~11 hours across Saturday & Sunday) combining signature food, fresh air, culture, and evening ambience.',
      stepSlots: [
        { label: 'Saturday morning start', mins: 90 },
        { label: 'Saturday afternoon highlight', mins: 120 },
        { label: 'Saturday evening atmosphere', mins: 120 },
        { label: 'Sunday slow coffee & stroll', mins: 100 },
        { label: 'Sunday afternoon detour', mins: 120 },
        { label: 'Sunday golden-hour finale', mins: 110 },
      ],
    };
  }

  // Default: 2–4 hours
  return {
    key: 'medium',
    label: durationPref || '2–4 hours',
    targetMins: 180,
    minMins: 135,
    maxMins: 240,
    targetStops: 2,
    targetSteps: 4,
    bestTime: 'Late afternoon into evening',
    arcDescription: 'A relaxed 3-hour 2-stop pairing with natural pacing.',
    stepSlots: [
      { label: 'First stop arrival', mins: 35 },
      { label: 'Deep dive', mins: 55 },
      { label: 'Second stop transition', mins: 50 },
      { label: 'Unhurried wrap-up', mins: 40 },
    ],
  };
}

function detectBudgetTier(budgetBand?: string): BudgetTier {
  if (!budgetBand) return 'flexible';
  const cleaned = budgetBand.replace(/[₹£$,]/g, '').toLowerCase();
  if (cleaned.includes('depend') || cleaned.includes('flex') || cleaned.includes('any')) {
    return 'flexible';
  }
  if (cleaned.includes('under') || cleaned.includes('free') || cleaned.includes('cheap')) {
    return 'free_low';
  }
  if (cleaned.includes('1500+') || cleaned.includes('splurge') || cleaned.includes('luxury')) {
    return 'splurge';
  }
  if (cleaned.includes('300–700') || cleaned.includes('300-700')) {
    return 'light';
  }
  if (cleaned.includes('700–1500') || cleaned.includes('700-1500')) {
    return 'moderate';
  }
  const nums = cleaned.match(/\d+/g)?.map((n) => parseInt(n, 10)) || [];
  const maxNum = nums.length > 0 ? Math.max(...nums) : null;
  if (maxNum !== null) {
    if (maxNum <= 350) return 'free_low';
    if (maxNum <= 750) return 'light';
    if (maxNum <= 1600) return 'moderate';
    return 'splurge';
  }
  return 'moderate';
}

export function resolveBudgetProfile(
  budgetBand: string | undefined,
  currency: string,
  durationKey: DurationKey
): BudgetProfile {
  const tier = detectBudgetTier(budgetBand);
  const isLong = durationKey === 'full_day' || durationKey === 'weekend';
  const isHalf = durationKey === 'half_day';

  const scaleTable = (base: Record<Exclude<BudgetTier, 'flexible'>, [number, number]>) => {
    const [rawMin, rawMax] =
      tier === 'flexible'
        ? isLong
          ? base.moderate
          : isHalf
            ? base.light
            : base.light
        : base[tier];

    if (tier === 'free_low') {
      // Strictly honour low cap even on a full day by pairing free spots with 1–2 low-cost treats
      return { min: Math.min(rawMin, rawMax), max: rawMax };
    }
    if (tier === 'flexible' && isLong) {
      return { min: Math.round(rawMin * 1.25), max: Math.round(rawMax * 1.35) };
    }
    return { min: rawMin, max: rawMax };
  };

  let range: { min: number; max: number };
  if (currency === '₹') {
    range = scaleTable({
      free_low: [0, 300],
      light: [300, 700],
      moderate: [700, 1500],
      splurge: [1500, 3000],
    });
  } else if (currency === '¥') {
    range = scaleTable({
      free_low: [0, 1500],
      light: [1500, 3500],
      moderate: [3500, 7000],
      splurge: [7000, 15000],
    });
  } else {
    range = scaleTable({
      free_low: [0, 15],
      light: [15, 32],
      moderate: [32, 65],
      splurge: [65, 130],
    });
  }

  const guidanceByTier: Record<BudgetTier, string> = {
    free_low: `Keep total spend within ${formatBudget(range.min, range.max, currency)} by prioritising free parks, galleries, scenic walks, and one affordable coffee or local snack.`,
    light: `Keep combined spend modest (${formatBudget(range.min, range.max, currency)}) — balance free outdoor/cultural stops with one thoughtfully chosen café or bakery stop.`,
    moderate: `Target ${formatBudget(range.min, range.max, currency)} total with comfortable room for a sit-down meal or workshop plus coffee/dessert.`,
    splurge: `Treat-yourself budget (${formatBudget(range.min, range.max, currency)}) — lean into standout dining, hands-on workshops, tastings, or lively evening spots.`,
    flexible: `Match natural local pricing (~${formatBudget(range.min, range.max, currency)}) for a ${durationKey.replace('_', ' ')} outing.`,
  };

  return {
    tier,
    min: range.min,
    max: range.max,
    currency,
    guidance: guidanceByTier[tier],
  };
}

export function scoreVenueForBudgetAndMood(
  place: PlaceCandidateLike,
  budgetTier: BudgetTier,
  moodDetails?: MoodSelection
): number {
  let score = 0;

  if (budgetTier === 'free_low') {
    if (place.vibeKey === 'park' || place.vibeKey === 'culture') score += 5;
    if (place.vibeKey === 'coffee' || place.vibeKey === 'dessert') score += 2;
    if (place.vibeKey === 'nightlife' || place.vibeKey === 'meal') score -= 2;
    if (place.priceLevel === 'PRICE_LEVEL_FREE' || place.priceLevel === 'PRICE_LEVEL_INEXPENSIVE') {
      score += 4;
    }
    if (place.priceLevel === 'PRICE_LEVEL_EXPENSIVE' || place.priceLevel === 'PRICE_LEVEL_VERY_EXPENSIVE') {
      score -= 5;
    }
  } else if (budgetTier === 'light') {
    if (place.vibeKey === 'coffee' || place.vibeKey === 'dessert' || place.vibeKey === 'park') score += 3;
    if (place.priceLevel === 'PRICE_LEVEL_EXPENSIVE' || place.priceLevel === 'PRICE_LEVEL_VERY_EXPENSIVE') {
      score -= 3;
    }
  } else if (budgetTier === 'splurge') {
    if (place.vibeKey === 'meal' || place.vibeKey === 'creative' || place.vibeKey === 'nightlife') score += 4;
    if (place.priceLevel === 'PRICE_LEVEL_MODERATE' || place.priceLevel === 'PRICE_LEVEL_EXPENSIVE') score += 3;
  }

  const hunger = (moodDetails?.hunger || '').toLowerCase();
  const energy = (moodDetails?.energy || '').toLowerCase();
  if (/starving|meal/.test(hunger) && place.vibeKey === 'meal') score += 4;
  if (/sweet/.test(hunger) && place.vibeKey === 'dessert') score += 4;
  if (/coffee/.test(hunger) && place.vibeKey === 'coffee') score += 4;
  if (/not hungry|skip/.test(hunger) && (place.vibeKey === 'park' || place.vibeKey === 'creative' || place.vibeKey === 'culture')) score += 4;

  if (/walk/.test(energy) && place.vibeKey === 'park') score += 4;
  if (/make/.test(energy) && (place.vibeKey === 'creative' || place.vibeKey === 'culture')) score += 4;
  if (/buzzing/.test(energy) && (place.vibeKey === 'nightlife' || place.vibeKey === 'meal')) score += 3;
  if (/low-key|cozy/.test(energy) && (place.vibeKey === 'coffee' || place.vibeKey === 'culture')) score += 3;

  if (typeof place.rating === 'number') score += place.rating * 0.5;
  return score;
}

function buildMultiStopArc(
  primary: PlaceCandidateLike,
  extras: PlaceCandidateLike[],
  durationProfile: DurationProfile,
  budgetProfile: BudgetProfile,
  city: string,
  neighbourhood: string,
  weatherSummary: string | null,
  company: CompanyType | undefined,
  moodDetails: MoodSelection | undefined,
  seedNonce: number,
  usedTitles: Set<string>,
  usedWhyOpeners: Set<string>,
  usedStepTitles: Set<string>
): Experience {
  const allStops = [primary, ...extras].slice(0, durationProfile.targetStops);
  const seedKey = `${allStops.map((s) => s.id).join('+')}:${durationProfile.key}:${budgetProfile.tier}:${seedNonce}`;
  const baseCopy = synthesizeVenueCopy({
    vibeKey: primary.vibeKey,
    venueName: primary.name,
    seedKey,
    company,
    moodDetails,
    usedTitles,
    usedWhyOpeners,
    usedStepTitles,
  });

  const isMultiStop = allStops.length > 1;
  const lastStop = allStops[allStops.length - 1];
  let title = baseCopy.headline;
  if (isMultiStop) {
    const pattern = Math.abs(seedNonce) % 4;
    if (pattern === 0) {
      title = `${primary.name} to ${lastStop.name}`;
    } else if (pattern === 1) {
      title = `${neighbourhood} trail: ${primary.name} & ${lastStop.name}`;
    } else if (pattern === 2) {
      title =
        durationProfile.targetMins >= 420
          ? `Morning-to-evening via ${primary.name}`
          : `Slow circuit around ${primary.name}`;
    } else {
      title = `${primary.name} & ${allStops.length - 1} stops nearby`;
    }
  } else if (durationProfile.key === 'under_hour') {
    title = `Quick reset at ${primary.name}`;
  }

  // Build steps matched cleanly to durationProfile.stepSlots and assigned across stops
  const steps: ExperienceStep[] = durationProfile.stepSlots.map((slot, idx) => {
    const stop = allStops[Math.min(allStops.length - 1, Math.floor((idx * allStops.length) / durationProfile.stepSlots.length))];
    const stopCopy =
      stop.id === primary.id
        ? baseCopy
        : synthesizeVenueCopy({
            vibeKey: stop.vibeKey,
            venueName: stop.name,
            seedKey: `${stop.id}:${idx}:${seedNonce}`,
            company,
            moodDetails,
          });
    const templateStep = stopCopy.steps[idx % stopCopy.steps.length];
    const budgetHint =
      budgetProfile.tier === 'free_low' && idx === 0
        ? ` Keep spend light here so the whole outing stays within ${formatBudget(budgetProfile.min, budgetProfile.max, budgetProfile.currency)}.`
        : '';

    return {
      order: idx + 1,
      title: isMultiStop ? `${slot.label} · ${stop.name}` : `${slot.label} — ${templateStep.title}`,
      description: `${templateStep.description}${budgetHint}`,
      durationMins: slot.mins,
      travelNote:
        isMultiStop && idx > 0
          ? `Head over to ${stop.name} in ${neighbourhood}.`
          : undefined,
      photoPrompt: templateStep.photoPrompt,
    };
  });

  const totalDurationMins = steps.reduce((acc, s) => acc + s.durationMins, 0);

  const locations: Experience['locations'] = allStops.map((p) => ({
    name: p.name,
    placeId: p.id,
    address: p.address,
    neighbourhood,
    city,
    lat: p.lat,
    lng: p.lng,
    googleMapsUrl: p.googleMapsUrl,
    sourceUrl: p.googleMapsUrl,
    reviewSnippet: p.editorialSummary,
    openingHours: p.openingHoursToday,
    bookingRequired: false,
    verifiedFact: true,
  }));

  const stopNamesList = allStops.map((s) => s.name);
  const humanDuration = formatDuration(totalDurationMins).toLowerCase();
  const description = isMultiStop
    ? `${allStops.length}-stop route (${humanDuration}) linking ${stopNamesList.join(', ')} in ${neighbourhood}, ${city} — paced within ${formatBudget(budgetProfile.min, budgetProfile.max, budgetProfile.currency)}.`
    : primary.editorialSummary ||
      `${primary.name} is a popular ${primary.primaryType?.toLowerCase() || 'local spot'} in ${neighbourhood}, ${city}, paced for ${humanDuration}.`;

  const budgetNote =
    budgetProfile.tier === 'free_low'
      ? `Budget-smart: paced to stay within ${formatBudget(budgetProfile.min, budgetProfile.max, budgetProfile.currency)}.`
      : `Paced for ${humanDuration} within ${formatBudget(budgetProfile.min, budgetProfile.max, budgetProfile.currency)}.`;

  const warnings: string[] = [];
  if (weatherSummary && weatherSummary.includes('rain')) {
    warnings.push('Light rain is possible today — pack an umbrella or pick indoor seating.');
  }
  if (primary.openingHoursToday) {
    warnings.push(`Hours note: ${primary.openingHoursToday}`);
  }

  const carry = [...baseCopy.thingsToCarry];
  if (durationProfile.key === 'full_day' || durationProfile.key === 'weekend') {
    if (!carry.some((c) => /power bank|charger/i.test(c))) carry.push('Portable power bank');
    if (!carry.some((c) => /water/i.test(c))) carry.push('Refillable water bottle');
  }
  if (budgetProfile.tier === 'free_low' && !carry.some((c) => /water/i.test(c))) {
    carry.push('Refillable water bottle (saves on impulse drinks)');
  }

  const sources: Experience['sources'] = allStops
    .filter((s) => Boolean(s.googleMapsUrl))
    .map((s) => ({
      label: s.name,
      url: s.googleMapsUrl,
      type: 'google_maps',
    }));

  return {
    id: `gplace-${primary.id}-${durationProfile.key}`,
    title,
    subtitle: isMultiStop
      ? `${allStops.length} stops · ${neighbourhood}`
      : primary.rating
        ? `${primary.primaryType || primary.category} · ${primary.rating.toFixed(1)}★`
        : primary.primaryType || primary.category,
    description,
    whyForYou: `${baseCopy.whyLine} ${budgetNote}`.slice(0, 260),
    family: primary.family,
    category: isMultiStop ? 'Multi-stop' : primary.category,
    mood: primary.mood,
    neighbourhood,
    city,
    budgetMin: budgetProfile.min,
    budgetMax: budgetProfile.max,
    budgetLabel: formatBudget(budgetProfile.min, budgetProfile.max, budgetProfile.currency),
    currency: budgetProfile.currency,
    durationMins: totalDurationMins,
    durationLabel: formatDuration(totalDurationMins),
    bestTime: durationProfile.bestTime,
    companySuitability: company ? [company] : ['solo', 'friend', 'group'],
    dietaryTags: [],
    noveltyScore: 4,
    imageKey: primary.imageKey,
    coverImageLabel: primary.primaryType || primary.category,
    isIllustrativeImage: true,
    googleMapsUrl: primary.googleMapsUrl,
    thingsToCarry: carry.slice(0, 6),
    locations,
    steps,
    routeSummary: isMultiStop
      ? `Route: ${stopNamesList.join(' → ')} in ${neighbourhood}.`
      : `Head straight to ${primary.name} in ${neighbourhood}${primary.address ? ` (${primary.address.split(',')[0]})` : ''}.`,
    bookingInfo: null,
    warnings,
    verificationStatus: 'verified',
    sources,
    collection: `${neighbourhood} circuit`,
    isTrending: (primary.rating || 0) >= 4.4,
    isNew: true,
  };
}

export function composeAdaptiveOutings(params: {
  places: PlaceCandidateLike[];
  city: string;
  neighbourhood: string;
  currency: string;
  durationPref?: string;
  budgetBand?: string;
  company?: CompanyType;
  moodDetails?: MoodSelection;
  weatherSummary: string | null;
  count?: number;
  seedNonce?: number;
}): Experience[] {
  const {
    places,
    city,
    neighbourhood,
    currency,
    durationPref,
    budgetBand,
    company,
    moodDetails,
    weatherSummary,
    count = 4,
    seedNonce = Date.now(),
  } = params;

  if (places.length === 0) return [];

  const durationProfile = resolveDurationProfile(durationPref);
  const budgetProfile = resolveBudgetProfile(budgetBand, currency, durationProfile.key);

  const ranked = [...places].sort(
    (a, b) =>
      scoreVenueForBudgetAndMood(b, budgetProfile.tier, moodDetails) -
      scoreVenueForBudgetAndMood(a, budgetProfile.tier, moodDetails)
  );

  const usedTitles = new Set<string>();
  const usedWhyOpeners = new Set<string>();
  const usedStepTitles = new Set<string>();

  const out: Experience[] = [];
  const totalOutings = Math.min(count, ranked.length);

  for (let i = 0; i < totalOutings; i++) {
    const primary = ranked[i];
    const remaining = ranked.filter((p) => p.id !== primary.id);
    // Pick complementary vibes for multi-stop outings (e.g., avoid 4 cafes in a row)
    const extras: PlaceCandidateLike[] = [];
    const seenVibes = new Set<VenueVibeKey>([primary.vibeKey]);
    for (const candidate of remaining) {
      if (extras.length >= durationProfile.targetStops - 1) break;
      if (!seenVibes.has(candidate.vibeKey)) {
        seenVibes.add(candidate.vibeKey);
        extras.push(candidate);
      }
    }
    for (const candidate of remaining) {
      if (extras.length >= durationProfile.targetStops - 1) break;
      if (!extras.some((e) => e.id === candidate.id)) {
        extras.push(candidate);
      }
    }

    out.push(
      buildMultiStopArc(
        primary,
        extras,
        durationProfile,
        budgetProfile,
        city,
        neighbourhood,
        weatherSummary,
        company,
        moodDetails,
        seedNonce + i * 37,
        usedTitles,
        usedWhyOpeners,
        usedStepTitles
      )
    );
  }

  return out;
}
