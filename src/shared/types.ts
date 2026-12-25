export type VerificationStatus = 'verified' | 'estimated' | 'curated_sample';

export type ExperienceFamily =
  | 'Micro-adventure'
  | 'Do-something'
  | 'Social mission'
  | 'Escape'
  | 'Curated moment';

export type ProofStatus =
  | 'none'
  | 'self_reported'
  | 'evidence_submitted'
  | 'partner_verified';

export type PlanStatus =
  | 'draft'
  | 'proposed'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'rescheduled';

export type CompanyType = 'solo' | 'friend' | 'group';

export type FeedbackType =
  | 'love'
  | 'not_interested'
  | 'too_expensive'
  | 'too_far'
  | 'already_visited'
  | 'more_like_this';

export type MemoryPrivacy = 'private' | 'friends' | 'shared_album';

export interface ExperienceLocation {
  name: string;
  placeId: string | null;
  address: string | null;
  neighbourhood: string;
  city: string;
  lat: number | null;
  lng: number | null;
  sourceUrl?: string | null;
  googleMapsUrl?: string | null;
  reviewSnippet?: string | null;
  openingHours?: string | null;
  bookingRequired?: boolean;
  verifiedFact: boolean;
}

export interface ExperienceStep {
  order: number;
  title: string;
  description: string;
  durationMins: number;
  travelNote?: string;
  photoPrompt?: string;
}

export interface ExperienceSource {
  label: string;
  url: string | null;
  type: 'google_maps' | 'google_search' | 'google_places' | 'curated_sample';
}

export interface Experience {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  whyForYou: string;
  family: ExperienceFamily;
  category: string;
  mood: string;
  neighbourhood: string;
  city: string;
  budgetMin: number;
  budgetMax: number;
  budgetLabel: string;
  currency: string;
  durationMins: number;
  durationLabel: string;
  bestTime: string;
  companySuitability: CompanyType[];
  dietaryTags: string[];
  noveltyScore: number; // 1 (familiar) to 5 (unusual)
  imageKey: 'hero' | 'pottery' | 'dessert' | 'lake' | 'market' | 'vinyl';
  coverImageLabel: string;
  isIllustrativeImage: boolean;
  locations: ExperienceLocation[];
  steps: ExperienceStep[];
  thingsToCarry: string[];
  googleMapsUrl?: string | null;
  routeSummary: string;
  bookingInfo: string | null;
  warnings: string[];
  verificationStatus: VerificationStatus;
  sources: ExperienceSource[];
  collection?: string;
  isTrending?: boolean;
  isNew?: boolean;
}

export interface UserPreferences {
  interests: string[];
  outingStyles: string[];
  spontaneity: string;
  budgetBand: string;
  durationPref: string;
  travelRadiusKm: number;
  companyPref: string;
  cuisines: string[];
  dietary: string[];
  noveltyPref: string;
  privacyDefault: MemoryPrivacy;
  notifications: {
    invites: boolean;
    planChanges: boolean;
    reminders: boolean;
    memoryPrompts: boolean;
  };
}

export interface PersonalityProfile {
  archetype: string;
  summary: string;
  energyStyle: string;
  socialDynamic: string;
  foodCompass: string;
  adventureAppetite: string;
  spendingRhythm: string;
  idealOutingBlueprint: string;
  traits: string[];
  conversationStarters: string[];
  signaturePlaces: string[];
  avoidances: string[];
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  bio: string;
  photoUrl: string;
  email?: string;
  whatsappNumber?: string;
  onboardingCompleted: boolean;
  locationLabel: string;
  city: string;
  neighbourhood: string;
  xpTotal: number;
  personality?: PersonalityProfile;
  isLocalPreview?: boolean;
}

export interface Plan {
  id: string;
  ownerId: string;
  experienceId: string;
  title: string;
  coverImage: string;
  date: string;
  time: string;
  neighbourhood: string;
  companyType: CompanyType;
  groupId?: string;
  participants: string[];
  status: PlanStatus;
  budgetEstimate: string;
  durationLabel: string;
  shareToken: string;
  notes: string;
  proofStatus: ProofStatus;
  proofNote?: string;
  voteOptions?: string[];
  thingsToCarry?: string[];
  checkedCarry?: string[];
  experienceSnapshot?: Experience;
  createdAt?: string;
  updatedAt?: string;
}

export interface MemoryEntry {
  id: string;
  ownerId: string;
  title: string;
  note: string;
  date: string;
  locationLabel: string;
  neighbourhood: string;
  album: string;
  privacy: MemoryPrivacy;
  planId?: string;
  experienceId?: string;
  imageRef: string;
  photoDataUrl?: string;
  createdAt?: string;
}

export interface PublicUserProfile {
  uid: string;
  username: string;
  displayName: string;
  photoUrl?: string;
  city?: string;
  bio?: string;
  personality?: PersonalityProfile;
}

export interface FriendContactInfo {
  uid: string;
  whatsappNumber: string;
  updatedAt?: string;
}

export interface FriendRequestRecord {
  id: string;
  fromUid: string;
  fromUsername: string;
  fromDisplayName: string;
  fromPhotoUrl?: string;
  fromCity?: string;
  toUid: string;
  toUsername: string;
  toDisplayName: string;
  toPhotoUrl?: string;
  toCity?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface FriendConnection {
  id: string;
  uid?: string;
  friendUsername: string;
  friendDisplayName: string;
  friendPhotoUrl?: string;
  friendCity?: string;
  whatsappNumber?: string;
  personality?: PersonalityProfile;
  status: 'pending' | 'connected';
}

export interface FriendGroup {
  id: string;
  name: string;
  description: string;
  memberUsernames: string[];
  sharedInterests: string[];
  budgetLimit: string;
  dietaryNotes: string;
  personality?: PersonalityProfile;
}

export interface XpLedgerEntry {
  id: string;
  eventKey: string;
  reason: string;
  xpDelta: number;
  proofStatus: ProofStatus | 'milestone';
  planId?: string;
  createdAt: string;
}

export interface UserAchievement {
  id: string;
  title: string;
  description: string;
  unlockedAt: string;
}

export interface MoodSelection {
  hunger?: string;
  energy?: string;
  occasion?: string;
}

export interface ExperienceEngineRequest {
  prompt: string;
  city: string;
  neighbourhood?: string;
  mood?: string;
  moodDetails?: MoodSelection;
  budgetBand?: string;
  durationPref?: string;
  company?: CompanyType;
  preferences?: Partial<UserPreferences>;
  feedbackSummary?: Record<string, FeedbackType>;
  userPersonality?: PersonalityProfile;
  friendPersonalities?: Array<{
    displayName: string;
    username: string;
    personality?: PersonalityProfile;
  }>;
  groupContext?: {
    name: string;
    members: string[];
    sharedInterests: string[];
    budgetLimit: string;
    dietaryNotes?: string;
    personality?: PersonalityProfile;
  };
  coordinates?: { lat: number; lng: number } | null;
}

export interface ValidationReport {
  isValid: boolean;
  issues: string[];
  warnings: string[];
  groundingTier: VerificationStatus;
}

export interface ExperienceEngineResponse {
  requestSummary: string;
  locationContext: {
    city: string;
    neighbourhood: string;
    weatherSummary: string | null;
    providerMode: 'live_grounded' | 'curated_fallback';
    note: string;
  };
  recommendations: Array<Experience & { validation: ValidationReport }>;
  groundedCitations: ExperienceSource[];
  generatedAt: string;
}
