import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Sparkles, BookOpen, User, LogIn } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  awardXpAtomicInCloud,
  createMemoryInCloud,
  createPlanInCloud,
  deleteAccountDataInCloud,
  deleteFriendRequestInCloud,
  deleteMemoryInCloud,
  deletePlanInCloud,
  ensureUserProfile,
  loadAcceptedFriendDetails,
  loadFriendRequestsInCloud,
  loadUserWorkspace,
  lookupPublicProfile,
  recordFeedbackInCloud,
  respondToFriendRequestInCloud,
  saveGroupInCloud,
  savePreferences,
  saveProfileUpdates,
  sendFriendRequestInCloud,
  submitReportInCloud,
  toggleSavedInCloud,
  updateMemoryPrivacyInCloud,
  updatePlanInCloud,
} from './services/firestoreService';
import {
  DEFAULT_PREFERENCES,
  SAMPLE_EXPERIENCES,
  SAMPLE_GROUPS,
  SAMPLE_MEMORIES,
  SAMPLE_PLANS,
} from './shared/sampleData';
import { rankExperiences } from './shared/personalization';
import { buildCompletionLedgerEvent, computeXpTotal, evaluateNewAchievements } from './shared/xp';
import type {
  Experience,
  ExperienceEngineResponse,
  FeedbackType,
  FriendConnection,
  FriendGroup,
  FriendRequestRecord,
  MemoryEntry,
  MemoryPrivacy,
  PersonalityProfile,
  Plan,
  ProofStatus,
  PublicUserProfile,
  UserAchievement,
  UserPreferences,
  UserProfile,
  XpLedgerEntry,
} from './shared/types';
import { HomeView, type PlannerLaunchFilters } from './components/HomeView';
import { AiView } from './components/AiView';
import { MemoryLaneView } from './components/MemoryLaneView';
import { ProfileView } from './components/ProfileView';
import { ExperienceDetailModal } from './components/ExperienceDetailModal';
import { PlanComposerModal } from './components/PlanComposerModal';
import { CompletionModal } from './components/CompletionModal';
import { OnboardingModal } from './components/OnboardingModal';
import { AuthModal } from './components/AuthModal';
import { ActiveExperienceView } from './components/ActiveExperienceView';
import type { SelectedLocation } from './components/LocationPicker';

type TabKey = 'home' | 'ai' | 'memory' | 'profile';

const LOCAL_PHOTOS_KEY = 'socialise_memory_photos_v1';

const GUEST_PROFILE: UserProfile = {
  uid: 'local-preview',
  displayName: 'Explorer',
  username: 'guest_explorer',
  bio: '',
  photoUrl: '',
  onboardingCompleted: false,
  locationLabel: 'Indiranagar, Bengaluru',
  city: 'Bengaluru',
  neighbourhood: 'Indiranagar',
  xpTotal: 0,
  isLocalPreview: true,
};

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'ai', label: 'Plan', icon: Sparkles },
  { key: 'home', label: 'Discover', icon: Compass },
  { key: 'memory', label: 'Memories', icon: BookOpen },
];

class ErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error.' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#1C1B18] flex items-center justify-center p-6">
          <div className="max-w-md card-soft rounded-3xl bg-white p-8 space-y-4">
            <h1 className="text-xl font-bold">Something went wrong</h1>
            <p className="text-sm text-[#66635B]">
              Please reload the page to get back to your plans.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-[#E85D3F] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function loadLocalPhotoMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTOS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalPhotoMap(map: Record<string, string>) {
  try {
    const entries = Object.entries(map).slice(-20);
    localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('ai');
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(GUEST_PROFILE);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [liveExperiences, setLiveExperiences] = useState<Experience[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveStatusNote, setLiveStatusNote] = useState<string | null>(null);
  const [liveProviderMode, setLiveProviderMode] = useState<'live_grounded' | 'curated_fallback' | null>(null);
  const [extraExperiences, setExtraExperiences] = useState<Experience[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<Record<string, FeedbackType>>({});
  const [plans, setPlans] = useState<Plan[]>(SAMPLE_PLANS);
  const [memories, setMemories] = useState<MemoryEntry[]>(SAMPLE_MEMORIES);
  const [photoMap, setPhotoMap] = useState<Record<string, string>>(() => loadLocalPhotoMap());
  const [friends, setFriends] = useState<FriendConnection[]>([
    { id: 'f-demo-1', friendUsername: 'ananya.r', friendDisplayName: 'Ananya', status: 'connected' },
  ]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [friendDetailsMap, setFriendDetailsMap] = useState<
    Record<string, { whatsappNumber?: string; personality?: PersonalityProfile }>
  >({});
  const [groups, setGroups] = useState<FriendGroup[]>(SAMPLE_GROUPS);
  const [xpLedger, setXpLedger] = useState<XpLedgerEntry[]>([]);
  const [achievements, setAchievements] = useState<UserAchievement[]>([]);
  const [personalityLoading, setPersonalityLoading] = useState(false);
  const [personalityError, setPersonalityError] = useState('');
  const [groupPersonalityLoadingId, setGroupPersonalityLoadingId] = useState<string | null>(null);

  // Modals & active guide state
  const [selectedExperience, setSelectedExperience] = useState<Experience | null>(null);
  const [planningExperience, setPlanningExperience] = useState<Experience | null>(null);
  const [activeGuideState, setActiveGuideState] = useState<{
    plan: Plan;
    experience: Experience;
  } | null>(null);
  const [completingPlan, setCompletingPlan] = useState<Plan | null>(null);
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({
    lat: 12.9719,
    lng: 77.6412,
  });
  const [isLocating, setIsLocating] = useState(false);
  const autoDetectedLocRef = useRef<SelectedLocation | null>(null);
  const hasAutoDetectedRef = useRef(false);
  const autoPersonalityTriggeredRef = useRef(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [aiLaunchPrompt, setAiLaunchPrompt] = useState<string | undefined>(undefined);
  const [aiLaunchFilters, setAiLaunchFilters] = useState<PlannerLaunchFilters | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  };

  // Load saved local preferences
  useEffect(() => {
    try {
      const savedPrefs = localStorage.getItem('socialise_guest_prefs');
      if (savedPrefs) setPreferences({ ...DEFAULT_PREFERENCES, ...JSON.parse(savedPrefs) });
      const savedLoc = localStorage.getItem('socialise_guest_loc');
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc);
        const nextCity = parsed.city || GUEST_PROFILE.city;
        const nextHood = parsed.neighbourhood || nextCity;
        const label =
          nextHood && nextCity && nextHood.toLowerCase() !== nextCity.toLowerCase()
            ? `${nextHood}, ${nextCity}`
            : nextCity;
        setProfile((p) => ({
          ...p,
          city: nextCity,
          neighbourhood: nextHood,
          locationLabel: label,
        }));
        setCoords({
          lat: typeof parsed.lat === 'number' ? parsed.lat : null,
          lng: typeof parsed.lng === 'number' ? parsed.lng : null,
        });
      }
    } catch {
      // ignore
    }
  }, []);

  // Auto-detect current location on every fresh app open
  useEffect(() => {
    if (hasAutoDetectedRef.current) return;
    hasAutoDetectedRef.current = true;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;

    let cancelled = false;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const res = await fetch('/api/places/reverse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat, lng }),
          });
          const data = res.ok ? await res.json() : null;
          if (cancelled) return;
          const nextCity = data?.city || 'Nearby';
          const nextHood = data?.neighbourhood || nextCity;
          const label =
            data?.label ||
            (nextHood && nextCity && nextHood.toLowerCase() !== nextCity.toLowerCase()
              ? `${nextHood}, ${nextCity}`
              : nextCity);
          const detected: SelectedLocation = {
            label,
            city: nextCity,
            neighbourhood: nextHood,
            lat,
            lng,
          };
          autoDetectedLocRef.current = detected;
          setCoords({ lat, lng });
          setProfile((p) => ({
            ...p,
            city: nextCity,
            neighbourhood: nextHood,
            locationLabel: label,
          }));
          try {
            localStorage.setItem(
              'socialise_guest_loc',
              JSON.stringify({ city: nextCity, neighbourhood: nextHood, lat, lng })
            );
          } catch {
            // ignore
          }
        } catch {
          if (!cancelled) {
            setCoords({ lat, lng });
          }
        } finally {
          if (!cancelled) setIsLocating(false);
        }
      },
      () => {
        if (!cancelled) setIsLocating(false);
      },
      { timeout: 8000, maximumAge: 60000 }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  // Auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setIsAuthenticated(true);
        try {
          const { profile: cloudProfile, preferences: cloudPrefs } = await ensureUserProfile(user);
          const detected = autoDetectedLocRef.current;
          setProfile(
            detected
              ? {
                  ...cloudProfile,
                  city: detected.city,
                  neighbourhood: detected.neighbourhood,
                  locationLabel: detected.label,
                }
              : cloudProfile
          );
          setPreferences(cloudPrefs);
          const [workspace, reqs] = await Promise.all([
            loadUserWorkspace(user.uid),
            loadFriendRequestsInCloud(user.uid),
          ]);
          setSavedIds(new Set(workspace.saved.map((s) => s.experienceId)));
          setFeedback(workspace.feedback);
          setPlans(workspace.plans);
          setMemories(workspace.memories);
          setFriends(workspace.friends);
          setFriendRequests(reqs);
          setGroups(workspace.groups);
          setXpLedger(workspace.xpLedger);
          setAchievements(workspace.achievements);
        } catch {
          notify('Signed in, but could not load all saved records right now.');
        }
      } else {
        setIsAuthenticated(false);
        setFriendRequests([]);
        setFriendDetailsMap({});
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Load accepted friends' friend-only WhatsApp numbers & public AI personalities
  useEffect(() => {
    if (!isAuthenticated) return;
    const acceptedPairs = friendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => {
        const isIncoming = r.toUid === profile.uid;
        return {
          uid: isIncoming ? r.fromUid : r.toUid,
          username: isIncoming ? r.fromUsername : r.toUsername,
        };
      });
    if (acceptedPairs.length === 0) return;
    let cancelled = false;
    loadAcceptedFriendDetails(acceptedPairs).then((details) => {
      if (!cancelled) setFriendDetailsMap(details);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, friendRequests, profile.uid]);

  // Auto-discover real places worldwide for current city/neighbourhood/coords
  const discoverRealPlaces = useCallback(
    async (
      city: string,
      neighbourhood: string,
      targetCoords: { lat: number | null; lng: number | null },
      force = false
    ) => {
      const latKey = typeof targetCoords.lat === 'number' ? targetCoords.lat.toFixed(2) : 'x';
      const lngKey = typeof targetCoords.lng === 'number' ? targetCoords.lng.toFixed(2) : 'x';
      const cacheKey = `socialise_live_v6_${city.toLowerCase()}_${neighbourhood.toLowerCase()}_${latKey}_${lngKey}`;
      if (!force) {
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as {
              ts: number;
              data: ExperienceEngineResponse;
            };
            if (
              Date.now() - cached.ts < 25 * 60 * 1000 &&
              cached.data.locationContext?.providerMode === 'live_grounded' &&
              cached.data.recommendations?.length > 0
            ) {
              setLiveExperiences(cached.data.recommendations);
              setLiveProviderMode(cached.data.locationContext.providerMode);
              setLiveStatusNote(cached.data.locationContext.note);
              return;
            }
          }
        } catch {
          // ignore cache read error
        }
      }

      setLiveLoading(true);
      try {
        const res = await fetch('/api/engine/discover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            city,
            neighbourhood,
            ...(typeof targetCoords.lat === 'number' && typeof targetCoords.lng === 'number'
              ? { lat: targetCoords.lat, lng: targetCoords.lng }
              : {}),
            forceRefresh: force,
          }),
        });
        if (!res.ok) throw new Error('Discover request failed');
        const data = (await res.json()) as ExperienceEngineResponse;
        if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
          setLiveExperiences(data.recommendations);
          setLiveProviderMode(data.locationContext.providerMode);
          setLiveStatusNote(data.locationContext.note);
          if (data.locationContext.providerMode === 'live_grounded') {
            try {
              localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
            } catch {
              // ignore
            }
          }
        } else {
          setLiveProviderMode('curated_fallback');
          setLiveStatusNote('');
        }
      } catch {
        setLiveProviderMode('curated_fallback');
        setLiveStatusNote('Tap Refresh to load fresh nearby picks.');
      } finally {
        setLiveLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    discoverRealPlaces(profile.city, profile.neighbourhood, coords, false);
  }, [profile.city, profile.neighbourhood, coords, discoverRealPlaces]);

  // Combined catalog (live verified places first, then extras, then samples)
  const fullCatalog = useMemo(() => {
    const map = new Map<string, Experience>();
    for (const exp of [...liveExperiences, ...extraExperiences, ...SAMPLE_EXPERIENCES]) {
      if (!map.has(exp.id)) map.set(exp.id, exp);
    }
    return Array.from(map.values());
  }, [liveExperiences, extraExperiences]);

  const rankedLive = useMemo(
    () =>
      rankExperiences(liveExperiences.length > 0 ? liveExperiences : SAMPLE_EXPERIENCES, {
        city: profile.city,
        neighbourhood: profile.neighbourhood,
        preferences,
        feedback,
      }),
    [liveExperiences, profile.city, profile.neighbourhood, preferences, feedback]
  );

  const rankedSamples = useMemo(
    () =>
      liveExperiences.length > 0
        ? SAMPLE_EXPERIENCES
        : SAMPLE_EXPERIENCES.slice(3),
    [liveExperiences]
  );

  // Merge local captured photoDataUrl back into memories for display
  const hydratedMemories = useMemo(
    () =>
      memories.map((mem) =>
        mem.photoDataUrl || !photoMap[mem.id]
          ? mem
          : { ...mem, photoDataUrl: photoMap[mem.id] }
      ),
    [memories, photoMap]
  );

  const savedExperiences = useMemo(
    () => fullCatalog.filter((e) => savedIds.has(e.id)),
    [fullCatalog, savedIds]
  );

  const registerExperienceIfNeeded = (exp: Experience) => {
    setExtraExperiences((prev) => (prev.some((p) => p.id === exp.id) ? prev : [exp, ...prev]));
  };

  const handleToggleSave = async (exp: Experience) => {
    registerExperienceIfNeeded(exp);
    const nextSave = !savedIds.has(exp.id);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (nextSave) next.add(exp.id);
      else next.delete(exp.id);
      return next;
    });
    if (isAuthenticated && auth.currentUser) {
      await toggleSavedInCloud(auth.currentUser.uid, exp, nextSave);
    }
    notify(nextSave ? 'Saved to your list' : 'Removed from saved');
  };

  const handleFeedback = async (expId: string, type: FeedbackType) => {
    setFeedback((prev) => ({ ...prev, [expId]: type }));
    if (isAuthenticated && auth.currentUser) {
      await recordFeedbackInCloud(auth.currentUser.uid, expId, type);
    }
    notify('Got it — we’ll tune future picks');
  };

  const handleReport = async (expId: string, reason: string) => {
    if (isAuthenticated && auth.currentUser) {
      await submitReportInCloud(auth.currentUser.uid, 'experience', expId, reason);
    }
    notify('Report received');
  };

  // Strip base64/huge snapshots before sending plan to Firestore
  const sanitizePlanForCloud = (plan: Plan): Plan => {
    const { experienceSnapshot, ...clean } = plan;
    void experienceSnapshot;
    return clean;
  };

  const handleCreatePlan = async (plan: Plan, startImmediately = false) => {
    const alreadyExists = plans.some((p) => p.id === plan.id);
    if (!alreadyExists) {
      setPlans((prev) => [plan, ...prev]);
      if (isAuthenticated && auth.currentUser) {
        await createPlanInCloud(auth.currentUser.uid, sanitizePlanForCloud(plan));
      }
    }
    if (startImmediately) {
      const exp =
        plan.experienceSnapshot ||
        fullCatalog.find((e) => e.id === plan.experienceId) ||
        SAMPLE_EXPERIENCES[0];
      setPlanningExperience(null);
      setSelectedExperience(null);
      setActiveGuideState({ plan, experience: exp });
      notify('Experience started — have a great time!');
    } else {
      notify('Plan saved with packing checklist');
    }
  };

  const handleStartNowFromExperience = (exp: Experience) => {
    registerExperienceIfNeeded(exp);
    const existing = plans.find(
      (p) => p.experienceId === exp.id && p.status !== 'completed' && p.status !== 'cancelled'
    );
    if (existing) {
      setSelectedExperience(null);
      setActiveGuideState({ plan: { ...existing, experienceSnapshot: exp }, experience: exp });
      return;
    }
    const today = new Date();
    const newPlan: Plan = {
      id: `plan-${Date.now()}`,
      ownerId: profile.uid,
      experienceId: exp.id,
      title: exp.title,
      coverImage: exp.imageKey,
      date: today.toISOString().slice(0, 10),
      time: today.toTimeString().slice(0, 5),
      neighbourhood: exp.neighbourhood,
      companyType: 'solo',
      participants: [],
      status: 'confirmed',
      budgetEstimate: exp.budgetLabel,
      durationLabel: exp.durationLabel,
      shareToken: `soc-${Math.random().toString(36).slice(2, 10)}`,
      notes: '',
      proofStatus: 'none',
      thingsToCarry: exp.thingsToCarry || ['Water bottle', 'Comfortable shoes', 'Charged phone'],
      checkedCarry: [],
      experienceSnapshot: exp,
    };
    handleCreatePlan(newPlan, true);
  };

  const handleStartPlan = (plan: Plan) => {
    const exp =
      plan.experienceSnapshot ||
      fullCatalog.find((e) => e.id === plan.experienceId) || {
        ...SAMPLE_EXPERIENCES[0],
        id: plan.experienceId,
        title: plan.title,
        neighbourhood: plan.neighbourhood,
        budgetLabel: plan.budgetEstimate,
        durationLabel: plan.durationLabel,
        thingsToCarry: plan.thingsToCarry || ['Water bottle', 'Comfortable shoes', 'Charged phone'],
      };
    setActiveGuideState({ plan, experience: exp });
  };

  const handleToggleCarryInGuide = (planId: string, item: string) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const curr = p.checkedCarry || [];
        const next = curr.includes(item) ? curr.filter((i) => i !== item) : [...curr, item];
        return { ...p, checkedCarry: next };
      })
    );
    setActiveGuideState((curr) => {
      if (!curr || curr.plan.id !== planId) return curr;
      const list = curr.plan.checkedCarry || [];
      const next = list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
      return { ...curr, plan: { ...curr.plan, checkedCarry: next } };
    });
  };

  const handleAddCarryInGuide = (planId: string, item: string) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const list = p.thingsToCarry || [];
        if (list.includes(item)) return p;
        return { ...p, thingsToCarry: [...list, item] };
      })
    );
    setActiveGuideState((curr) => {
      if (!curr || curr.plan.id !== planId) return curr;
      const list = curr.plan.thingsToCarry || [];
      if (list.includes(item)) return curr;
      return { ...curr, plan: { ...curr.plan, thingsToCarry: [...list, item] } };
    });
  };

  // Auto-save snapped photo straight into Memory Lane (keeping base64 out of Firestore!)
  const handleAutoSavePhoto = async (
    plan: Plan,
    experience: Experience,
    stopTitle: string,
    photoDataUrl: string
  ) => {
    const memId = `mem-photo-${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const primaryLoc = experience.locations[0]?.name || plan.neighbourhood;

    // Persist compressed photo locally for immediate rendering
    setPhotoMap((prev) => {
      const next = { ...prev, [memId]: photoDataUrl };
      saveLocalPhotoMap(next);
      return next;
    });

    const newMem: MemoryEntry = {
      id: memId,
      ownerId: profile.uid,
      title: stopTitle,
      note: `Snapped during "${plan.title}"`,
      date: today,
      locationLabel: `${primaryLoc}, ${experience.city || profile.city}`,
      neighbourhood: plan.neighbourhood,
      album: plan.title,
      privacy: preferences.privacyDefault || 'private',
      planId: plan.id,
      experienceId: experience.id,
      imageRef: experience.imageKey || 'hero',
      photoDataUrl,
    };

    setMemories((prev) => [newMem, ...prev]);

    // Store compact metadata only in Firestore (no base64 blob)
    if (isAuthenticated && auth.currentUser) {
      const { photoDataUrl: _omit, ...cloudMeta } = newMem;
      void _omit;
      await createMemoryInCloud(auth.currentUser.uid, cloudMeta);
    }

    notify('Photo auto-saved to Memory Lane!');
  };

  const handleUpdatePlanStatus = async (planId: string, status: Plan['status']) => {
    setPlans((prev) => prev.map((p) => (p.id === planId ? { ...p, status } : p)));
    if (isAuthenticated && auth.currentUser) {
      await updatePlanInCloud(auth.currentUser.uid, planId, { status });
    }
    notify(`Plan marked ${status}`);
  };

  const handleDeletePlan = async (planId: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== planId));
    if (isAuthenticated && auth.currentUser) {
      await deletePlanInCloud(auth.currentUser.uid, planId);
    }
    notify('Plan deleted');
  };

  const handleConfirmComplete = async (
    plan: Plan,
    proofStatus: ProofStatus,
    proofNote: string,
    saveToMemory: boolean
  ) => {
    const updatedPlans = plans.map((p) =>
      p.id === plan.id ? { ...p, status: 'completed' as const, proofStatus, proofNote } : p
    );
    setPlans(updatedPlans);
    setCompletingPlan(null);

    if (isAuthenticated && auth.currentUser) {
      await updatePlanInCloud(auth.currentUser.uid, plan.id, {
        status: 'completed',
        proofStatus,
        proofNote,
      });
    }

    let nextMemories = memories;
    if (saveToMemory) {
      const alreadyHasPhotos = memories.some((m) => m.planId === plan.id);
      if (!alreadyHasPhotos) {
        const newMem: MemoryEntry = {
          id: `mem-${Date.now()}`,
          ownerId: profile.uid,
          title: plan.title,
          note: proofNote || 'Completed outing saved privately to Memory Lane.',
          date: plan.date,
          locationLabel: `${plan.neighbourhood}, ${profile.city}`,
          neighbourhood: plan.neighbourhood,
          album: 'Completed Plans',
          privacy: preferences.privacyDefault || 'private',
          planId: plan.id,
          experienceId: plan.experienceId,
          imageRef: plan.coverImage || 'hero',
        };
        nextMemories = [newMem, ...memories];
        setMemories(nextMemories);
        if (isAuthenticated && auth.currentUser) {
          await createMemoryInCloud(auth.currentUser.uid, newMem);
        }
      }
    }

    const existingKeys = new Set(xpLedger.map((x) => x.eventKey));
    const ledgerEntry = buildCompletionLedgerEvent(plan.id, plan.title, proofStatus, existingKeys);
    if (ledgerEntry) {
      const nextLedger = [ledgerEntry, ...xpLedger];
      const nextXpTotal = computeXpTotal(nextLedger);
      const completedPlans = updatedPlans.filter((p) => p.status === 'completed');
      const newAchs = evaluateNewAchievements(
        {
          completedCount: completedPlans.length,
          memoryCount: nextMemories.length,
          distinctNeighbourhoods: new Set(completedPlans.map((p) => p.neighbourhood)).size,
          socialCompletedCount: completedPlans.filter((p) => p.companyType !== 'solo').length,
          evidenceCount: completedPlans.filter(
            (p) => p.proofStatus === 'evidence_submitted' || p.proofStatus === 'partner_verified'
          ).length,
        },
        new Set(achievements.map((a) => a.id))
      );

      setXpLedger(nextLedger);
      setProfile((p) => ({ ...p, xpTotal: nextXpTotal }));
      if (newAchs.length > 0) setAchievements((prev) => [...newAchs, ...prev]);

      if (isAuthenticated && auth.currentUser) {
        await awardXpAtomicInCloud(auth.currentUser.uid, ledgerEntry, nextXpTotal, newAchs);
      }
      notify(`Completed! +${ledgerEntry.xpDelta} XP earned`);
    } else {
      notify('Outing completed!');
    }
  };

  const handleCreateMemory = async (mem: MemoryEntry) => {
    setMemories((prev) => [mem, ...prev]);
    if (isAuthenticated && auth.currentUser) {
      await createMemoryInCloud(auth.currentUser.uid, mem);
    }
    notify('Saved to Memory Lane');
  };

  const handleUpdateMemoryPrivacy = async (id: string, privacy: MemoryPrivacy) => {
    setMemories((prev) => prev.map((m) => (m.id === id ? { ...m, privacy } : m)));
    if (isAuthenticated && auth.currentUser) {
      await updateMemoryPrivacyInCloud(auth.currentUser.uid, id, privacy);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    setPhotoMap((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      saveLocalPhotoMap(next);
      return next;
    });
    if (isAuthenticated && auth.currentUser) {
      await deleteMemoryInCloud(auth.currentUser.uid, id);
    }
    notify('Memory deleted');
  };

  const handleLookupFriend = async (username: string): Promise<PublicUserProfile | null> => {
    return lookupPublicProfile(username);
  };

  const handleSendFriendRequest = async (target: PublicUserProfile) => {
    if (!isAuthenticated || !auth.currentUser) {
      setShowAuthModal(true);
      return;
    }
    const req = await sendFriendRequestInCloud(profile, target);
    setFriendRequests((prev) => [req, ...prev.filter((r) => r.id !== req.id)]);
    notify(`Request sent to @${target.username}`);
  };

  const handleRespondFriendRequest = async (requestId: string, action: 'accepted' | 'declined') => {
    await respondToFriendRequestInCloud(requestId, action);
    setFriendRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: action } : r))
    );
    notify(action === 'accepted' ? 'Friend request accepted' : 'Request declined');
  };

  const handleRemoveFriendRequest = async (requestId: string) => {
    await deleteFriendRequestInCloud(requestId);
    setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
    notify('Removed');
  };

  const handleCreateGroup = async (group: FriendGroup) => {
    setGroups((prev) => [group, ...prev]);
    if (isAuthenticated && auth.currentUser) {
      await saveGroupInCloud(auth.currentUser.uid, group);
    }
    notify(`Created "${group.name}"`);
    void handleGenerateGroupPersonality(group);
  };

  const handleGeneratePersonality = async (prefsOverride?: UserPreferences) => {
    const activePrefs = prefsOverride || preferences;
    setPersonalityLoading(true);
    setPersonalityError('');
    try {
      const completedTitles = plans
        .filter((p) => p.status === 'completed')
        .map((p) => p.title);
      const savedTitles = savedExperiences.map((e) => e.title);
      const lovedTitles = Object.entries(feedback)
        .filter(([, v]) => v === 'love' || v === 'more_like_this')
        .map(([id]) => fullCatalog.find((e) => e.id === id)?.title || id);
      const dislikedTitles = Object.entries(feedback)
        .filter(([, v]) => v === 'not_interested' || v === 'too_expensive')
        .map(([id]) => fullCatalog.find((e) => e.id === id)?.title || id);

      const res = await fetch('/api/engine/personality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: profile.displayName,
          city: profile.city,
          preferences: activePrefs,
          history: {
            completedTitles,
            savedTitles,
            lovedTitles,
            dislikedTitles,
            memoryCount: memories.length,
            distinctNeighbourhoods: new Set(plans.map((p) => p.neighbourhood)).size,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.personality) {
        setPersonalityError(data?.error || 'Could not generate your personality profile yet.');
        return;
      }
      const nextPersonality = data.personality as PersonalityProfile;
      setProfile((p) => ({ ...p, personality: nextPersonality }));
      if (isAuthenticated && auth.currentUser) {
        await saveProfileUpdates(
          auth.currentUser.uid,
          { personality: nextPersonality },
          profile.username
        );
      }
      notify('Your personality profile is ready!');
    } catch {
      setPersonalityError('Network error while building your personality profile.');
    } finally {
      setPersonalityLoading(false);
    }
  };

  // Automatically build the user's outing personality once signed in if missing
  useEffect(() => {
    if (!authReady || !isAuthenticated || profile.personality || personalityLoading) return;
    if (autoPersonalityTriggeredRef.current) return;
    autoPersonalityTriggeredRef.current = true;
    void handleGeneratePersonality();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, isAuthenticated, profile.uid, profile.personality, personalityLoading]);

  const handleGenerateGroupPersonality = async (group: FriendGroup) => {
    setGroupPersonalityLoadingId(group.id);
    try {
      const members = group.memberUsernames.map((raw) => {
        const clean = raw.replace(/^@/, '').toLowerCase();
        const match = connectedFriendsForPlans.find(
          (f) => f.friendUsername.toLowerCase() === clean
        );
        return {
          displayName: match?.friendDisplayName || clean,
          username: clean,
          personality: match?.personality,
        };
      });
      if (profile.personality) {
        members.unshift({
          displayName: profile.displayName,
          username: profile.username,
          personality: profile.personality,
        });
      }
      const res = await fetch('/api/engine/group-personality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupName: group.name,
          sharedInterests: group.sharedInterests,
          budgetLimit: group.budgetLimit,
          dietaryNotes: group.dietaryNotes,
          members,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.personality) {
        notify(data?.error || 'Could not build group personality right now.');
        return;
      }
      const updatedGroup: FriendGroup = {
        ...group,
        personality: data.personality as PersonalityProfile,
      };
      setGroups((prev) => prev.map((g) => (g.id === group.id ? updatedGroup : g)));
      if (isAuthenticated && auth.currentUser) {
        await saveGroupInCloud(auth.currentUser.uid, updatedGroup);
      }
      notify(`Updated ${group.name} personality!`);
    } catch {
      notify('Network error while building group personality.');
    } finally {
      setGroupPersonalityLoadingId(null);
    }
  };

  const handleUpdateWhatsapp = async (whatsappNumber: string) => {
    setProfile((p) => ({ ...p, whatsappNumber }));
    if (isAuthenticated && auth.currentUser) {
      await saveProfileUpdates(auth.currentUser.uid, { whatsappNumber }, profile.username);
      notify('WhatsApp number saved for accepted friends');
    } else {
      notify('WhatsApp saved locally — sign in to share with friends');
    }
  };

  const handleSaveOnboarding = async (
    nextPrefs: UserPreferences,
    city: string,
    neighbourhood: string,
    nextCoords?: { lat: number | null; lng: number | null },
    whatsappNumber?: string
  ) => {
    const label =
      neighbourhood && city && neighbourhood.toLowerCase() !== city.toLowerCase()
        ? `${neighbourhood}, ${city}`
        : city || neighbourhood;
    const resolvedCoords = nextCoords || { lat: null, lng: null };
    setPreferences(nextPrefs);
    setCoords(resolvedCoords);
    setProfile((p) => ({
      ...p,
      city,
      neighbourhood,
      locationLabel: label,
      ...(whatsappNumber !== undefined ? { whatsappNumber } : {}),
      onboardingCompleted: true,
    }));
    setShowOnboarding(false);
    try {
      localStorage.setItem('socialise_guest_prefs', JSON.stringify(nextPrefs));
      localStorage.setItem(
        'socialise_guest_loc',
        JSON.stringify({ city, neighbourhood, lat: resolvedCoords.lat, lng: resolvedCoords.lng })
      );
    } catch {
      // ignore
    }
    if (isAuthenticated && auth.currentUser) {
      await Promise.all([
        savePreferences(auth.currentUser.uid, nextPrefs),
        saveProfileUpdates(
          auth.currentUser.uid,
          {
            city,
            neighbourhood,
            locationLabel: label,
            ...(whatsappNumber !== undefined ? { whatsappNumber } : {}),
            onboardingCompleted: true,
          },
          profile.username
        ),
      ]);
    }
    notify('Tastes saved — refreshing your personality...');
    void handleGeneratePersonality(nextPrefs);
  };

  const handleSelectLocation = (loc: SelectedLocation) => {
    const label =
      loc.neighbourhood && loc.city && loc.neighbourhood.toLowerCase() !== loc.city.toLowerCase()
        ? `${loc.neighbourhood}, ${loc.city}`
        : loc.city || loc.neighbourhood;
    setCoords({ lat: loc.lat, lng: loc.lng });
    setProfile((p) => ({
      ...p,
      city: loc.city,
      neighbourhood: loc.neighbourhood,
      locationLabel: label,
    }));
    try {
      localStorage.setItem(
        'socialise_guest_loc',
        JSON.stringify({
          city: loc.city,
          neighbourhood: loc.neighbourhood,
          lat: loc.lat,
          lng: loc.lng,
        })
      );
    } catch {
      // ignore
    }
    notify(`Exploring ${label}`);
  };

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
    notify('Signed in with Google');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setProfile(GUEST_PROFILE);
    setIsAuthenticated(false);
    setActiveTab((curr) => (curr === 'memory' || curr === 'profile' ? 'ai' : curr));
    setPlans(SAMPLE_PLANS);
    setMemories(SAMPLE_MEMORIES);
    setGroups(SAMPLE_GROUPS);
    setFriendRequests([]);
    setXpLedger([]);
    setAchievements([]);
    setSavedIds(new Set());
    notify('Signed out');
  };

  const handleDeleteAccount = async () => {
    if (isAuthenticated && auth.currentUser) {
      await deleteAccountDataInCloud(auth.currentUser.uid, profile.username);
      await signOut(auth);
      setFriendRequests([]);
      notify('Account deleted');
    }
  };

  const incomingRequestCount = useMemo(
    () => friendRequests.filter((r) => r.status === 'pending' && r.toUid === profile.uid).length,
    [friendRequests, profile.uid]
  );

  const connectedFriendsForPlans = useMemo<FriendConnection[]>(() => {
    const map = new Map<string, FriendConnection>();
    for (const f of friends) {
      map.set(f.friendUsername.toLowerCase(), f);
    }
    for (const r of friendRequests) {
      if (r.status !== 'accepted') continue;
      const isIncoming = r.toUid === profile.uid;
      const otherUid = isIncoming ? r.fromUid : r.toUid;
      const uname = isIncoming ? r.fromUsername : r.toUsername;
      const extra = friendDetailsMap[otherUid];
      map.set(uname.toLowerCase(), {
        id: r.id,
        uid: otherUid,
        friendUsername: uname,
        friendDisplayName: isIncoming ? r.fromDisplayName : r.toDisplayName,
        friendPhotoUrl: isIncoming ? r.fromPhotoUrl : r.toPhotoUrl,
        friendCity: isIncoming ? r.fromCity : r.toCity,
        whatsappNumber: extra?.whatsappNumber || '',
        personality: extra?.personality,
        status: 'connected',
      });
    }
    return Array.from(map.values());
  }, [friends, friendRequests, friendDetailsMap, profile.uid]);

  const activePhotosForGuide = activeGuideState
    ? hydratedMemories.filter((m) => m.planId === activeGuideState.plan.id)
    : [];

  useEffect(() => {
    if (authReady && !isAuthenticated && (activeTab === 'memory' || activeTab === 'profile')) {
      setActiveTab('ai');
    }
  }, [authReady, isAuthenticated, activeTab]);

  const visibleNavItems = isAuthenticated
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.key !== 'memory');

  return (
    <ErrorBoundary>
      <div className="relative min-h-screen text-[#1C1B18] flex flex-col">
        {/* Ambient sunlit mesh orbs refracted by glass surfaces */}
        <div className="glass-backdrop" aria-hidden="true">
          <div
            className="glass-orb -top-28 -left-24 h-[460px] w-[460px]"
            style={{ background: 'rgba(255, 174, 138, 0.45)' }}
          />
          <div
            className="glass-orb top-16 -right-28 h-[520px] w-[520px]"
            style={{ background: 'rgba(135, 214, 185, 0.42)' }}
          />
          <div
            className="glass-orb top-[46%] left-[12%] h-[420px] w-[420px]"
            style={{ background: 'rgba(255, 224, 152, 0.42)' }}
          />
          <div
            className="glass-orb bottom-0 right-[10%] h-[480px] w-[480px]"
            style={{ background: 'rgba(168, 198, 244, 0.38)' }}
          />
        </div>

        {/* One single floating frosted glass bar containing logo, tabs, and profile avatar */}
        <header className="sticky top-2.5 sm:top-4 z-40 px-2.5 sm:px-6 flex justify-center pointer-events-none">
          <nav
            aria-label="Primary navigation"
            className="pointer-events-auto glass-bar rounded-full border px-2 sm:px-3 py-1.5 flex items-center gap-1 sm:gap-2 max-w-full shadow-[0_10px_32px_rgba(28,27,24,0.08)]"
          >
            <button
              type="button"
              onClick={() => setActiveTab('ai')}
              className="flex items-center pl-2 pr-1.5 sm:px-3 py-1 rounded-full focus-visible:outline-[#E85D3F] whitespace-nowrap shrink-0"
            >
              <span className="font-display text-[11px] sm:text-sm md:text-base font-extrabold tracking-tight text-[#1C1B18]">
                SOCIALISE
              </span>
            </button>

            <span className="h-4 sm:h-5 w-px bg-[#1C1B18]/12 mx-0.5 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-0.5 sm:gap-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                      active
                        ? 'glass-pill-active text-[#1C1B18]'
                        : 'text-[#5C5951] hover:text-[#1C1B18]'
                    }`}
                  >
                    <Icon className="hidden sm:block h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="h-4 sm:h-5 w-px bg-[#1C1B18]/12 mx-0.5 shrink-0" aria-hidden="true" />

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                aria-label={
                  incomingRequestCount > 0
                    ? `Open profile (${incomingRequestCount} friend requests)`
                    : 'Open profile'
                }
                aria-current={activeTab === 'profile' ? 'page' : undefined}
                title={profile.displayName || 'Profile'}
                className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-full shrink-0 flex items-center justify-center transition-all ${
                  activeTab === 'profile'
                    ? 'border border-[#E85D3F]/80 ring-2 ring-[#E85D3F]/25 bg-[#FFF0EB]/85 text-[#E85D3F]'
                    : 'glass-pill text-[#1C1B18] hover:border-[#E85D3F]/60'
                }`}
              >
                <span className="h-full w-full rounded-full overflow-hidden flex items-center justify-center">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : profile.displayName ? (
                    <span className="text-xs font-bold">
                      {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                </span>
                {incomingRequestCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E85D3F] text-white text-[10px] font-bold flex items-center justify-center shadow-sm ring-2 ring-white/90">
                    {incomingRequestCount > 9 ? '9+' : incomingRequestCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E85D3F] px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-sm hover:bg-[#D44E32] transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>Sign in</span>
              </button>
            )}
          </nav>
        </header>

        {/* Main Workspace — unified width across all tabs */}
        <main className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-16 flex-1">
          {/* Keep Plan mounted so generated plans, quiz answers, and scroll stay intact across tabs */}
          <div className={activeTab === 'ai' ? 'block animate-fade-up' : 'hidden'}>
            <AiView
              profile={profile}
              coords={coords}
              isLocating={isLocating}
              preferences={preferences}
              friends={connectedFriendsForPlans}
              groups={groups}
              feedback={feedback}
              savedIds={savedIds}
              plans={plans}
              initialPrompt={aiLaunchPrompt}
              initialFilters={aiLaunchFilters}
              onChangeLocation={handleSelectLocation}
              onSelectExperience={(exp) => {
                registerExperienceIfNeeded(exp);
                setSelectedExperience(exp);
              }}
              onToggleSave={handleToggleSave}
              onQuickPlan={(exp) => {
                registerExperienceIfNeeded(exp);
                setPlanningExperience(exp);
              }}
              onStartNow={handleStartNowFromExperience}
              onStartPlan={handleStartPlan}
              onOpenFriendsProfile={() =>
                isAuthenticated ? setActiveTab('profile') : setShowAuthModal(true)
              }
              onConsumeInitialPrompt={() => {
                setAiLaunchPrompt(undefined);
                setAiLaunchFilters(undefined);
              }}
            />
          </div>

          {activeTab === 'home' && (
            <div className="animate-fade-up">
              <HomeView
                profile={profile}
                coords={coords}
                preferences={preferences}
                feedback={feedback}
                liveExperiences={rankedLive}
                liveLoading={liveLoading}
                liveStatusNote={liveStatusNote}
                liveProviderMode={liveProviderMode}
                sampleExperiences={rankedSamples}
                savedIds={savedIds}
                plans={plans}
                friends={connectedFriendsForPlans}
                groups={groups}
                onRefreshLive={() => discoverRealPlaces(profile.city, profile.neighbourhood, coords, true)}
                onSelectLocation={handleSelectLocation}
                onOpenAiWithPrompt={(p, filters) => {
                  setAiLaunchPrompt(p);
                  setAiLaunchFilters(filters);
                  setActiveTab('ai');
                }}
                onSelectExperience={(exp) => {
                  registerExperienceIfNeeded(exp);
                  setSelectedExperience(exp);
                }}
                onToggleSave={handleToggleSave}
                onQuickPlan={(exp) => {
                  registerExperienceIfNeeded(exp);
                  setPlanningExperience(exp);
                }}
                onStartNow={handleStartNowFromExperience}
                onStartPlan={handleStartPlan}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onNavigateTab={(tab) => {
                  if (!isAuthenticated && (tab === 'memory' || tab === 'profile')) {
                    setShowAuthModal(true);
                    return;
                  }
                  setActiveTab(tab);
                }}
              />
            </div>
          )}

          {isAuthenticated && activeTab === 'memory' && (
            <div className="animate-fade-up">
              <MemoryLaneView
                memories={hydratedMemories}
                defaultCity={profile.city}
                defaultNeighbourhood={profile.neighbourhood}
                defaultPrivacy={preferences.privacyDefault || 'private'}
                ownerId={profile.uid}
                onCreateMemory={handleCreateMemory}
                onUpdatePrivacy={handleUpdateMemoryPrivacy}
                onDeleteMemory={handleDeleteMemory}
              />
            </div>
          )}

          {isAuthenticated && activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              preferences={preferences}
              isAuthenticated={isAuthenticated}
              plans={plans}
              savedExperiences={savedExperiences}
              friends={connectedFriendsForPlans}
              friendRequests={friendRequests}
              groups={groups}
              xpLedger={xpLedger}
              achievements={achievements}
              personalityLoading={personalityLoading}
              personalityError={personalityError}
              groupPersonalityLoadingId={groupPersonalityLoadingId}
              onSignIn={() => setShowAuthModal(true)}
              onSignOut={handleSignOut}
              onDeleteAccount={handleDeleteAccount}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onUpdatePreferences={async (nextPrefs) => {
                setPreferences(nextPrefs);
                if (isAuthenticated && auth.currentUser) {
                  await savePreferences(auth.currentUser.uid, nextPrefs);
                }
              }}
              onUpdateWhatsapp={handleUpdateWhatsapp}
              onGeneratePersonality={() => handleGeneratePersonality()}
              onGenerateGroupPersonality={handleGenerateGroupPersonality}
              onSelectExperience={(exp) => {
                registerExperienceIfNeeded(exp);
                setSelectedExperience(exp);
              }}
              onStartPlan={handleStartPlan}
              onCompletePlan={(plan) => setCompletingPlan(plan)}
              onUpdatePlanStatus={handleUpdatePlanStatus}
              onDeletePlan={handleDeletePlan}
              onLookupFriend={handleLookupFriend}
              onSendFriendRequest={handleSendFriendRequest}
              onRespondFriendRequest={handleRespondFriendRequest}
              onRemoveFriendRequest={handleRemoveFriendRequest}
              onCreateGroup={handleCreateGroup}
              onPlanForGroup={(group) => {
                setAiLaunchPrompt(
                  `Design an outing for "${group.name}" within ${group.budgetLimit} matching ${group.sharedInterests.join(', ')}. ${group.dietaryNotes ? `Dietary: ${group.dietaryNotes}` : ''}`
                );
                setAiLaunchFilters({ budgetBand: group.budgetLimit, company: 'group', groupId: group.id });
                setActiveTab('ai');
              }}
              onPlanWithFriend={(friend) => {
                setAiLaunchPrompt(
                  `Plan an outing for me and ${friend.friendDisplayName.split(' ')[0]} that blends both our personalities.`
                );
                setAiLaunchFilters({ company: 'friend', friendIds: [friend.id] });
                setActiveTab('ai');
              }}
            />
          )}
        </main>

        {/* Modals & Active Guided Companion */}
        {selectedExperience && (
          <ExperienceDetailModal
            experience={selectedExperience}
            isSaved={savedIds.has(selectedExperience.id)}
            currentFeedback={feedback[selectedExperience.id]}
            onClose={() => setSelectedExperience(null)}
            onToggleSave={handleToggleSave}
            onMakePlan={(exp) => {
              setSelectedExperience(null);
              setPlanningExperience(exp);
            }}
            onStartNow={handleStartNowFromExperience}
            onFeedback={handleFeedback}
            onReport={handleReport}
          />
        )}

        {planningExperience && (
          <PlanComposerModal
            experience={planningExperience}
            friends={connectedFriendsForPlans}
            groups={groups}
            ownerId={profile.uid}
            onClose={() => setPlanningExperience(null)}
            onCreatePlan={handleCreatePlan}
          />
        )}

        {activeGuideState && (
          <ActiveExperienceView
            plan={activeGuideState.plan}
            experience={activeGuideState.experience}
            savedPhotos={activePhotosForGuide}
            onClose={() => setActiveGuideState(null)}
            onToggleCarryItem={handleToggleCarryInGuide}
            onAddCarryItem={handleAddCarryInGuide}
            onAutoSavePhoto={handleAutoSavePhoto}
            onFinishExperience={(plan) => {
              setActiveGuideState(null);
              setCompletingPlan(plan);
            }}
          />
        )}

        {completingPlan && (
          <CompletionModal
            plan={completingPlan}
            onClose={() => setCompletingPlan(null)}
            onConfirmComplete={handleConfirmComplete}
          />
        )}

        {showOnboarding && (
          <OnboardingModal
            initialPrefs={preferences}
            initialCity={profile.city}
            initialNeighbourhood={profile.neighbourhood}
            initialCoords={coords}
            initialWhatsapp={profile.whatsappNumber}
            onClose={() => setShowOnboarding(false)}
            onComplete={handleSaveOnboarding}
          />
        )}

        {showAuthModal && (
          <AuthModal
            onClose={() => setShowAuthModal(false)}
            onGoogleSignIn={handleGoogleSignIn}
          />
        )}

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-4 sm:right-6 z-50 rounded-full bg-[#1C1B18] px-5 py-2.5 text-xs font-semibold text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
