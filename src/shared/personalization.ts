import type { CompanyType, Experience, FeedbackType, UserPreferences } from './types.ts';
import { parseBudgetBandMax } from './validator.ts';

export interface RankingContext {
  city?: string;
  neighbourhood?: string;
  queryText?: string;
  budgetBand?: string;
  durationPref?: string;
  company?: CompanyType;
  preferences?: Partial<UserPreferences>;
  feedback?: Record<string, FeedbackType>;
}

function durationPrefToMaxMins(pref?: string): number | null {
  if (!pref) return null;
  const low = pref.toLowerCase();
  if (low.includes('under one') || low.includes('under 1')) return 75;
  if (low.includes('1–2') || low.includes('1-2')) return 140;
  if (low.includes('2–4') || low.includes('2-4')) return 260;
  if (low.includes('half-day')) return 330;
  if (low.includes('full-day')) return 560;
  return null;
}

export function scoreExperienceForUser(exp: Experience, ctx: RankingContext): number {
  let score = 50;

  // Explicit feedback strongly steers ranking
  const fb = ctx.feedback?.[exp.id];
  if (fb === 'not_interested' || fb === 'already_visited') score -= 45;
  if (fb === 'too_expensive') score -= 25;
  if (fb === 'too_far') score -= 20;
  if (fb === 'love' || fb === 'more_like_this') score += 30;

  // Current query relevance takes priority over older preferences
  if (ctx.queryText && ctx.queryText.trim()) {
    const terms = ctx.queryText
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 2);
    const haystack = `${exp.title} ${exp.subtitle} ${exp.description} ${exp.category} ${exp.mood} ${exp.neighbourhood} ${exp.family}`.toLowerCase();
    for (const term of terms) {
      if (haystack.includes(term)) score += 14;
    }
  }

  // City & neighbourhood proximity
  if (ctx.city && exp.city.toLowerCase() === ctx.city.toLowerCase()) score += 12;
  if (ctx.neighbourhood && exp.neighbourhood.toLowerCase() === ctx.neighbourhood.toLowerCase()) score += 14;

  // Interests overlap
  const interests = ctx.preferences?.interests ?? [];
  for (const interest of interests) {
    const iLow = interest.toLowerCase();
    if (
      exp.category.toLowerCase().includes(iLow) ||
      exp.title.toLowerCase().includes(iLow) ||
      exp.description.toLowerCase().includes(iLow)
    ) {
      score += 9;
    }
  }

  // Outing styles & mood
  const styles = ctx.preferences?.outingStyles ?? [];
  for (const st of styles) {
    if (exp.mood.toLowerCase().includes(st.toLowerCase())) {
      score += 7;
    }
  }

  // Budget alignment
  const budgetMax = parseBudgetBandMax(ctx.budgetBand || ctx.preferences?.budgetBand);
  if (budgetMax !== null) {
    if (exp.budgetMax <= budgetMax) score += 10;
    else if (exp.budgetMin > budgetMax) score -= 18;
  }

  // Duration alignment
  const maxMins = durationPrefToMaxMins(ctx.durationPref || ctx.preferences?.durationPref);
  if (maxMins !== null) {
    if (exp.durationMins <= maxMins) score += 8;
    else score -= 12;
  }

  // Company suitability
  if (ctx.company && exp.companySuitability.includes(ctx.company)) {
    score += 10;
  }

  // Novelty preference
  const novelty = ctx.preferences?.noveltyPref?.toLowerCase() ?? '';
  if (novelty.includes('unusual') && exp.noveltyScore >= 4) score += 10;
  if (novelty.includes('familiar') && exp.noveltyScore <= 3) score += 8;
  if (novelty.includes('mix')) score += 4;

  // Source reliability bump
  if (exp.verificationStatus === 'verified') score += 12;
  if (exp.verificationStatus === 'estimated') score += 4;

  return score;
}

export function rankExperiences(experiences: Experience[], ctx: RankingContext): Experience[] {
  return [...experiences].sort((a, b) => scoreExperienceForUser(b, ctx) - scoreExperienceForUser(a, ctx));
}

export function personalizeReason(exp: Experience, preferences?: Partial<UserPreferences>): string {
  const interests = preferences?.interests ?? [];
  const matched = interests.find(
    (i) =>
      exp.category.toLowerCase().includes(i.toLowerCase()) ||
      exp.description.toLowerCase().includes(i.toLowerCase()) ||
      exp.title.toLowerCase().includes(i.toLowerCase())
  );
  if (matched) {
    return `Because you enjoy ${matched.toLowerCase()}.`;
  }
  if (exp.noveltyScore >= 5) {
    return 'Something different from your usual.';
  }
  return exp.whyForYou;
}
