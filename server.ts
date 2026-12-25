import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  coerceCandidateToExperience,
  formatBudget,
  formatDuration,
  validateExperienceCandidate,
} from './src/shared/validator.ts';
import { SAMPLE_EXPERIENCES, CITIES } from './src/shared/sampleData.ts';
import { rankExperiences } from './src/shared/personalization.ts';
import { XP_AWARDS } from './src/shared/xp.ts';
import {
  buildGeminiCreativeBrief,
  synthesizeVenueCopy,
  type VenueVibeKey,
} from './src/shared/copyRepository.ts';
import {
  composeAdaptiveOutings,
  resolveBudgetProfile,
  resolveDurationProfile,
  type PlaceCandidateLike,
} from './src/shared/itinerary.ts';
import type {
  CompanyType,
  Experience,
  ExperienceEngineRequest,
  ExperienceEngineResponse,
  ExperienceSource,
  ExperienceStep,
  MoodSelection,
} from './src/shared/types.ts';

dotenv.config();

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

// Fast 30-min cache for instant live neighbourhood discovery
const discoveryCache = new Map<string, { expiresAt: number; payload: ExperienceEngineResponse }>();

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const PersonalitySchema = z
  .object({
    archetype: z.string().max(240),
    summary: z.string().max(2500),
    energyStyle: z.string().max(1000),
    socialDynamic: z.string().max(1000),
    foodCompass: z.string().max(1000),
    adventureAppetite: z.string().max(1000),
    spendingRhythm: z.string().max(1000),
    idealOutingBlueprint: z.string().max(1500),
    traits: z.array(z.string().max(160)).max(20),
    conversationStarters: z.array(z.string().max(400)).max(10).optional(),
    signaturePlaces: z.array(z.string().max(300)).max(10).optional(),
    avoidances: z.array(z.string().max(300)).max(10).optional(),
    updatedAt: z.string().max(80).optional(),
  })
  .passthrough();

const EngineRequestSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .max(1500)
      .transform((s) => (s.length > 0 ? s : 'Great nearby hangout')),
    city: z.string().trim().min(1).max(120).default('Bengaluru'),
    neighbourhood: z.string().max(120).optional(),
    mood: z.string().max(320).optional(),
    moodDetails: z
      .object({
        hunger: z.string().max(160).optional(),
        energy: z.string().max(160).optional(),
        occasion: z.string().max(160).optional(),
      })
      .passthrough()
      .optional(),
    budgetBand: z.string().max(120).optional(),
    durationPref: z.string().max(120).optional(),
    company: z.enum(['solo', 'friend', 'group']).optional(),
    preferences: z
      .object({
        interests: z.array(z.string()).max(30).optional(),
        outingStyles: z.array(z.string()).max(15).optional(),
        dietary: z.array(z.string()).max(20).optional(),
        noveltyPref: z.string().max(120).optional(),
        travelRadiusKm: z.number().min(1).max(150).optional(),
        cuisines: z.array(z.string()).max(30).optional(),
      })
      .passthrough()
      .optional(),
    feedbackSummary: z.record(z.string(), z.string().max(120)).optional(),
    userPersonality: PersonalitySchema.optional(),
    friendPersonalities: z
      .array(
        z.object({
          displayName: z.string().max(120),
          username: z.string().max(80),
          personality: PersonalitySchema.optional(),
        })
      )
      .max(12)
      .optional(),
    groupContext: z
      .object({
        name: z.string().max(120),
        members: z.array(z.string()).max(25),
        sharedInterests: z.array(z.string()).max(25),
        budgetLimit: z.string().max(120),
        dietaryNotes: z.string().max(500).optional(),
        personality: PersonalitySchema.optional(),
      })
      .passthrough()
      .optional(),
    coordinates: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .nullable()
      .optional(),
  })
  .passthrough();

async function fetchWeatherSummary(lat: number, lng: number): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,precipitation,weather_code&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data: any = await res.json();
    const temp = data?.current?.temperature_2m;
    const precip = data?.current?.precipitation ?? 0;
    const code = data?.current?.weather_code ?? 0;
    if (typeof temp !== 'number') return null;
    const condition =
      precip > 0.2 || code >= 51
        ? 'light rain possible'
        : code >= 3
          ? 'partly cloudy'
          : 'clear & pleasant';
    return `${Math.round(temp)}°C · ${condition}`;
  } catch {
    return null;
  }
}

function resolveCityCoords(city: string, neighbourhood?: string): { lat: number; lng: number } | null {
  const matchCity = CITIES.find((c) => c.city.toLowerCase() === city.toLowerCase());
  if (!matchCity) return null;
  if (neighbourhood) {
    const hood = matchCity.neighbourhoods.find(
      (n) => n.name.toLowerCase() === neighbourhood.toLowerCase()
    );
    if (hood) return { lat: hood.lat, lng: hood.lng };
  }
  return { lat: matchCity.lat, lng: matchCity.lng };
}

interface RealGooglePlace {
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
}

function currencyForCity(city: string, address?: string | null): string {
  const hay = `${city} ${address || ''}`.toLowerCase();
  if (/india|bengaluru|bangalore|mumbai|delhi|pune|hyderabad|chennai|kolkata|goa|jaipur|kochi|ahmedabad/.test(hay)) return '₹';
  if (/united kingdom|\buk\b|london|manchester|edinburgh|bristol|oxford/.test(hay)) return '£';
  if (/japan|tokyo|kyoto|osaka|shibuya|shinjuku/.test(hay)) return '¥';
  if (/france|germany|spain|italy|netherlands|portugal|austria|belgium|ireland|paris|berlin|madrid|rome|amsterdam|lisbon|barcelona|vienna/.test(hay)) return '€';
  if (/australia|sydney|melbourne|brisbane/.test(hay)) return 'A$';
  if (/canada|toronto|vancouver|montreal/.test(hay)) return 'C$';
  if (/singapore/.test(hay)) return 'S$';
  if (/united states|\busa\b|new york|san francisco|los angeles|austin|chicago|seattle|boston|miami|brooklyn/.test(hay)) return '$';
  return '$';
}

function parsePriceRange(priceLevel: string | null, city: string, address?: string | null): { min: number; max: number; currency: string } {
  const currency = currencyForCity(city, address);
  if (currency === '₹') {
    switch (priceLevel) {
      case 'PRICE_LEVEL_FREE': return { min: 0, max: 0, currency };
      case 'PRICE_LEVEL_INEXPENSIVE': return { min: 200, max: 500, currency };
      case 'PRICE_LEVEL_MODERATE': return { min: 450, max: 1000, currency };
      case 'PRICE_LEVEL_EXPENSIVE': return { min: 900, max: 1800, currency };
      case 'PRICE_LEVEL_VERY_EXPENSIVE': return { min: 1600, max: 3200, currency };
      default: return { min: 300, max: 900, currency };
    }
  }
  if (currency === '¥') {
    switch (priceLevel) {
      case 'PRICE_LEVEL_FREE': return { min: 0, max: 0, currency };
      case 'PRICE_LEVEL_INEXPENSIVE': return { min: 500, max: 1200, currency };
      case 'PRICE_LEVEL_MODERATE': return { min: 1200, max: 3000, currency };
      case 'PRICE_LEVEL_EXPENSIVE': return { min: 3000, max: 7000, currency };
      case 'PRICE_LEVEL_VERY_EXPENSIVE': return { min: 7000, max: 15000, currency };
      default: return { min: 800, max: 2500, currency };
    }
  }
  switch (priceLevel) {
    case 'PRICE_LEVEL_FREE': return { min: 0, max: 0, currency };
    case 'PRICE_LEVEL_INEXPENSIVE': return { min: 8, max: 18, currency };
    case 'PRICE_LEVEL_MODERATE': return { min: 18, max: 40, currency };
    case 'PRICE_LEVEL_EXPENSIVE': return { min: 40, max: 75, currency };
    case 'PRICE_LEVEL_VERY_EXPENSIVE': return { min: 75, max: 140, currency };
    default: return { min: 10, max: 30, currency };
  }
}

let googlePlacesBlockedUntil = 0;

function summarizeUpstreamError(rawText: string): string {
  try {
    const parsed = JSON.parse(rawText);
    const err = parsed?.error;
    if (err && typeof err === 'object') {
      const code = err.status || err.code || '';
      const msg = typeof err.message === 'string' ? err.message.replace(/\s+/g, ' ').trim() : '';
      return [code, msg].filter(Boolean).join(': ').slice(0, 160);
    }
  } catch {
    // plain text body
  }
  return rawText.replace(/\s+/g, ' ').trim().slice(0, 160);
}

async function searchGooglePlaces(
  textQuery: string,
  coords: { lat: number; lng: number } | null,
  maxResultCount = 6
): Promise<RealGooglePlace[]> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey || Date.now() < googlePlacesBlockedUntil) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    const body: Record<string, unknown> = {
      textQuery,
      maxResultCount,
    };
    if (coords) {
      body.locationBias = {
        circle: {
          center: { latitude: coords.lat, longitude: coords.lng },
          radius: 8000.0,
        },
      };
    }
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': [
          'places.id',
          'places.displayName',
          'places.formattedAddress',
          'places.location',
          'places.googleMapsUri',
          'places.rating',
          'places.userRatingCount',
          'places.priceLevel',
          'places.primaryTypeDisplayName',
          'places.editorialSummary',
          'places.regularOpeningHours.weekdayDescriptions',
          'places.types',
        ].join(','),
      },
      body: JSON.stringify(body),
    });
    clearTimeout(timer);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const shouldBlock = res.status === 400 || res.status === 403 || res.status === 429;
      if (Date.now() >= googlePlacesBlockedUntil) {
        const detail = summarizeUpstreamError(errText);
        console.info(
          `Google Places unavailable (HTTP ${res.status}); using OpenStreetMap fallback.${detail ? ` ${detail}` : ''}`
        );
      }
      if (shouldBlock) {
        googlePlacesBlockedUntil = Date.now() + 5 * 60 * 1000;
      }
      return [];
    }
    const data: any = await res.json();
    const rawPlaces: any[] = Array.isArray(data?.places) ? data.places : [];

    const dayIdx = (new Date().getDay() + 6) % 7; // Monday=0 .. Sunday=6
    return rawPlaces
      .filter((p) => p?.displayName?.text && p?.googleMapsUri)
      .map((p) => ({
        id: String(p.id || p.displayName.text),
        name: String(p.displayName.text),
        address: typeof p.formattedAddress === 'string' ? p.formattedAddress : null,
        lat: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
        lng: typeof p.location?.longitude === 'number' ? p.location.longitude : null,
        googleMapsUrl: typeof p.googleMapsUri === 'string' ? p.googleMapsUri : null,
        rating: typeof p.rating === 'number' ? p.rating : null,
        userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
        priceLevel: typeof p.priceLevel === 'string' ? p.priceLevel : null,
        primaryType:
          typeof p.primaryTypeDisplayName?.text === 'string'
            ? p.primaryTypeDisplayName.text
            : null,
        editorialSummary:
          typeof p.editorialSummary?.text === 'string' ? p.editorialSummary.text : null,
        openingHoursToday: Array.isArray(p.regularOpeningHours?.weekdayDescriptions)
          ? p.regularOpeningHours.weekdayDescriptions[dayIdx] || null
          : null,
        types: Array.isArray(p.types) ? p.types : [],
      }));
  } catch (err: any) {
    console.warn('Google Places error:', err?.message || err);
    return [];
  }
}

async function searchRealPlacesViaNominatim(
  term: string,
  city: string,
  neighbourhood: string,
  coords: { lat: number; lng: number } | null,
  maxResultCount = 4
): Promise<RealGooglePlace[]> {
  try {
    const areaQuery = [term, neighbourhood, city !== neighbourhood ? city : '']
      .filter(Boolean)
      .join(' ');
    const params = new URLSearchParams({
      format: 'jsonv2',
      q: areaQuery,
      limit: String(maxResultCount + 2),
      addressdetails: '1',
      extratags: '1',
    });
    if (coords) {
      const delta = 0.06;
      params.set(
        'viewbox',
        `${coords.lng - delta},${coords.lat + delta},${coords.lng + delta},${coords.lat - delta}`
      );
      params.set('bounded', '1');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SOCIALISE-App/1.0',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows: any[] = await res.json();
    if (!Array.isArray(rows)) return [];

    const cityLower = city.toLowerCase();
    const hoodLower = neighbourhood.toLowerCase();
    return rows
      .filter((r) => {
        const nm = String(r?.name || '').trim();
        if (!nm || nm.length < 2) return false;
        const nmLow = nm.toLowerCase();
        return nmLow !== cityLower && nmLow !== hoodLower;
      })
      .slice(0, maxResultCount)
      .map((r) => {
        const name = String(r.name).trim();
        const lat = Number.isFinite(Number(r.lat)) ? Number(r.lat) : null;
        const lng = Number.isFinite(Number(r.lon)) ? Number(r.lon) : null;
        const placeType = String(r.type || r.category || term).replace(/_/g, ' ');
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${name}, ${neighbourhood || city}`
        )}`;
        return {
          id: `osm-${r.osm_type || 'n'}-${r.osm_id || name}`,
          name,
          address: typeof r.display_name === 'string' ? r.display_name : null,
          lat,
          lng,
          googleMapsUrl: mapUrl,
          rating: null,
          userRatingCount: null,
          priceLevel: null,
          primaryType: placeType.charAt(0).toUpperCase() + placeType.slice(1),
          editorialSummary: null,
          openingHoursToday:
            typeof r.extratags?.opening_hours === 'string' ? r.extratags.opening_hours : null,
          types: [String(r.category || ''), String(r.type || ''), term].filter(Boolean),
        };
      });
  } catch (err: any) {
    console.warn('Nominatim place lookup error:', err?.message || err);
    return [];
  }
}

function detectPlaceVibeKey(place: RealGooglePlace): {
  vibeKey: VenueVibeKey;
  category: string;
  family: Experience['family'];
  mood: string;
  imageKey: Experience['imageKey'];
  durationMins: number;
  bestTime: string;
  companySuitability: Experience['companySuitability'];
} {
  const hay = `${place.name} ${place.primaryType || ''} ${(place.types || []).join(' ')} ${place.editorialSummary || ''}`.toLowerCase();

  if (/park|lake|garden|botanical|trail|nature|viewpoint|forest/.test(hay)) {
    return {
      vibeKey: 'park',
      category: 'Nature',
      family: 'Escape',
      mood: 'Peaceful',
      imageKey: 'lake',
      durationMins: 90,
      bestTime: 'Early morning or golden hour',
      companySuitability: ['solo', 'friend', 'group'],
    };
  }
  if (/art|gallery|museum|pottery|craft|studio|ceramic|workshop|theatre|cultural/.test(hay)) {
    return {
      vibeKey: 'creative',
      category: 'Creative',
      family: 'Do-something',
      mood: 'Creative',
      imageKey: 'pottery',
      durationMins: 120,
      bestTime: 'Late morning or afternoon',
      companySuitability: ['solo', 'friend', 'group'],
    };
  }
  if (/bakery|dessert|brownie|cheesecake|cheese cake|ice cream|gelato|pastry|sweet|chocolate|patisserie/.test(hay)) {
    return {
      vibeKey: 'dessert',
      category: 'Food',
      family: 'Social mission',
      mood: 'Playful',
      imageKey: 'dessert',
      durationMins: 75,
      bestTime: 'Afternoon or evening',
      companySuitability: ['solo', 'friend', 'group'],
    };
  }
  if (/book|library|record|vinyl|vintage|market|boutique/.test(hay)) {
    return {
      vibeKey: 'culture',
      category: 'Culture',
      family: 'Micro-adventure',
      mood: 'Exploratory',
      imageKey: 'market',
      durationMins: 90,
      bestTime: 'Afternoon',
      companySuitability: ['solo', 'friend', 'group'],
    };
  }
  if (/bar|pub|brewery|rooftop|lounge|music|jazz|club/.test(hay)) {
    return {
      vibeKey: 'nightlife',
      category: 'Nightlife',
      family: 'Curated moment',
      mood: 'Social',
      imageKey: 'vinyl',
      durationMins: 120,
      bestTime: 'Evening',
      companySuitability: ['friend', 'group'],
    };
  }
  if (/restaurant|diner|bistro|kitchen|biryani|ramen|pizza|burger|curry|thali|dining|eatery|trattoria|noodle|taco|steak|grill|sushi/.test(hay) && !/coffee|roaster|roastery|espresso/.test(hay)) {
    return {
      vibeKey: 'meal',
      category: 'Food',
      family: 'Curated moment',
      mood: 'Relaxed',
      imageKey: 'hero',
      durationMins: 90,
      bestTime: 'Lunch or dinner',
      companySuitability: ['solo', 'friend', 'group'],
    };
  }
  return {
    vibeKey: 'coffee',
    category: 'Food',
    family: 'Curated moment',
    mood: 'Relaxed',
    imageKey: 'hero',
    durationMins: 90,
    bestTime: 'Morning or late afternoon',
    companySuitability: ['solo', 'friend', 'group'],
  };
}

interface CopyVarietyContext {
  variationNonce: number;
  usedTitles: Set<string>;
  usedWhyOpeners: Set<string>;
  usedStepTitles: Set<string>;
  company?: CompanyType;
  moodDetails?: MoodSelection;
}

function classifyPlaceVibe(
  place: RealGooglePlace,
  variety?: CopyVarietyContext
): {
  category: string;
  family: Experience['family'];
  mood: string;
  imageKey: Experience['imageKey'];
  durationMins: number;
  bestTime: string;
  headline: string;
  whyLine: string;
  steps: ExperienceStep[];
  thingsToCarry: string[];
  companySuitability: Experience['companySuitability'];
} {
  const meta = detectPlaceVibeKey(place);
  const seedKey = `${place.id}:${variety?.variationNonce ?? Date.now()}`;
  const copy = synthesizeVenueCopy({
    vibeKey: meta.vibeKey,
    venueName: place.name,
    seedKey,
    company: variety?.company,
    moodDetails: variety?.moodDetails,
    usedTitles: variety?.usedTitles,
    usedWhyOpeners: variety?.usedWhyOpeners,
    usedStepTitles: variety?.usedStepTitles,
  });
  return {
    category: meta.category,
    family: meta.family,
    mood: meta.mood,
    imageKey: meta.imageKey,
    durationMins: meta.durationMins,
    bestTime: meta.bestTime,
    headline: copy.headline,
    whyLine: copy.whyLine,
    steps: copy.steps,
    thingsToCarry: copy.thingsToCarry,
    companySuitability: meta.companySuitability,
  };
}

function cleanVenueName(raw: string): string {
  const first = raw.split(/\s*\|\s*/)[0]?.trim() || raw.trim();
  const cleaned = first.replace(/\s*\([^)]*pvt[^)]*\)\s*/gi, '').replace(/\s+pvt\.?\s*ltd\.?$/i, '').trim();
  return cleaned.length >= 4 ? cleaned : raw.trim();
}

function humanizePlaceType(primaryType: string | null, category: string): string {
  const low = (primaryType || '').toLowerCase();
  if (!low || /educational institution|point of interest|establishment|premise|general/.test(low)) {
    if (category === 'Creative') return 'creative space';
    if (category === 'Nature') return 'green escape';
    if (category === 'Culture') return 'cultural corner';
    if (category === 'Nightlife') return 'evening hangout';
    if (category === 'Food') return 'local spot';
    return 'local spot';
  }
  return low;
}

function buildExperienceFromRealPlace(
  place: RealGooglePlace,
  city: string,
  neighbourhood: string,
  weatherSummary: string | null,
  variety?: CopyVarietyContext
): Experience {
  const cleanPlace: RealGooglePlace = {
    ...place,
    name: cleanVenueName(place.name),
  };
  const vibe = classifyPlaceVibe(cleanPlace, variety);
  const price = parsePriceRange(cleanPlace.priceLevel, city, cleanPlace.address);
  const currency = price.currency;
  const ratingText = cleanPlace.rating
    ? `${cleanPlace.rating.toFixed(1)}★${cleanPlace.userRatingCount ? ` · ${cleanPlace.userRatingCount.toLocaleString()} reviews` : ''}`
    : '';

  const friendlyType = humanizePlaceType(cleanPlace.primaryType, vibe.category);
  const descriptionParts = [
    cleanPlace.editorialSummary ||
      `${cleanPlace.name} is a popular ${friendlyType} in ${neighbourhood}, ${city}.`,
  ];

  const warnings: string[] = [];
  if (weatherSummary && weatherSummary.includes('rain')) {
    warnings.push('Light rain is possible today — pack an umbrella or pick indoor seating.');
  }
  if (cleanPlace.openingHoursToday) {
    warnings.push(`Today's hours: ${cleanPlace.openingHoursToday} (worth a quick glance before heading out).`);
  }

  return {
    id: `gplace-${cleanPlace.id}`,
    title: vibe.headline,
    subtitle: ratingText ? `${friendlyType} · ${ratingText}` : friendlyType,
    description: descriptionParts.join(' '),
    whyForYou: vibe.whyLine,
    family: vibe.family,
    category: vibe.category,
    mood: vibe.mood,
    neighbourhood,
    city,
    budgetMin: price.min,
    budgetMax: price.max,
    budgetLabel: formatBudget(price.min, price.max, currency),
    currency,
    durationMins: vibe.durationMins,
    durationLabel: formatDuration(vibe.durationMins),
    bestTime: vibe.bestTime,
    companySuitability: vibe.companySuitability,
    dietaryTags: [],
    noveltyScore: 4,
    imageKey: vibe.imageKey,
    coverImageLabel: place.primaryType || vibe.category,
    isIllustrativeImage: true,
    googleMapsUrl: place.googleMapsUrl,
    thingsToCarry: vibe.thingsToCarry,
    locations: [
      {
        name: cleanPlace.name,
        placeId: cleanPlace.id,
        address: cleanPlace.address,
        neighbourhood,
        city,
        lat: cleanPlace.lat,
        lng: cleanPlace.lng,
        googleMapsUrl: cleanPlace.googleMapsUrl,
        sourceUrl: cleanPlace.googleMapsUrl,
        reviewSnippet: cleanPlace.editorialSummary,
        openingHours: cleanPlace.openingHoursToday,
        bookingRequired: false,
        verifiedFact: true,
      },
    ],
    steps: vibe.steps,
    routeSummary: `Head straight to ${cleanPlace.name} in ${neighbourhood}${cleanPlace.address ? ` (${cleanPlace.address.split(',')[0]})` : ''}.`,
    bookingInfo: null,
    warnings,
    verificationStatus: 'verified',
    sources: cleanPlace.googleMapsUrl
      ? [
          {
            label: cleanPlace.name,
            url: cleanPlace.googleMapsUrl,
            type: 'google_maps',
          },
        ]
      : [],
    collection: `Real spots in ${neighbourhood}`,
    isTrending: (place.rating || 0) >= 4.4,
    isNew: true,
  };
}

/**
 * Optionally enriches real Google Places with poetic custom Gemini copy & activity ideas.
 * If Gemini is rate-limited (429) or slow, silently falls back to our instant deterministic builder.
 */
async function tryEnrichWithGemini(
  places: RealGooglePlace[],
  engineReq: ExperienceEngineRequest,
  weatherSummary: string | null,
  countTarget: number
): Promise<Experience[] | null> {
  if (!ai || places.length === 0) return null;
  try {
    const allowedUrls = new Set(
      places.map((p) => p.googleMapsUrl).filter((u): u is string => Boolean(u))
    );
    const personalityBlocks: string[] = [];
    if (engineReq.userPersonality) {
      const up = engineReq.userPersonality;
      personalityBlocks.push(
        `YOU: "${up.archetype}" — ${up.summary} | Energy: ${up.energyStyle} | Food: ${up.foodCompass} | Social: ${up.socialDynamic} | Avoid: ${(up.avoidances || []).join(', ')}`
      );
    }
    if (engineReq.friendPersonalities && engineReq.friendPersonalities.length > 0) {
      for (const f of engineReq.friendPersonalities) {
        if (f.personality) {
          const fp = f.personality;
          personalityBlocks.push(
            `FRIEND ${f.displayName} (@${f.username}): "${fp.archetype}" — ${fp.summary} | Energy: ${fp.energyStyle} | Food: ${fp.foodCompass} | Avoid: ${(fp.avoidances || []).join(', ')}`
          );
        } else {
          personalityBlocks.push(`FRIEND ${f.displayName} (@${f.username})`);
        }
      }
    }
    if (engineReq.groupContext) {
      const g = engineReq.groupContext;
      const gp = g.personality;
      personalityBlocks.push(
        `GROUP "${g.name}" (${g.members.join(', ')} | Budget: ${g.budgetLimit}${g.dietaryNotes ? ` | Dietary: ${g.dietaryNotes}` : ''})${gp ? `: "${gp.archetype}" — ${gp.summary} | Blueprint: ${gp.idealOutingBlueprint} | Avoid: ${(gp.avoidances || []).join(', ')}` : ` | Shared interests: ${g.sharedInterests.join(', ')}`}`
      );
    }

    const moodLines: string[] = [];
    if (engineReq.moodDetails?.hunger) moodLines.push(`Hunger: ${engineReq.moodDetails.hunger}`);
    if (engineReq.moodDetails?.energy) moodLines.push(`Energy: ${engineReq.moodDetails.energy}`);
    if (engineReq.moodDetails?.occasion) moodLines.push(`Occasion: ${engineReq.moodDetails.occasion}`);
    const moodText = moodLines.length > 0 ? moodLines.join(' | ') : engineReq.mood || 'Relaxed & curious';

    const durationProfile = resolveDurationProfile(engineReq.durationPref);
    const currency = currencyForCity(engineReq.city, engineReq.neighbourhood);
    const budgetProfile = resolveBudgetProfile(
      engineReq.budgetBand || engineReq.groupContext?.budgetLimit,
      currency,
      durationProfile.key
    );

    const creativeBrief = buildGeminiCreativeBrief(
      `${engineReq.prompt}:${engineReq.city}:${durationProfile.key}:${budgetProfile.tier}:${Date.now()}:${Math.random()}`
    );

    const slotGuide = durationProfile.stepSlots
      .map((s) => `${s.label} (~${s.mins} mins)`)
      .join(' -> ');

    const compositionPrompt = `You are SOCIALISE, a warm, friendly local guide. Turn these VERIFIED REAL local places into ${countTarget} amazing, practical outings tailored deeply to EVERYONE's personality, exact time window, and budget.

${creativeBrief}

REQUEST: ${engineReq.prompt}
AREA: ${engineReq.neighbourhood ? `${engineReq.neighbourhood}, ` : ''}${engineReq.city}
COMPANY: ${engineReq.company || 'solo'}
SPECIFIC MOOD: ${moodText}
TIME WINDOW: ${durationProfile.label} (~${durationProfile.targetMins} mins total). ${durationProfile.arcDescription}
BUDGET TARGET: ${budgetProfile.guidance} Set budgetMin and budgetMax in "${budgetProfile.currency}" strictly within ${budgetProfile.min}–${budgetProfile.max}.
WEATHER: ${weatherSummary || 'Pleasant'}
${personalityBlocks.length > 0 ? `\nPERSONALITY PROFILES TO HONOR:\n${personalityBlocks.join('\n')}\n` : ''}
REAL VERIFIED PLACES (use EXACT names and EXACT googleMapsUrl):
${places.slice(0, 12).map((p, i) => `${i + 1}. ${p.name} | Type: ${p.primaryType || 'Venue'} | Rating: ${p.rating ?? 'N/A'} | Address: ${p.address || ''} | URL: ${p.googleMapsUrl || ''} | Summary: ${p.editorialSummary || ''}`).join('\n')}

RULES:
- Use ${durationProfile.targetStops} distinct exact venues from the list above per outing (${durationProfile.targetStops > 1 ? 'list ALL stops in the locations array with their exact googleMapsUrl' : 'single main venue with exact googleMapsUrl'}).
- Build EXACTLY ${durationProfile.targetSteps} chronological steps following this time arc: ${slotGuide}.
- Ensure total durationMins equals the sum of step durationMins (~${durationProfile.targetMins} mins, between ${durationProfile.minMins} and ${durationProfile.maxMins} mins).
- Keep total cost within ${budgetProfile.min}–${budgetProfile.max} ${budgetProfile.currency}${budgetProfile.tier === 'free_low' ? ' by weaving in free walks/parks/galleries and one low-cost coffee or snack' : ''}.
- "whyForYou": weave together why the pacing, budget, and stops suit everyone's personality & mood (1–2 warm, specific sentences — never robotic words like "verified").
- Never put repetitive words like "Full-day", "Half-day", or "Weekend" in the card "title" or "subtitle" — write vivid, place-led titles instead.
- Give each step a friendly "photoPrompt" inviting a snapshot for Memory Lane.
- "thingsToCarry": 4–6 practical items tailored to the time length and weather.
- imageKey must be one of: hero, pottery, dessert, lake, market, vinyl.
- family must be one of: Micro-adventure, Do-something, Social mission, Escape, Curated moment.`;

    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('Gemini enrich timeout')), 12000);
    });
    const res = await Promise.race([
      ai.interactions.create({
        model: 'gemini-helium',
        input: compositionPrompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              experiences: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    subtitle: { type: 'string' },
                    description: { type: 'string' },
                    whyForYou: { type: 'string' },
                    family: { type: 'string' },
                    category: { type: 'string' },
                    mood: { type: 'string' },
                    neighbourhood: { type: 'string' },
                    city: { type: 'string' },
                    budgetMin: { type: 'number' },
                    budgetMax: { type: 'number' },
                    currency: { type: 'string' },
                    durationMins: { type: 'number' },
                    bestTime: { type: 'string' },
                    imageKey: { type: 'string' },
                    googleMapsUrl: { type: 'string' },
                    thingsToCarry: { type: 'array', items: { type: 'string' } },
                    routeSummary: { type: 'string' },
                    locations: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          googleMapsUrl: { type: 'string' },
                          address: { type: 'string' },
                        },
                        required: ['name'],
                      },
                    },
                    steps: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          title: { type: 'string' },
                          description: { type: 'string' },
                          durationMins: { type: 'number' },
                          photoPrompt: { type: 'string' },
                        },
                        required: ['title', 'description', 'durationMins'],
                      },
                    },
                  },
                  required: ['title', 'description', 'family', 'category', 'steps', 'locations', 'thingsToCarry'],
                },
              },
            },
            required: ['experiences'],
          },
        },
      }),
      timeoutPromise,
    ]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const parsed = JSON.parse(res.output_text?.trim() || '{}');
    const rawList: any[] = Array.isArray(parsed?.experiences) ? parsed.experiences : [];
    const results: Experience[] = [];

    for (let i = 0; i < rawList.length && i < countTarget; i++) {
      const raw = rawList[i];
      const coerced = coerceCandidateToExperience(
        raw,
        i,
        { city: engineReq.city, neighbourhood: engineReq.neighbourhood || engineReq.city },
        allowedUrls
      );

      // Re-attach exact coordinates, ratings, and hours across ALL matched stops
      const hydratedLocations: Experience['locations'] = [];
      const hydratedSources: ExperienceSource[] = [];
      const seenPlaceIds = new Set<string>();

      for (const loc of coerced.locations) {
        const matched = places.find(
          (p) =>
            (loc.googleMapsUrl && p.googleMapsUrl === loc.googleMapsUrl) ||
            p.name.toLowerCase() === (loc.name || '').toLowerCase()
        );
        if (matched && !seenPlaceIds.has(matched.id)) {
          seenPlaceIds.add(matched.id);
          hydratedLocations.push({
            name: cleanVenueName(matched.name),
            placeId: matched.id,
            address: matched.address,
            neighbourhood: engineReq.neighbourhood || engineReq.city,
            city: engineReq.city,
            lat: matched.lat,
            lng: matched.lng,
            googleMapsUrl: matched.googleMapsUrl,
            sourceUrl: matched.googleMapsUrl,
            reviewSnippet: matched.editorialSummary,
            openingHours: matched.openingHoursToday,
            bookingRequired: false,
            verifiedFact: true,
          });
          if (matched.googleMapsUrl) {
            hydratedSources.push({
              label: cleanVenueName(matched.name),
              url: matched.googleMapsUrl,
              type: 'google_maps',
            });
          }
        } else {
          hydratedLocations.push(loc);
        }
      }

      if (hydratedLocations.length > 0) {
        coerced.locations = hydratedLocations;
        const firstVerified = hydratedLocations.find((l) => l.verifiedFact);
        if (firstVerified?.googleMapsUrl) {
          coerced.googleMapsUrl = firstVerified.googleMapsUrl;
          coerced.verificationStatus = 'verified';
        }
        if (hydratedSources.length > 0) {
          coerced.sources = hydratedSources;
        }
      }

      // Enforce duration & budget coherence so a Full-day / Under ₹300 plan never drifts off target
      const stepTotal = coerced.steps.reduce((acc, s) => acc + (s.durationMins || 0), 0);
      if (coerced.durationMins < durationProfile.minMins || coerced.durationMins > durationProfile.maxMins) {
        if (stepTotal >= durationProfile.minMins && stepTotal <= durationProfile.maxMins) {
          coerced.durationMins = stepTotal;
        } else {
          const factor = stepTotal > 0 ? durationProfile.targetMins / stepTotal : 1;
          coerced.steps = coerced.steps.map((s) => ({
            ...s,
            durationMins: Math.max(10, Math.round((s.durationMins || 30) * factor)),
          }));
          coerced.durationMins = coerced.steps.reduce((acc, s) => acc + s.durationMins, 0);
        }
        coerced.durationLabel = formatDuration(coerced.durationMins);
        coerced.bestTime = durationProfile.bestTime;
      }

      if (budgetProfile.tier !== 'flexible') {
        const clampedMin = Math.max(budgetProfile.min, Math.min(coerced.budgetMin, budgetProfile.max));
        const clampedMax = Math.max(clampedMin, Math.min(coerced.budgetMax, budgetProfile.max));
        coerced.budgetMin = clampedMin;
        coerced.budgetMax = clampedMax;
        coerced.currency = budgetProfile.currency;
        coerced.budgetLabel = formatBudget(clampedMin, clampedMax, budgetProfile.currency);
      }

      // Remove repetitive "Full-day" / "Half-day" prefix/tags from card title & subtitle
      coerced.title = coerced.title
        .replace(/^\s*(full[- ]day|half[- ]day)\s*[:\-–—]?\s*/i, '')
        .replace(/\b(full[- ]day|half[- ]day)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (coerced.title.length < 4 && coerced.locations[0]?.name) {
        coerced.title = coerced.locations[0].name;
      }
      coerced.subtitle = coerced.subtitle
        .replace(/\s*[·•|-]\s*(full[- ]day|half[- ]day)\b/gi, '')
        .replace(/\b(full[- ]day|half[- ]day)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim();

      results.push(coerced);
    }

    return results.length > 0 ? results : null;
  } catch {
    return null;
  }
}

async function discoverRealPlacesForArea(
  city: string,
  neighbourhood: string,
  coords: { lat: number; lng: number } | null,
  weatherSummary: string | null,
  customPrompt?: string,
  fullReq?: ExperienceEngineRequest
): Promise<ExperienceEngineResponse> {
  const area =
    neighbourhood && city && neighbourhood.toLowerCase() !== city.toLowerCase()
      ? `${neighbourhood}, ${city}`
      : city || neighbourhood;

  const durationProfile = resolveDurationProfile(fullReq?.durationPref);
  const currency = currencyForCity(city, neighbourhood);
  const budgetProfile = resolveBudgetProfile(
    fullReq?.budgetBand || fullReq?.groupContext?.budgetLimit,
    currency,
    durationProfile.key
  );

  const hunger = fullReq?.moodDetails?.hunger || '';
  const energy = fullReq?.moodDetails?.energy || '';
  const extraSearchHints: string[] = [];
  if (/starving|meal/i.test(hunger)) extraSearchHints.push(`best restaurants dinner lunch in ${area}`);
  else if (/sweet/i.test(hunger)) extraSearchHints.push(`best bakery dessert cafe in ${area}`);
  else if (/coffee/i.test(hunger)) extraSearchHints.push(`specialty coffee cafe in ${area}`);
  else if (/not hungry|skip/i.test(hunger)) extraSearchHints.push(`art gallery workshop park activity in ${area}`);

  if (/walk/i.test(energy)) extraSearchHints.push(`scenic park lake promenade in ${area}`);
  else if (/make/i.test(energy)) extraSearchHints.push(`pottery craft workshop studio in ${area}`);
  else if (/buzzing|loud/i.test(energy)) extraSearchHints.push(`live music hangout lounge in ${area}`);

  if (durationProfile.targetStops >= 3) {
    extraSearchHints.push(
      `parks gardens lakes viewpoints near ${area}`,
      `art gallery museum bookstore in ${area}`,
      `best bakery dessert spot in ${area}`
    );
  }

  // Fetch diverse real Places in parallel for rich multi-stop variety & speed
  const queries = customPrompt
    ? Array.from(
        new Set([
          `${customPrompt} in ${area}`,
          ...extraSearchHints.slice(0, durationProfile.targetStops >= 3 ? 4 : 2),
          `unique cafes and experiences in ${area}`,
        ])
      )
    : [
        `specialty coffee cafes in ${area}`,
        `parks gardens lakes viewpoints near ${area}`,
        `art gallery pottery workshop bookstore in ${area}`,
        `best bakery dessert spot in ${area}`,
      ];

  const batches = await Promise.all(
    queries.map((q) => searchGooglePlaces(q, coords, customPrompt ? 5 : 3))
  );

  // Deduplicate by place ID
  const seenIds = new Set<string>();
  const uniquePlaces: RealGooglePlace[] = [];
  const maxLen = Math.max(...batches.map((b) => b.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const batch of batches) {
      const p = batch[i];
      if (p && !seenIds.has(p.id)) {
        seenIds.add(p.id);
        uniquePlaces.push(p);
      }
    }
  }

  // Fallback to live OpenStreetMap Nominatim venues when Google Places is unavailable
  if (uniquePlaces.length === 0) {
    const osmTerms: string[] = [];
    if (/starving|meal/i.test(hunger) || /meal|dinner|lunch|food/i.test(customPrompt || '')) {
      osmTerms.push('restaurant');
    }
    if (/sweet|dessert|bakery|cake|gelato/i.test(`${hunger} ${customPrompt || ''}`)) {
      osmTerms.push('bakery');
    }
    if (/coffee|cafe|brew|tea/i.test(`${hunger} ${customPrompt || ''}`)) {
      osmTerms.push('cafe');
    }
    if (/walk|park|lake|garden/i.test(`${energy} ${customPrompt || ''}`)) {
      osmTerms.push('park');
    }
    if (/make|art|pottery|museum|gallery/i.test(`${energy} ${customPrompt || ''}`)) {
      osmTerms.push('museum');
    }
    if (/buzzing|music|bar|night|lounge/i.test(`${energy} ${customPrompt || ''}`)) {
      osmTerms.push('bar');
    }

    const desiredTerms = durationProfile.targetStops >= 3 ? 5 : 3;
    const defaultPool =
      budgetProfile.tier === 'free_low'
        ? ['park', 'museum', 'cafe', 'bakery', 'restaurant']
        : ['cafe', 'park', 'bakery', 'restaurant', 'museum'];
    for (const fallbackTerm of defaultPool) {
      if (!osmTerms.includes(fallbackTerm) && osmTerms.length < desiredTerms) {
        osmTerms.push(fallbackTerm);
      }
    }

    const osmBatches = await Promise.all(
      osmTerms
        .slice(0, desiredTerms)
        .map((term) => searchRealPlacesViaNominatim(term, city, neighbourhood, coords, 4))
    );
    const seenOsmNames = new Set<string>();
    const osmMaxLen = Math.max(...osmBatches.map((b) => b.length), 0);
    for (let i = 0; i < osmMaxLen; i++) {
      for (const batch of osmBatches) {
        const p = batch[i];
        const key = p ? p.name.toLowerCase() : '';
        if (p && !seenIds.has(p.id) && !seenOsmNames.has(key)) {
          seenIds.add(p.id);
          seenOsmNames.add(key);
          uniquePlaces.push(p);
        }
      }
    }
  }

  if (uniquePlaces.length === 0) {
    return buildCuratedFallback(
      {
        prompt: customPrompt || `Things to do in ${area}`,
        city,
        neighbourhood,
        ...fullReq,
      },
      weatherSummary,
      'Could not reach live Google Maps places right now — showing starter ideas.'
    );
  }

  const chosenLimit = customPrompt ? (durationProfile.targetStops >= 3 ? 12 : 8) : 6;
  const chosen = uniquePlaces.slice(0, chosenLimit);
  const groundedUrls = new Set(
    chosen.map((p) => p.googleMapsUrl).filter((u): u is string => Boolean(u))
  );

  const effectiveCoords =
    coords ||
    (chosen.find((p) => p.lat !== null && p.lng !== null)
      ? {
          lat: chosen.find((p) => p.lat !== null && p.lng !== null)!.lat!,
          lng: chosen.find((p) => p.lat !== null && p.lng !== null)!.lng!,
        }
      : null);

  const engineReq: ExperienceEngineRequest = {
    ...(fullReq || {}),
    prompt: customPrompt || `Best outings in ${area}`,
    city,
    neighbourhood,
    coordinates: effectiveCoords,
  };

  // Batch-level anti-repeat sets so zero two cards share the same phrasing
  const varietyCtx: CopyVarietyContext = {
    variationNonce: Math.floor(Date.now() / 1000) + Math.floor(Math.random() * 100000),
    usedTitles: new Set<string>(),
    usedWhyOpeners: new Set<string>(),
    usedStepTitles: new Set<string>(),
    company: fullReq?.company,
    moodDetails: fullReq?.moodDetails,
  };

  let experiences: Experience[];
  if (customPrompt) {
    const enriched = await tryEnrichWithGemini(chosen, engineReq, weatherSummary, 4);
    if (enriched) {
      experiences = enriched;
    } else {
      const placeCandidates: PlaceCandidateLike[] = chosen.map((p) => {
        const cleanName = cleanVenueName(p.name);
        const meta = detectPlaceVibeKey({ ...p, name: cleanName });
        return {
          ...p,
          name: cleanName,
          vibeKey: meta.vibeKey,
          category: meta.category,
          family: meta.family,
          mood: meta.mood,
          imageKey: meta.imageKey,
        };
      });
      experiences = composeAdaptiveOutings({
        places: placeCandidates,
        city,
        neighbourhood,
        currency,
        durationPref: fullReq?.durationPref,
        budgetBand: fullReq?.budgetBand || fullReq?.groupContext?.budgetLimit,
        company: fullReq?.company,
        moodDetails: fullReq?.moodDetails,
        weatherSummary,
        count: 4,
        seedNonce: varietyCtx.variationNonce,
      });
    }
  } else {
    experiences = chosen.map((p) =>
      buildExperienceFromRealPlace(p, city, neighbourhood, weatherSummary, varietyCtx)
    );
  }

  const citations: ExperienceSource[] = chosen
    .filter((p) => Boolean(p.googleMapsUrl))
    .map((p) => ({
      label: p.name,
      url: p.googleMapsUrl,
      type: 'google_maps',
    }));

  const partyNote = fullReq?.groupContext
    ? `Tailored for ${fullReq.groupContext.name}`
    : fullReq?.friendPersonalities && fullReq.friendPersonalities.length > 0
      ? `Tailored for you + ${fullReq.friendPersonalities.map((f) => f.displayName.split(' ')[0]).join(', ')}`
      : '';

  return {
    requestSummary: customPrompt
      ? `Ideas for "${customPrompt}"`
      : `Outings around ${neighbourhood}`,
    locationContext: {
      city,
      neighbourhood,
      weatherSummary,
      providerMode: 'live_grounded',
      note: partyNote,
    },
    recommendations: experiences.map((exp) => ({
      ...exp,
      validation: validateExperienceCandidate(exp, groundedUrls, engineReq),
    })),
    groundedCitations: citations,
    generatedAt: new Date().toISOString(),
  };
}

function adaptSampleExperience(
  exp: Experience,
  req: ExperienceEngineRequest
): Experience {
  const durationProfile = resolveDurationProfile(req.durationPref);
  const currency = currencyForCity(req.city, req.neighbourhood) || exp.currency || '₹';
  const budgetProfile = resolveBudgetProfile(
    req.budgetBand || req.groupContext?.budgetLimit,
    currency,
    durationProfile.key
  );

  let nextSteps = exp.steps;
  if (req.durationPref) {
    nextSteps = durationProfile.stepSlots.map((slot, idx) => {
      const base = exp.steps[idx % exp.steps.length];
      return {
        order: idx + 1,
        title: `${slot.label} · ${base?.title || exp.title}`,
        description: base?.description || exp.description,
        durationMins: slot.mins,
        travelNote: base?.travelNote,
        photoPrompt: base?.photoPrompt,
      };
    });
  }

  const nextDurationMins = nextSteps.reduce((acc, s) => acc + s.durationMins, 0);
  const useBudgetOverride = budgetProfile.tier !== 'flexible';
  const nextBudgetMin = useBudgetOverride ? budgetProfile.min : exp.budgetMin;
  const nextBudgetMax = useBudgetOverride ? budgetProfile.max : exp.budgetMax;

  return {
    ...exp,
    durationMins: nextDurationMins,
    durationLabel: formatDuration(nextDurationMins),
    bestTime: req.durationPref ? durationProfile.bestTime : exp.bestTime,
    budgetMin: nextBudgetMin,
    budgetMax: nextBudgetMax,
    currency,
    budgetLabel: formatBudget(nextBudgetMin, nextBudgetMax, currency),
    steps: nextSteps,
  };
}

function buildCuratedFallback(
  req: ExperienceEngineRequest,
  weatherSummary: string | null,
  note: string
): ExperienceEngineResponse {
  const ranked = rankExperiences(SAMPLE_EXPERIENCES, {
    city: req.city,
    neighbourhood: req.neighbourhood,
    queryText: `${req.prompt} ${req.mood || ''}`,
    budgetBand: req.budgetBand || req.groupContext?.budgetLimit,
    durationPref: req.durationPref,
    company: req.company,
    preferences: req.preferences,
    feedback: req.feedbackSummary as any,
  });

  const emptyUrls = new Set<string>();
  const recommendations = ranked.slice(0, 4).map((rawExp) => {
    const exp = adaptSampleExperience(rawExp, req);
    return {
      ...exp,
      validation: validateExperienceCandidate(exp, emptyUrls, req),
    };
  });

  return {
    requestSummary: req.prompt,
    locationContext: {
      city: req.city,
      neighbourhood: req.neighbourhood || 'Across neighbourhoods',
      weatherSummary,
      providerMode: 'curated_fallback',
      note,
    },
    recommendations,
    groundedCitations: [],
    generatedAt: new Date().toISOString(),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    providers: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      googleMapsApiKeyConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
      weatherProvider: 'Open-Meteo (live)',
      database: 'Firebase Firestore',
    },
  });
});

app.post('/api/engine/weather', async (req, res) => {
  const city = typeof req.body?.city === 'string' ? req.body.city : 'Bengaluru';
  const neighbourhood =
    typeof req.body?.neighbourhood === 'string' ? req.body.neighbourhood : undefined;
  const coords =
    typeof req.body?.lat === 'number' && typeof req.body?.lng === 'number'
      ? { lat: req.body.lat, lng: req.body.lng }
      : resolveCityCoords(city, neighbourhood);
  const summary = coords ? await fetchWeatherSummary(coords.lat, coords.lng) : null;
  res.json({ summary, coordinates: coords, source: summary ? 'Open-Meteo' : null });
});

app.post('/api/engine/discover', async (req, res) => {
  const city =
    typeof req.body?.city === 'string' && req.body.city.trim() ? req.body.city.trim() : 'Bengaluru';
  const neighbourhood =
    typeof req.body?.neighbourhood === 'string' && req.body.neighbourhood.trim()
      ? req.body.neighbourhood.trim()
      : city;
  const lat = typeof req.body?.lat === 'number' ? req.body.lat : undefined;
  const lng = typeof req.body?.lng === 'number' ? req.body.lng : undefined;
  const forceRefresh = Boolean(req.body?.forceRefresh);

  const cacheKey = `${city.toLowerCase()}:${neighbourhood.toLowerCase()}:${lat !== undefined ? lat.toFixed(2) : 'x'}:${lng !== undefined ? lng.toFixed(2) : 'x'}`;
  const cached = discoveryCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  const coords =
    lat !== undefined && lng !== undefined ? { lat, lng } : resolveCityCoords(city, neighbourhood);
  try {
    const [weatherSummary, payload] = await Promise.all([
      coords ? fetchWeatherSummary(coords.lat, coords.lng) : Promise.resolve(null),
      discoverRealPlacesForArea(city, neighbourhood, coords, null),
    ]);
    payload.locationContext.weatherSummary = weatherSummary;
    if (payload.locationContext.providerMode === 'live_grounded') {
      discoveryCache.set(cacheKey, {
        expiresAt: Date.now() + 30 * 60 * 1000,
        payload,
      });
    }
    res.json(payload);
  } catch (err: any) {
    console.error('Live discover error:', err?.message || err);
    res.status(502).json({
      error: 'Could not load nearby spots right now. Try refreshing in a moment.',
    });
  }
});

async function searchLocationSuggestionsViaNominatim(q: string) {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      q,
      limit: '6',
      addressdetails: '1',
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'SOCIALISE-App/1.0',
        Accept: 'application/json',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows: any[] = await res.json();
    if (!Array.isArray(rows)) return [];

    return rows
      .filter((r) => typeof r?.display_name === 'string' && r.display_name.trim().length > 0)
      .map((r) => {
        const addr = r.address || {};
        const name = String(r.name || r.display_name.split(',')[0] || q).trim();
        const neighbourhood = String(
          addr.suburb ||
            addr.neighbourhood ||
            addr.quarter ||
            addr.city_district ||
            addr.town ||
            addr.village ||
            name
        ).trim();
        const city = String(
          addr.city || addr.town || addr.county || addr.state || neighbourhood || name
        ).trim();
        const subtitleParts = [
          addr.state && addr.state !== city ? String(addr.state) : null,
          addr.country ? String(addr.country) : null,
        ].filter(Boolean);
        return {
          id: `osm-${r.osm_type || 'n'}-${r.osm_id || name}`,
          name,
          subtitle: subtitleParts.join(', ') || String(r.display_name),
          city,
          neighbourhood,
          lat: Number.isFinite(Number(r.lat)) ? Number(r.lat) : null,
          lng: Number.isFinite(Number(r.lon)) ? Number(r.lon) : null,
        };
      });
  } catch {
    return [];
  }
}

app.get('/api/places/autocomplete', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
  if (q.length < 2) {
    res.json({ suggestions: [] });
    return;
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (apiKey && Date.now() >= googlePlacesBlockedUntil) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents',
        },
        body: JSON.stringify({
          textQuery: q,
          maxResultCount: 6,
        }),
      });
      clearTimeout(timer);
      if (response.ok) {
        const data: any = await response.json();
        const places: any[] = Array.isArray(data?.places) ? data.places : [];
        const suggestions = places
          .filter((p) => p?.displayName?.text)
          .map((p) => {
            const comps: any[] = Array.isArray(p.addressComponents) ? p.addressComponents : [];
            const locality = comps.find((c) => c.types?.includes('locality'))?.longText;
            const sublocality = comps.find(
              (c) => c.types?.includes('sublocality_level_1') || c.types?.includes('neighborhood')
            )?.longText;
            const adminArea = comps.find((c) =>
              c.types?.includes('administrative_area_level_1')
            )?.longText;
            const country = comps.find((c) => c.types?.includes('country'))?.longText;
            const name = String(p.displayName.text);
            const city = String(locality || adminArea || name);
            const neighbourhood = String(sublocality || name);
            const subtitle =
              [adminArea !== city ? adminArea : null, country].filter(Boolean).join(', ') ||
              String(p.formattedAddress || '');
            return {
              id: String(p.id || name),
              name,
              subtitle,
              city,
              neighbourhood,
              lat: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
              lng: typeof p.location?.longitude === 'number' ? p.location.longitude : null,
            };
          });
        if (suggestions.length > 0) {
          res.json({ suggestions });
          return;
        }
      } else {
        const errText = await response.text().catch(() => '');
        const shouldBlock =
          response.status === 400 || response.status === 403 || response.status === 429;
        if (Date.now() >= googlePlacesBlockedUntil) {
          const detail = summarizeUpstreamError(errText);
          console.info(
            `Google Places autocomplete unavailable (HTTP ${response.status}); using OpenStreetMap fallback.${detail ? ` ${detail}` : ''}`
          );
        }
        if (shouldBlock) {
          googlePlacesBlockedUntil = Date.now() + 5 * 60 * 1000;
        }
      }
    } catch {
      // fall through to Nominatim fallback
    }
  }

  const fallbackSuggestions = await searchLocationSuggestionsViaNominatim(q);
  res.json({ suggestions: fallbackSuggestions });
});

app.post('/api/places/reverse', async (req, res) => {
  const lat = typeof req.body?.lat === 'number' ? req.body.lat : null;
  const lng = typeof req.body?.lng === 'number' ? req.body.lng : null;
  if (lat === null || lng === null) {
    res.status(400).json({ error: 'lat and lng required' });
    return;
  }

  // Try OpenStreetMap Nominatim (free, zero extra key enablement needed, works worldwide!)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=14&addressdetails=1`;
    const r = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'SOCIALISE-App/1.0' },
    });
    clearTimeout(timer);
    if (r.ok) {
      const data: any = await r.json();
      const addr = data?.address || {};
      const neighbourhood =
        addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || addr.town || addr.village || '';
      const city = addr.city || addr.town || addr.county || addr.state || neighbourhood || 'Nearby';
      const label =
        neighbourhood && city && neighbourhood.toLowerCase() !== city.toLowerCase()
          ? `${neighbourhood}, ${city}`
          : city;
      res.json({ label, city, neighbourhood: neighbourhood || city, lat, lng });
      return;
    }
  } catch {
    // fallback below
  }

  res.json({
    label: 'Current location',
    city: 'Nearby',
    neighbourhood: 'Current area',
    lat,
    lng,
  });
});

app.get('/api/places/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
  if (!process.env.GOOGLE_MAPS_API_KEY) {
    res.json({ configured: false, places: [], message: 'Google Maps API key not configured.' });
    return;
  }
  if (!q) {
    res.status(400).json({ error: 'Query parameter q is required.' });
    return;
  }
  const places = await searchGooglePlaces(q, null, 6);
  res.json({ configured: true, places });
});

app.post('/api/xp/calculate', (req, res) => {
  const proofStatus = req.body?.proofStatus;
  if (
    proofStatus !== 'self_reported' &&
    proofStatus !== 'evidence_submitted' &&
    proofStatus !== 'partner_verified'
  ) {
    res.status(400).json({ error: 'Invalid proof status.' });
    return;
  }
  res.json({
    proofStatus,
    xpDelta: XP_AWARDS[proofStatus as keyof typeof XP_AWARDS],
    calculatedAt: new Date().toISOString(),
  });
});

const PERSONALITY_RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    archetype: { type: 'string' as const, description: 'Memorable 2-4 word outing archetype, e.g. The Slow-Burn Curator' },
    summary: { type: 'string' as const, description: 'Vivid 2-3 sentence portrait explaining how they like to spend real-world time' },
    energyStyle: { type: 'string' as const, description: 'Specific pace, best time of day, and physical energy rhythm' },
    socialDynamic: { type: 'string' as const, description: 'How they connect best with people and group size preference' },
    foodCompass: { type: 'string' as const, description: 'Detailed culinary curiosity, comfort cravings, and dietary profile' },
    adventureAppetite: { type: 'string' as const, description: 'Balance between familiar comfort spots and surprising hidden gems' },
    spendingRhythm: { type: 'string' as const, description: 'Budget comfort and when they happily splurge' },
    idealOutingBlueprint: { type: 'string' as const, description: 'A concrete 2-3 step ideal afternoon or evening flow tailored to them' },
    traits: { type: 'array' as const, items: { type: 'string' as const }, description: '6 crisp distinctive personality traits' },
    conversationStarters: { type: 'array' as const, items: { type: 'string' as const }, description: '3 warm cues or activities that spark joy for them' },
    signaturePlaces: { type: 'array' as const, items: { type: 'string' as const }, description: '4 specific types of venues they gravitate toward' },
    avoidances: { type: 'array' as const, items: { type: 'string' as const }, description: '3 vibes or friction points that drain them' },
  },
  required: [
    'archetype',
    'summary',
    'energyStyle',
    'socialDynamic',
    'foodCompass',
    'adventureAppetite',
    'spendingRhythm',
    'idealOutingBlueprint',
    'traits',
    'conversationStarters',
    'signaturePlaces',
    'avoidances',
  ],
};

app.post('/api/engine/personality', async (req, res) => {
  if (!ai) {
    res.status(503).json({ error: 'Personality analysis is unavailable right now because the AI key is not configured.' });
    return;
  }
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.slice(0, 80) : 'Explorer';
  const city = typeof req.body?.city === 'string' ? req.body.city.slice(0, 80) : '';
  const prefs = req.body?.preferences || {};
  const history = req.body?.history || {};

  const prompt = `You are SOCIALISE's warm personality analyst. Craft a VERY DETAILED, deeply perceptive, genuinely human real-world outing personality profile for ${displayName}${city ? ` (based around ${city})` : ''}.

QUESTIONNAIRE (Tune Tastes):
- Interests: ${(prefs.interests || []).join(', ') || 'Not specified yet'}
- Outing styles: ${(prefs.outingStyles || []).join(', ') || 'Balanced'}
- Spontaneity: ${prefs.spontaneity || 'Flexible'}
- Budget comfort: ${prefs.budgetBand || 'Moderate'}
- Preferred duration: ${prefs.durationPref || '2-4 hours'}
- Travel radius: ${prefs.travelRadiusKm || 8} km
- Company preference: ${prefs.companyPref || 'Friends & solo'}
- Favourite cuisines: ${(prefs.cuisines || []).join(', ') || 'Open'}
- Dietary notes: ${(prefs.dietary || []).join(', ') || 'None'}
- Novelty appetite: ${prefs.noveltyPref || 'Mix of classic and new'}

REAL HISTORY & SIGNALS:
- Completed outings: ${(history.completedTitles || []).slice(0, 12).join(' | ') || 'Just getting started'}
- Saved spots: ${(history.savedTitles || []).slice(0, 12).join(' | ') || 'None yet'}
- Loved / more like this: ${(history.lovedTitles || []).slice(0, 10).join(' | ') || 'None yet'}
- Passed / disliked: ${(history.dislikedTitles || []).slice(0, 10).join(' | ') || 'None yet'}
- Memories captured: ${Number(history.memoryCount || 0)}
- Distinct neighbourhoods explored: ${Number(history.distinctNeighbourhoods || 0)}

Write in complete, natural, flowing second-person sentences ("You tend to...", "Across the table...") with warmth, specificity, and zero clichés or bullet-point fragments — each field will be woven together into a story portrait that makes them feel genuinely seen.`;

  try {
    const out = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PERSONALITY_RESPONSE_SCHEMA,
      },
    });
    const parsed = JSON.parse(out.output_text?.trim() || '{}');
    res.json({
      personality: {
        ...parsed,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error('Personality generation error:', err?.message || err);
    res.status(502).json({ error: 'Could not generate your personality profile right now. Please try again in a moment.' });
  }
});

app.post('/api/engine/group-personality', async (req, res) => {
  if (!ai) {
    res.status(503).json({ error: 'Group personality analysis is unavailable right now because the AI key is not configured.' });
    return;
  }
  const groupName = typeof req.body?.groupName === 'string' ? req.body.groupName.slice(0, 80) : 'Friend Group';
  const budgetLimit = typeof req.body?.budgetLimit === 'string' ? req.body.budgetLimit.slice(0, 60) : 'Flexible';
  const dietaryNotes = typeof req.body?.dietaryNotes === 'string' ? req.body.dietaryNotes.slice(0, 200) : '';
  const sharedInterests: string[] = Array.isArray(req.body?.sharedInterests) ? req.body.sharedInterests.slice(0, 15) : [];
  const members: Array<{ displayName: string; username: string; personality?: any }> = Array.isArray(req.body?.members)
    ? req.body.members.slice(0, 12)
    : [];

  const memberLines = members.map((m) =>
    m.personality
      ? `- ${m.displayName} (@${m.username}): "${m.personality.archetype}" — ${m.personality.summary} | Food: ${m.personality.foodCompass} | Energy: ${m.personality.energyStyle} | Avoid: ${(m.personality.avoidances || []).join(', ')}`
      : `- ${m.displayName} (@${m.username})`
  );

  const prompt = `You are SOCIALISE's warm group-dynamics curator. Craft a VERY DETAILED, cohesive GROUP PERSONALITY PROFILE for the friend group "${groupName}".

GROUP DETAILS:
- Shared interests: ${sharedInterests.join(', ') || 'Varied'}
- Budget sweet spot: ${budgetLimit}
- Dietary notes: ${dietaryNotes || 'None'}

MEMBER PROFILES:
${memberLines.join('\n') || '- Small private circle'}

Synthesize everyone's energy, overlap, quirks, food needs, and contrasts into a single lively, deeply accurate group identity that helps SOCIALISE pick real places where EVERY single person feels included and energized.`;

  try {
    const out = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PERSONALITY_RESPONSE_SCHEMA,
      },
    });
    const parsed = JSON.parse(out.output_text?.trim() || '{}');
    res.json({
      personality: {
        ...parsed,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error('Group personality error:', err?.message || err);
    res.status(502).json({ error: 'Could not generate group personality right now. Please try again.' });
  }
});

app.post('/api/engine/generate', async (req, res) => {
  const ip = req.ip || 'local';
  if (!checkRateLimit(ip, 30, 60_000)) {
    res.status(429).json({ error: 'Please pause a moment before searching again.' });
    return;
  }

  const parsed = EngineRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    console.warn('Invalid /api/engine/generate payload:', JSON.stringify(flat.fieldErrors));
    res.status(400).json({ error: 'Invalid experience request.', details: flat });
    return;
  }
  const engineReq = parsed.data as ExperienceEngineRequest;
  const neighbourhood =
    engineReq.neighbourhood ||
    CITIES.find((c) => c.city.toLowerCase() === engineReq.city.toLowerCase())?.neighbourhoods[0]
      ?.name ||
    engineReq.city;
  const coords = engineReq.coordinates || resolveCityCoords(engineReq.city, neighbourhood);

  try {
    const [weatherSummary, payload] = await Promise.all([
      coords ? fetchWeatherSummary(coords.lat, coords.lng) : Promise.resolve(null),
      discoverRealPlacesForArea(
        engineReq.city,
        neighbourhood,
        coords,
        null,
        engineReq.prompt,
        engineReq
      ),
    ]);
    payload.locationContext.weatherSummary = weatherSummary;
    res.json(payload);
  } catch (err: any) {
    console.error('SOCIALISE Engine error:', err?.message || err);
    res.status(502).json({
      error: 'Could not find matching places right now. Please try again.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SOCIALISE server listening on http://localhost:${PORT}`);
  });
}

startServer();
