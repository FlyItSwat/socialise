import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  RotateCcw,
  ExternalLink,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import type {
  CompanyType,
  Experience,
  ExperienceEngineResponse,
  FeedbackType,
  FriendConnection,
  FriendGroup,
  MoodSelection,
  Plan,
  UserPreferences,
  UserProfile,
} from '../shared/types';
import { formatMoodSummary } from '../shared/moods';
import { ExperienceCard } from './ExperienceCard';
import { LocationPickerModal, type SelectedLocation } from './LocationPicker';
import { CompanyPickerModal } from './CompanyPickerModal';
import { WhatsAppInviteModal, type WhatsAppRecipient } from './WhatsAppInviteModal';
import { QuizCardFlow } from './QuizCardFlow';
import { PlanGeneratingView } from './PlanGeneratingView';
import type { PlannerLaunchFilters } from './HomeView';

interface AiViewProps {
  profile: UserProfile;
  coords: { lat: number | null; lng: number | null };
  isLocating?: boolean;
  preferences: UserPreferences;
  friends: FriendConnection[];
  groups: FriendGroup[];
  feedback: Record<string, FeedbackType>;
  savedIds: Set<string>;
  plans?: Plan[];
  initialPrompt?: string;
  initialFilters?: PlannerLaunchFilters;
  onChangeLocation?: (loc: SelectedLocation) => void;
  onSelectExperience: (exp: Experience) => void;
  onToggleSave: (exp: Experience) => void;
  onQuickPlan: (exp: Experience) => void;
  onStartNow: (exp: Experience) => void;
  onStartPlan?: (plan: Plan) => void;
  onOpenFriendsProfile: () => void;
  onConsumeInitialPrompt: () => void;
}

export const AiView: React.FC<AiViewProps> = ({
  profile,
  coords,
  isLocating = false,
  preferences,
  friends,
  groups,
  feedback,
  savedIds,
  plans = [],
  initialPrompt,
  initialFilters,
  onChangeLocation,
  onSelectExperience,
  onToggleSave,
  onQuickPlan,
  onStartNow,
  onStartPlan,
  onOpenFriendsProfile,
  onConsumeInitialPrompt,
}) => {
  const [prompt, setPrompt] = useState('');
  const [location, setLocation] = useState<SelectedLocation>({
    label:
      profile.neighbourhood &&
      profile.city &&
      profile.neighbourhood.toLowerCase() !== profile.city.toLowerCase()
        ? `${profile.neighbourhood}, ${profile.city}`
        : profile.city || profile.neighbourhood,
    city: profile.city,
    neighbourhood: profile.neighbourhood,
    lat: coords.lat,
    lng: coords.lng,
  });
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [quickAnswers, setQuickAnswers] = useState<Record<string, string>>({});
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const firstName = profile.displayName.split(' ')[0];

  useEffect(() => {
    const label =
      profile.neighbourhood &&
      profile.city &&
      profile.neighbourhood.toLowerCase() !== profile.city.toLowerCase()
        ? `${profile.neighbourhood}, ${profile.city}`
        : profile.city || profile.neighbourhood;
    setLocation({
      label,
      city: profile.city,
      neighbourhood: profile.neighbourhood,
      lat: coords.lat,
      lng: coords.lng,
    });
  }, [profile.city, profile.neighbourhood, coords.lat, coords.lng]);

  const [moodDetails, setMoodDetails] = useState<MoodSelection>({});
  const [budgetBand, setBudgetBand] = useState(preferences.budgetBand || '₹700–₹1,500');
  const [durationPref, setDurationPref] = useState(preferences.durationPref || '2–4 hours');
  const [company, setCompany] = useState<CompanyType>('solo');
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [companyPickerMode, setCompanyPickerMode] = useState<'friend' | 'group' | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ExperienceEngineResponse | null>(null);
  const [editingQuiz, setEditingQuiz] = useState(false);

  const selectedFriends = useMemo(
    () => friends.filter((f) => selectedFriendIds.includes(f.id)),
    [friends, selectedFriendIds]
  );

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || null,
    [groups, selectedGroupId]
  );

  const waRecipients = useMemo<WhatsAppRecipient[]>(() => {
    if (company === 'friend') {
      return selectedFriends.map((f) => ({
        id: f.id,
        displayName: f.friendDisplayName,
        username: f.friendUsername,
        photoUrl: f.friendPhotoUrl,
        whatsappNumber: f.whatsappNumber,
      }));
    }
    if (company === 'group' && selectedGroup) {
      return selectedGroup.memberUsernames
        .map((handle) => handle.replace(/^@/, '').toLowerCase())
        .map((clean) => friends.find((f) => f.friendUsername.toLowerCase() === clean))
        .filter((f): f is FriendConnection => Boolean(f))
        .map((f) => ({
          id: f.id,
          displayName: f.friendDisplayName,
          username: f.friendUsername,
          photoUrl: f.friendPhotoUrl,
          whatsappNumber: f.whatsappNumber,
        }));
    }
    return [];
  }, [company, selectedFriends, selectedGroup, friends]);

  const runEngine = async (overridePrompt?: string, overrideFilters?: PlannerLaunchFilters) => {
    const activeMoodDetails = overrideFilters?.moodDetails ?? moodDetails;
    const moodText = formatMoodSummary(activeMoodDetails) || overrideFilters?.mood || '';
    const extraPulse = Object.values(quickAnswers).join(', ');
    const basePrompt = (overridePrompt ?? prompt).trim() || moodText || 'Great nearby hangout';
    const activePrompt = extraPulse ? `${basePrompt} (${extraPulse})` : basePrompt;

    const activeCompany = overrideFilters?.company ?? company;
    const activeFriendIds = overrideFilters?.friendIds ?? selectedFriendIds;
    const activeGroupId = overrideFilters?.groupId ?? selectedGroupId;
    const activeFriends = friends.filter((f) => activeFriendIds.includes(f.id));
    const groupObj = groups.find((g) => g.id === activeGroupId);

    setLoading(true);
    setError('');
    setEditingQuiz(false);
    setQuickAnswers({});
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const response = await fetch('/api/engine/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activePrompt,
          city: location.city,
          neighbourhood: location.neighbourhood,
          ...(typeof location.lat === 'number' && typeof location.lng === 'number'
            ? { coordinates: { lat: location.lat, lng: location.lng } }
            : {}),
          mood: moodText || undefined,
          moodDetails: activeMoodDetails,
          budgetBand: overrideFilters?.budgetBand ?? budgetBand,
          durationPref: overrideFilters?.durationPref ?? durationPref,
          company: activeCompany,
          preferences: {
            interests: preferences.interests,
            outingStyles: preferences.outingStyles,
            dietary: preferences.dietary,
            noveltyPref: preferences.noveltyPref,
            travelRadiusKm: preferences.travelRadiusKm,
            cuisines: preferences.cuisines,
          },
          feedbackSummary: feedback,
          ...(profile.personality ? { userPersonality: profile.personality } : {}),
          ...(activeCompany === 'friend' && activeFriends.length > 0
            ? {
                friendPersonalities: activeFriends.map((f) => ({
                  displayName: f.friendDisplayName,
                  username: f.friendUsername,
                  ...(f.personality ? { personality: f.personality } : {}),
                })),
              }
            : {}),
          ...(activeCompany === 'group' && groupObj
            ? {
                groupContext: {
                  name: groupObj.name,
                  members: groupObj.memberUsernames,
                  sharedInterests: groupObj.sharedInterests,
                  budgetLimit: groupObj.budgetLimit,
                  dietaryNotes: groupObj.dietaryNotes,
                  ...(groupObj.personality ? { personality: groupObj.personality } : {}),
                },
              }
            : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || 'Could not build outings right now.');
        return;
      }
      setResult(data as ExperienceEngineResponse);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch {
      setError('Network error. Try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
      if (initialFilters?.moodDetails) setMoodDetails(initialFilters.moodDetails);
      if (initialFilters?.budgetBand) setBudgetBand(initialFilters.budgetBand);
      if (initialFilters?.durationPref) setDurationPref(initialFilters.durationPref);
      if (initialFilters?.company) setCompany(initialFilters.company);
      if (initialFilters?.friendIds) setSelectedFriendIds(initialFilters.friendIds);
      if (initialFilters?.groupId) setSelectedGroupId(initialFilters.groupId);
      runEngine(initialPrompt, initialFilters);
      onConsumeInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const inviteDefaultMessage = result?.recommendations[0]
    ? `Hey! Want to check out "${result.recommendations[0].locations[0]?.name || result.recommendations[0].title}" in ${location.label}?`
    : `Hey! Want to make a plan in ${location.label} soon?`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1B18] tracking-tight leading-tight">
          {loading
            ? 'Crafting your outings'
            : result
              ? 'Your outings'
              : firstName && firstName !== 'Explorer'
                ? `Where to, ${firstName}?`
                : 'Where to today?'}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {!loading && result && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingQuiz(true);
                  setResult(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-white/85"
              >
                Edit quiz
              </button>
              {waRecipients.length > 0 && (
                <button
                  type="button"
                  onClick={() => setWaModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </button>
              )}
              <button
                type="button"
                onClick={() => runEngine()}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-white/85"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Remix
              </button>
            </>
          )}

          {!result &&
            !loading &&
            (profile.personality ||
              (company === 'friend' && selectedFriends.length > 0) ||
              (company === 'group' && selectedGroup)) && (
              <div className="glass-subcard rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#42403A] inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#E85D3F] shrink-0" />
                <span>
                  {company === 'group' && selectedGroup
                    ? selectedGroup.name
                    : [
                        'You',
                        ...(company === 'friend'
                          ? selectedFriends.map((f) => f.friendDisplayName.split(' ')[0])
                          : []),
                      ].join(' + ')}
                </span>
              </div>
            )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-700 animate-fade-up">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* One prominent view at a time: Quiz OR Loading OR Results */}
      {!loading && !result && (
        <QuizCardFlow
          variant="full"
          moodDetails={moodDetails}
          onChangeMoodDetails={setMoodDetails}
          company={company}
          onSelectCompany={(nextCompany, openPicker) => {
            setCompany(nextCompany);
            if (openPicker && (nextCompany === 'friend' || nextCompany === 'group')) {
              setCompanyPickerMode(nextCompany);
            }
          }}
          companySummaryLabel={
            company === 'friend'
              ? selectedFriends.length > 0
                ? selectedFriends.map((f) => f.friendDisplayName.split(' ')[0]).join(', ')
                : null
              : company === 'group'
                ? selectedGroup?.name || null
                : null
          }
          budgetBand={budgetBand}
          onChangeBudget={setBudgetBand}
          durationPref={durationPref}
          onChangeDuration={setDurationPref}
          locationLabel={location.label}
          isLocating={isLocating}
          onOpenLocationPicker={() => setShowLocationPicker(true)}
          extraNote={prompt}
          onChangeExtraNote={setPrompt}
          onSubmitQuiz={() => runEngine()}
          submitLabel="Build outings"
          submitting={loading}
          initialAtSummary={editingQuiz}
        />
      )}

      {loading && (
        <PlanGeneratingView
          locationLabel={location.label}
          answers={quickAnswers}
          onAnswer={(id, value) => setQuickAnswers((prev) => ({ ...prev, [id]: value }))}
        />
      )}

      {result && !loading && (
        <div ref={resultsRef} className="space-y-6 animate-fade-up scroll-mt-24">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {result.recommendations.map((exp) => (
              <ExperienceCard
                key={exp.id}
                experience={exp}
                isSaved={savedIds.has(exp.id)}
                onSelect={onSelectExperience}
                onToggleSave={onToggleSave}
                onQuickPlan={onQuickPlan}
                onStartNow={onStartNow}
              />
            ))}
          </div>

          {result.groundedCitations.length > 0 && (
            <div className="card-soft rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-[#1C1B18]">Maps</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {result.groundedCitations.map((c) =>
                  c.url ? (
                    <a
                      key={c.url}
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6E52] hover:underline"
                    >
                      {c.label.slice(0, 42)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {showLocationPicker && (
        <LocationPickerModal
          currentLabel={location.label}
          onSelect={(loc) => {
            setLocation(loc);
            onChangeLocation?.(loc);
          }}
          onClose={() => setShowLocationPicker(false)}
        />
      )}

      {companyPickerMode && (
        <CompanyPickerModal
          mode={companyPickerMode}
          friends={friends}
          groups={groups}
          selectedFriendIds={selectedFriendIds}
          selectedGroupId={selectedGroupId}
          onConfirmFriends={(ids) => {
            setSelectedFriendIds(ids);
            setCompany('friend');
          }}
          onConfirmGroup={(gid) => {
            setSelectedGroupId(gid);
            setCompany('group');
          }}
          onOpenFriendsProfile={onOpenFriendsProfile}
          onMessageSelection={() => {
            setCompanyPickerMode(null);
            setWaModalOpen(true);
          }}
          onClose={() => setCompanyPickerMode(null)}
        />
      )}

      {waModalOpen && (
        <WhatsAppInviteModal
          title={
            company === 'group' && selectedGroup
              ? selectedGroup.name
              : selectedFriends.map((f) => f.friendDisplayName.split(' ')[0]).join(', ') || 'Friends'
          }
          recipients={waRecipients}
          defaultMessage={inviteDefaultMessage}
          onClose={() => setWaModalOpen(false)}
        />
      )}
    </div>
  );
};
