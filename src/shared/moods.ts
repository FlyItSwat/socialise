export interface MoodOption {
  id: string;
  label: string;
  promptHint: string;
}

export interface MoodQuestion {
  id: 'hunger' | 'energy' | 'occasion';
  question: string;
  options: MoodOption[];
}

export const MOOD_QUESTIONS: MoodQuestion[] = [
  {
    id: 'hunger',
    question: 'Are you hungry right now?',
    options: [
      { id: 'proper-meal', label: 'Starving — need a proper meal', promptHint: 'hearty meal restaurant' },
      { id: 'sweet-craving', label: 'Craving something sweet', promptHint: 'artisan dessert bakery' },
      { id: 'coffee-light', label: 'Just coffee & a light bite', promptHint: 'specialty coffee cafe' },
      { id: 'not-hungry', label: 'Not hungry — skip food', promptHint: 'activities parks galleries' },
    ],
  },
  {
    id: 'energy',
    question: 'What is your energy level?',
    options: [
      { id: 'cozy-slow', label: 'Low-key & cozy', promptHint: 'quiet cozy tucked-away spot' },
      { id: 'walk-move', label: 'Want a good walk', promptHint: 'scenic park neighbourhood stroll' },
      { id: 'make-try', label: 'Want to make something', promptHint: 'hands-on pottery art workshop' },
      { id: 'buzzing-social', label: 'Buzzing & loud energy', promptHint: 'lively hangout music venue' },
    ],
  },
  {
    id: 'occasion',
    question: 'What are you in the mood for?',
    options: [
      { id: 'deep-talk', label: 'Long catch-up & deep talk', promptHint: 'comfortable seating unhurried conversation' },
      { id: 'reset-solo', label: 'Quick mental reset', promptHint: 'peaceful restorative escape' },
      { id: 'celebrate', label: 'Celebrate or treat ourselves', promptHint: 'memorable special outing' },
      { id: 'something-new', label: 'Try something totally new', promptHint: 'unique unusual local gem' },
      { id: 'golden-hour', label: 'Catch golden hour outside', promptHint: 'outdoor terrace lake viewpoint' },
    ],
  },
];

export function formatMoodSummary(selected: {
  hunger?: string;
  energy?: string;
  occasion?: string;
}): string {
  const parts: string[] = [];
  for (const q of MOOD_QUESTIONS) {
    const val = selected[q.id];
    if (!val) continue;
    const match = q.options.find((o) => o.id === val || o.label === val);
    parts.push(match ? match.label : val);
  }
  return parts.join(' · ');
}

export function buildMoodPromptHints(selected: {
  hunger?: string;
  energy?: string;
  occasion?: string;
}): string {
  const hints: string[] = [];
  for (const q of MOOD_QUESTIONS) {
    const val = selected[q.id];
    if (!val) continue;
    const match = q.options.find((o) => o.id === val || o.label === val);
    if (match) hints.push(match.promptHint);
  }
  return hints.join(' ');
}

export function formatWhatsAppDigits(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw.replace(/[^\d]/g, '');
}

export function buildWhatsAppLink(phone: string | undefined | null, message: string): string {
  const digits = formatWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits.length >= 8
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
