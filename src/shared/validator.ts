import type { Experience, ExperienceEngineRequest, ValidationReport } from './types.ts';

export interface RawCandidate {
  title?: unknown;
  subtitle?: unknown;
  description?: unknown;
  whyForYou?: unknown;
  family?: unknown;
  category?: unknown;
  mood?: unknown;
  neighbourhood?: unknown;
  city?: unknown;
  budgetMin?: unknown;
  budgetMax?: unknown;
  currency?: unknown;
  durationMins?: unknown;
  bestTime?: unknown;
  companySuitability?: unknown;
  dietaryTags?: unknown;
  noveltyScore?: unknown;
  imageKey?: unknown;
  locations?: unknown;
  steps?: unknown;
  thingsToCarry?: unknown;
  googleMapsUrl?: unknown;
  routeSummary?: unknown;
  bookingInfo?: unknown;
  warnings?: unknown;
  sources?: unknown;
  verificationStatus?: unknown;
}

const ALLOWED_FAMILIES = new Set([
  'Micro-adventure',
  'Do-something',
  'Social mission',
  'Escape',
  'Curated moment',
]);

const ALLOWED_IMAGE_KEYS = new Set(['hero', 'pottery', 'dessert', 'lake', 'market', 'vinyl']);

export function parseBudgetBandMax(band?: string): number | null {
  if (!band) return null;
  const cleaned = band.replace(/[₹£$,]/g, '').toLowerCase();
  if (cleaned.includes('under 300')) return 350;
  if (cleaned.includes('300–700') || cleaned.includes('300-700')) return 800;
  if (cleaned.includes('700–1500') || cleaned.includes('700-1500')) return 1600;
  if (cleaned.includes('1500+')) return 10000;
  const numMatch = cleaned.match(/(\d+)/g);
  if (numMatch && numMatch.length > 0) {
    return parseInt(numMatch[numMatch.length - 1], 10);
  }
  return null;
}

export function formatDuration(mins: number): string {
  const safe = Math.max(20, Math.min(720, Math.round(mins)));
  if (safe < 60) return `${safe} mins`;
  const hrs = Math.round((safe / 60) * 2) / 2;
  return hrs === 1 ? '1 hour' : `${hrs} hours`;
}

export function formatBudget(min: number, max: number, currency = '₹'): string {
  const safeMin = Math.max(0, Math.round(min));
  const safeMax = Math.max(safeMin, Math.round(max));
  if (safeMin === 0 && safeMax === 0) return 'Free';
  if (safeMin === safeMax) return `${currency}${safeMax.toLocaleString('en-IN')}`;
  return `${currency}${safeMin.toLocaleString('en-IN')}–${currency}${safeMax.toLocaleString('en-IN')}`;
}

export function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

/**
 * Deterministic backend validator separate from Gemini.
 * Ensures no fabricated coordinates, valid numeric bounds, grounded sources,
 * honest verification tiers, and explicit dietary/booking warnings.
 */
export function validateExperienceCandidate(
  candidate: Experience,
  groundedUrls: Set<string>,
  request?: Pick<ExperienceEngineRequest, 'budgetBand' | 'preferences' | 'groupContext'>
): ValidationReport {
  const issues: string[] = [];
  const warnings: string[] = [...(candidate.warnings || [])];

  if (!candidate.title || candidate.title.length < 4) {
    issues.push('Experience title is missing or too short.');
  }
  if (!candidate.description || candidate.description.length < 15) {
    issues.push('Experience description lacks practical detail.');
  }
  if (!ALLOWED_FAMILIES.has(candidate.family)) {
    issues.push(`Unrecognized experience family: ${candidate.family}`);
  }
  if (!Array.isArray(candidate.steps) || candidate.steps.length === 0) {
    issues.push('Experience must include at least one executable step.');
  }
  if (!Number.isFinite(candidate.durationMins) || candidate.durationMins < 20 || candidate.durationMins > 720) {
    issues.push('Estimated duration is outside realistic single-outing bounds (20–720 mins).');
  }
  if (!Number.isFinite(candidate.budgetMin) || !Number.isFinite(candidate.budgetMax) || candidate.budgetMin < 0 || candidate.budgetMax < candidate.budgetMin) {
    issues.push('Budget range is invalid or negative.');
  }

  // Validate coordinates & source grounding honestly
  let hasVerifiedUrl = false;
  for (const loc of candidate.locations) {
    if ((loc.lat !== null && (loc.lat < -90 || loc.lat > 90)) || (loc.lng !== null && (loc.lng < -180 || loc.lng > 180))) {
      issues.push(`Invalid coordinates for location "${loc.name}".`);
    }
    if (loc.sourceUrl && groundedUrls.has(loc.sourceUrl)) {
      hasVerifiedUrl = true;
    }
  }

  const hasGroundedSource = candidate.sources.some(
    (s) => s.url !== null && (groundedUrls.has(s.url) || s.type === 'google_places' || s.type === 'google_maps')
  );

  // Determine honest verification tier
  let groundingTier: ValidationReport['groundingTier'] = 'curated_sample';
  if (candidate.verificationStatus === 'curated_sample' && !hasVerifiedUrl && !hasGroundedSource) {
    groundingTier = 'curated_sample';
  } else if (hasVerifiedUrl || hasGroundedSource) {
    groundingTier = 'verified';
  } else {
    groundingTier = 'estimated';
    warnings.push('Venue availability and opening hours are estimated — confirm directly before heading out.');
  }

  // Check request budget bound
  const requestedBudgetMax = parseBudgetBandMax(request?.budgetBand || request?.groupContext?.budgetLimit);
  if (requestedBudgetMax !== null && candidate.budgetMin > requestedBudgetMax * 1.15) {
    warnings.push(`Estimated cost (${candidate.budgetLabel}) may exceed your preferred budget.`);
  }

  // Dietary awareness check
  const dietary = request?.preferences?.dietary || [];
  if (dietary.length > 0 && candidate.category.toLowerCase().includes('food')) {
    const missing = dietary.filter(
      (d) => d !== 'No restrictions' && !candidate.dietaryTags.some((t) => t.toLowerCase().includes(d.toLowerCase()))
    );
    if (missing.length > 0) {
      warnings.push(`Confirm ${missing.join(', ')} options with the venue before ordering.`);
    }
  }

  if (candidate.bookingInfo && !warnings.some((w) => w.toLowerCase().includes('book'))) {
    warnings.push(candidate.bookingInfo);
  }

  // Deduplicate warnings
  const uniqueWarnings = Array.from(new Set(warnings)).slice(0, 5);

  return {
    isValid: issues.length === 0,
    issues,
    warnings: uniqueWarnings,
    groundingTier,
  };
}

export function coerceCandidateToExperience(
  raw: RawCandidate,
  index: number,
  defaults: { city: string; neighbourhood: string; isCuratedSample?: boolean },
  groundedUrls: Set<string>
): Experience {
  const budgetMin = typeof raw.budgetMin === 'number' && Number.isFinite(raw.budgetMin) ? Math.max(0, raw.budgetMin) : 0;
  const budgetMax = typeof raw.budgetMax === 'number' && Number.isFinite(raw.budgetMax) ? Math.max(budgetMin, raw.budgetMax) : budgetMin;
  const durationMins = typeof raw.durationMins === 'number' && Number.isFinite(raw.durationMins) ? Math.max(25, Math.min(720, raw.durationMins)) : 120;
  const currency = sanitizeString(raw.currency, 6, '₹');
  const familyRaw = sanitizeString(raw.family, 40, 'Curated moment');
  const family = (ALLOWED_FAMILIES.has(familyRaw) ? familyRaw : 'Curated moment') as Experience['family'];
  const imageKeyRaw = sanitizeString(raw.imageKey, 20, 'hero');
  const imageKey = (ALLOWED_IMAGE_KEYS.has(imageKeyRaw) ? imageKeyRaw : 'hero') as Experience['imageKey'];

  const rawLocations = Array.isArray(raw.locations) ? raw.locations : [];
  const locations: Experience['locations'] = rawLocations.slice(0, 6).map((loc: any) => {
    const rawUrl = typeof loc?.googleMapsUrl === 'string'
      ? loc.googleMapsUrl
      : typeof loc?.sourceUrl === 'string'
        ? loc.sourceUrl
        : null;
    const verifiedUrl = rawUrl && groundedUrls.has(rawUrl) ? rawUrl : null;
    return {
      name: sanitizeString(loc?.name, 100, defaults.neighbourhood),
      placeId: typeof loc?.placeId === 'string' ? loc.placeId.slice(0, 128) : null,
      address: typeof loc?.address === 'string' ? loc.address.slice(0, 200) : null,
      neighbourhood: sanitizeString(loc?.neighbourhood, 80, defaults.neighbourhood),
      city: sanitizeString(loc?.city, 80, defaults.city),
      lat: typeof loc?.lat === 'number' && Number.isFinite(loc.lat) && Math.abs(loc.lat) <= 90 ? loc.lat : null,
      lng: typeof loc?.lng === 'number' && Number.isFinite(loc.lng) && Math.abs(loc.lng) <= 180 ? loc.lng : null,
      sourceUrl: verifiedUrl,
      googleMapsUrl: verifiedUrl,
      reviewSnippet: typeof loc?.reviewSnippet === 'string' ? loc.reviewSnippet.slice(0, 200) : null,
      openingHours: typeof loc?.openingHours === 'string' ? loc.openingHours.slice(0, 120) : null,
      bookingRequired: Boolean(loc?.bookingRequired),
      verifiedFact: Boolean(verifiedUrl),
    };
  });

  if (locations.length === 0) {
    locations.push({
      name: defaults.neighbourhood,
      placeId: null,
      address: null,
      neighbourhood: defaults.neighbourhood,
      city: defaults.city,
      lat: null,
      lng: null,
      sourceUrl: null,
      googleMapsUrl: null,
      openingHours: null,
      bookingRequired: false,
      verifiedFact: false,
    });
  }

  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const steps: Experience['steps'] = rawSteps.slice(0, 8).map((st: any, idx: number) => ({
    order: idx + 1,
    title: sanitizeString(st?.title, 100, `Stop ${idx + 1}`),
    description: sanitizeString(st?.description, 320, 'Enjoy the moment at your own pace.'),
    durationMins: typeof st?.durationMins === 'number' && Number.isFinite(st.durationMins) ? Math.max(10, Math.min(240, Math.round(st.durationMins))) : 45,
    travelNote: typeof st?.travelNote === 'string' ? st.travelNote.slice(0, 140) : undefined,
    photoPrompt: typeof st?.photoPrompt === 'string' ? st.photoPrompt.slice(0, 160) : 'Snap a quick moment from this stop for Memory Lane.',
  }));

  if (steps.length === 0) {
    steps.push({
      order: 1,
      title: 'Begin the experience',
      description: 'Start at the primary neighbourhood anchor and move at a relaxed pace.',
      durationMins,
      photoPrompt: 'Take a photo right when you arrive.',
    });
  }

  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  const sources: Experience['sources'] = rawSources
    .map((s: any) => {
      const url = typeof s?.url === 'string' && groundedUrls.has(s.url) ? s.url : null;
      const isMaps = Boolean(url && (url.includes('google.com/maps') || url.includes('maps.google')));
      return {
        label: sanitizeString(s?.label, 100, 'Verified place'),
        url,
        type: (url ? (isMaps ? 'google_maps' : 'google_search') : 'curated_sample') as Experience['sources'][number]['type'],
      };
    })
    .filter((s) => s.url !== null);

  const primaryMapsUrl =
    (typeof raw.googleMapsUrl === 'string' && groundedUrls.has(raw.googleMapsUrl) ? raw.googleMapsUrl : null) ||
    locations.find((l) => l.googleMapsUrl)?.googleMapsUrl ||
    sources.find((s) => s.type === 'google_maps')?.url ||
    null;

  const hasGrounded = sources.length > 0 || locations.some((l) => l.verifiedFact) || Boolean(primaryMapsUrl);
  const verificationStatus: Experience['verificationStatus'] = defaults.isCuratedSample
    ? 'curated_sample'
    : hasGrounded
      ? 'verified'
      : 'estimated';

  const companyRaw = Array.isArray(raw.companySuitability) ? raw.companySuitability : ['solo', 'friend'];
  const companySuitability = companyRaw.filter(
    (c): c is 'solo' | 'friend' | 'group' => c === 'solo' || c === 'friend' || c === 'group'
  );

  const rawCarry = Array.isArray(raw.thingsToCarry)
    ? raw.thingsToCarry.slice(0, 8).map((c) => sanitizeString(c, 80)).filter(Boolean)
    : [];
  const thingsToCarry =
    rawCarry.length > 0
      ? rawCarry
      : ['Comfortable walking shoes', 'Phone fully charged', 'Water bottle', 'UPI / small cash'];

  return {
    id: `gen-${Date.now()}-${index}`,
    title: sanitizeString(raw.title, 110, `Local Experience ${index + 1}`),
    subtitle: sanitizeString(raw.subtitle, 160, `${defaults.neighbourhood} curated outing`),
    description: sanitizeString(raw.description, 520, 'A distinctive local experience built around your mood and schedule.'),
    whyForYou: sanitizeString(raw.whyForYou, 320, 'Matched to your current request and neighbourhood context.'),
    family,
    category: sanitizeString(raw.category, 50, 'Culture'),
    mood: sanitizeString(raw.mood, 40, 'Exploratory'),
    neighbourhood: sanitizeString(raw.neighbourhood, 80, defaults.neighbourhood),
    city: sanitizeString(raw.city, 80, defaults.city),
    budgetMin,
    budgetMax,
    budgetLabel: formatBudget(budgetMin, budgetMax, currency),
    currency,
    durationMins,
    durationLabel: formatDuration(durationMins),
    bestTime: sanitizeString(raw.bestTime, 80, 'Late afternoon'),
    companySuitability: companySuitability.length > 0 ? companySuitability : ['solo', 'friend'],
    dietaryTags: Array.isArray(raw.dietaryTags) ? raw.dietaryTags.slice(0, 6).map((d) => sanitizeString(d, 40)).filter(Boolean) : [],
    noveltyScore: typeof raw.noveltyScore === 'number' ? Math.max(1, Math.min(5, Math.round(raw.noveltyScore))) : 4,
    imageKey,
    coverImageLabel: 'Illustrative atmosphere preview',
    isIllustrativeImage: true,
    locations,
    steps,
    thingsToCarry,
    googleMapsUrl: primaryMapsUrl,
    routeSummary: sanitizeString(raw.routeSummary, 240, 'Tap Open in Google Maps for live turn-by-turn directions.'),
    bookingInfo: typeof raw.bookingInfo === 'string' && raw.bookingInfo.trim() ? raw.bookingInfo.trim().slice(0, 220) : null,
    warnings: Array.isArray(raw.warnings) ? raw.warnings.slice(0, 4).map((w) => sanitizeString(w, 160)).filter(Boolean) : [],
    verificationStatus,
    sources,
  };
}
