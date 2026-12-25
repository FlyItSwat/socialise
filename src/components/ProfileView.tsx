import React, { useEffect, useState } from 'react';
import {
  LogOut,
  LogIn,
  Sliders,
  CheckCircle2,
  Share2,
  Sparkles,
  Trash2,
  Award,
  UserPlus,
  Users,
  Play,
  Search,
  Copy,
  Check,
  X,
  UserCheck,
  Loader2,
  MapPin,
  MessageCircle,
  ChevronDown,
} from 'lucide-react';
import type {
  Experience,
  FriendConnection,
  FriendGroup,
  FriendRequestRecord,
  Plan,
  PublicUserProfile,
  UserAchievement,
  UserPreferences,
  UserProfile,
  XpLedgerEntry,
} from '../shared/types';
import { BUDGET_OPTIONS } from '../shared/sampleData';
import { PersonalityCard } from './PersonalityCard';
import { UpcomingCalendar } from './UpcomingCalendar';
import { WhatsAppInviteModal, type WhatsAppRecipient } from './WhatsAppInviteModal';

interface ProfileViewProps {
  profile: UserProfile;
  preferences: UserPreferences;
  isAuthenticated: boolean;
  plans: Plan[];
  savedExperiences: Experience[];
  friends: FriendConnection[];
  friendRequests: FriendRequestRecord[];
  groups: FriendGroup[];
  xpLedger: XpLedgerEntry[];
  achievements: UserAchievement[];
  personalityLoading?: boolean;
  personalityError?: string;
  groupPersonalityLoadingId?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
  onOpenOnboarding: () => void;
  onUpdatePreferences: (prefs: UserPreferences) => void;
  onUpdateWhatsapp: (whatsappNumber: string) => Promise<void>;
  onGeneratePersonality: () => Promise<void>;
  onGenerateGroupPersonality: (group: FriendGroup) => Promise<void>;
  onSelectExperience: (exp: Experience) => void;
  onStartPlan: (plan: Plan) => void;
  onCompletePlan: (plan: Plan) => void;
  onUpdatePlanStatus: (planId: string, status: Plan['status']) => void;
  onDeletePlan: (planId: string) => void;
  onLookupFriend: (username: string) => Promise<PublicUserProfile | null>;
  onSendFriendRequest: (target: PublicUserProfile) => Promise<void>;
  onRespondFriendRequest: (requestId: string, action: 'accepted' | 'declined') => Promise<void>;
  onRemoveFriendRequest: (requestId: string) => Promise<void>;
  onCreateGroup: (group: FriendGroup) => void;
  onPlanForGroup: (group: FriendGroup) => void;
  onPlanWithFriend: (friend: FriendConnection) => void;
}

const AvatarCircle: React.FC<{ name: string; photoUrl?: string; size?: 'sm' | 'md' }> = ({
  name,
  photoUrl,
  size = 'md',
}) => {
  const dim = size === 'sm' ? 'h-10 w-10 text-sm' : 'h-12 w-12 text-base';
  return (
    <div
      className={`${dim} rounded-full bg-[#FFF0EB] border border-white/80 flex items-center justify-center font-bold text-[#E85D3F] shrink-0 overflow-hidden shadow-sm`}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        (name || '?').slice(0, 1).toUpperCase()
      )}
    </div>
  );
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  preferences,
  isAuthenticated,
  plans,
  savedExperiences,
  friends,
  friendRequests,
  groups,
  xpLedger,
  achievements,
  personalityLoading = false,
  personalityError,
  groupPersonalityLoadingId = null,
  onSignIn,
  onSignOut,
  onDeleteAccount,
  onOpenOnboarding,
  onUpdatePreferences,
  onUpdateWhatsapp,
  onGeneratePersonality,
  onGenerateGroupPersonality,
  onSelectExperience,
  onStartPlan,
  onCompletePlan,
  onUpdatePlanStatus,
  onDeletePlan,
  onLookupFriend,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriendRequest,
  onCreateGroup,
  onPlanForGroup,
  onPlanWithFriend,
}) => {
  const [section, setSection] = useState<'plans' | 'friends' | 'rewards' | 'saved' | 'settings'>('plans');
  const [searchHandle, setSearchHandle] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [foundProfile, setFoundProfile] = useState<PublicUserProfile | null>(null);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);

  const [waDraft, setWaDraft] = useState(profile.whatsappNumber || '');
  useEffect(() => {
    setWaDraft(profile.whatsappNumber || '');
  }, [profile.whatsappNumber]);
  const [savingWa, setSavingWa] = useState(false);
  const [waModalData, setWaModalData] = useState<{
    title: string;
    recipients: WhatsAppRecipient[];
    defaultMessage?: string;
  } | null>(null);

  const [groupName, setGroupName] = useState('');
  const [groupBudget, setGroupBudget] = useState('₹700–₹1,500');
  const [groupDietary, setGroupDietary] = useState('');
  const [groupMemberPick, setGroupMemberPick] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Split cross-user friend requests cleanly
  const incomingRequests = friendRequests.filter(
    (r) => r.status === 'pending' && r.toUid === profile.uid
  );
  const sentRequests = friendRequests.filter(
    (r) => r.status === 'pending' && r.fromUid === profile.uid
  );
  const acceptedRequestFriends = friendRequests
    .filter((r) => r.status === 'accepted')
    .map((r) => {
      const otherIsSender = r.toUid === profile.uid;
      const uid = otherIsSender ? r.fromUid : r.toUid;
      const username = otherIsSender ? r.fromUsername : r.toUsername;
      const enriched = friends.find(
        (f) => f.uid === uid || f.friendUsername.toLowerCase() === username.toLowerCase()
      );
      return {
        requestId: r.id,
        uid,
        username,
        displayName: otherIsSender ? r.fromDisplayName : r.toDisplayName,
        photoUrl: otherIsSender ? r.fromPhotoUrl : r.toPhotoUrl,
        city: otherIsSender ? r.fromCity : r.toCity,
        whatsappNumber: enriched?.whatsappNumber,
        personality: enriched?.personality,
      };
    });

  const handleCopyHandle = async () => {
    try {
      await navigator.clipboard.writeText(`@${profile.username}`);
      setCopiedHandle(true);
      setTimeout(() => setCopiedHandle(false), 1800);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchHandle.replace(/^@/, '').toLowerCase().trim();
    setLookupError('');
    setFoundProfile(null);

    if (cleaned.length < 2) {
      setLookupError('Enter a username (at least 2 characters).');
      return;
    }
    if (cleaned === profile.username.toLowerCase()) {
      setLookupError('That’s your own username.');
      return;
    }
    if (!isAuthenticated) {
      setLookupError('Sign in with Google to find friends and send requests.');
      return;
    }

    setSearching(true);
    try {
      const result = await onLookupFriend(cleaned);
      if (!result) {
        setLookupError(`No profile found for @${cleaned}. Double-check the exact username.`);
      } else if (result.uid === profile.uid) {
        setLookupError('That’s your own profile.');
      } else {
        setFoundProfile(result);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (target: PublicUserProfile) => {
    setSendingTo(target.uid);
    try {
      await onSendFriendRequest(target);
      setFoundProfile(null);
      setSearchHandle('');
    } finally {
      setSendingTo(null);
    }
  };

  const handleGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    const chosenHandles =
      groupMemberPick.length > 0
        ? groupMemberPick
        : [
            ...acceptedRequestFriends.map((f) => `@${f.username}`),
            ...friends.map((f) => `@${f.friendUsername}`),
          ];
    onCreateGroup({
      id: `grp-${Date.now()}`,
      name: groupName.trim(),
      description: 'Private friend group.',
      memberUsernames: Array.from(new Set(chosenHandles)).slice(0, 12),
      sharedInterests: preferences.interests.slice(0, 4),
      budgetLimit: groupBudget,
      dietaryNotes: groupDietary.trim(),
    });
    setGroupName('');
    setGroupDietary('');
    setGroupMemberPick([]);
  };

  const existingRelationStatus = (targetUid: string): 'connected' | 'sent' | 'incoming' | null => {
    if (acceptedRequestFriends.some((f) => f.uid === targetUid)) return 'connected';
    if (sentRequests.some((r) => r.toUid === targetUid)) return 'sent';
    if (incomingRequests.some((r) => r.fromUid === targetUid)) return 'incoming';
    return null;
  };

  const completedCount = plans.filter((p) => p.status === 'completed').length;
  const totalConnected = acceptedRequestFriends.length + (isAuthenticated ? 0 : friends.length);

  return (
    <div className="space-y-6">
      {/* Calm Profile Summary Card */}
      <section className="card-soft rounded-[2rem] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <AvatarCircle name={profile.displayName} photoUrl={profile.photoUrl} />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1C1B18] truncate">
              {profile.displayName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#5C5951]">
              <button
                type="button"
                onClick={handleCopyHandle}
                className="inline-flex items-center gap-1 font-semibold text-[#1C1B18] hover:text-[#E85D3F] transition-colors"
                title="Copy username"
              >
                @{profile.username}
                {copiedHandle ? (
                  <Check className="h-3 w-3 text-[#1F6E52]" />
                ) : (
                  <Copy className="h-3 w-3 opacity-60" />
                )}
              </button>
              <span aria-hidden="true">·</span>
              <span>{profile.city}</span>
              {!isAuthenticated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Guest</span>
                </>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#1C1B18] tabular-nums">
              <span className="text-[#E85D3F]">{profile.xpTotal} XP</span>
              <span aria-hidden="true" className="text-[#D4CFC4]">·</span>
              <span>{completedCount} completed</span>
              <span aria-hidden="true" className="text-[#D4CFC4]">·</span>
              <span>{totalConnected} {totalConnected === 1 ? 'friend' : 'friends'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex items-center gap-1.5 rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-white/80"
          >
            <Sliders className="h-3.5 w-3.5" />
            Tastes
          </button>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#5C5951] hover:text-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E85D3F] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(232,93,63,0.28)] hover:bg-[#D44E32]"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in with Google
            </button>
          )}
        </div>
      </section>

      {/* Detailed AI Personality Portrait */}
      <PersonalityCard
        title="Your Outing Personality"
        personality={profile.personality}
        loading={personalityLoading}
        error={personalityError}
        emptyHint="Automatically built from your Tune Tastes answers, saved spots, completed plans, and memories."
      />

      {/* Mobile-friendly Glass Tab Switcher */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
        {(
          [
            { id: 'plans', label: `Plans (${plans.length})` },
            {
              id: 'friends',
              label: 'Friends',
              badge: incomingRequests.length,
            },
            { id: 'saved', label: `Saved (${savedExperiences.length})` },
            { id: 'rewards', label: 'Badges' },
            { id: 'settings', label: 'Settings' },
          ] as Array<{ id: typeof section; label: string; badge?: number }>
        ).map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all ${
                active
                  ? 'bg-[#1C1B18]/90 text-white shadow-sm'
                  : 'glass-pill text-[#5C5951] hover:text-[#1C1B18]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && tab.badge > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E85D3F] px-1 text-[10px] font-bold text-white tabular-nums">
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* PLANS */}
      {section === 'plans' && (
        <div className="space-y-6">
          <UpcomingCalendar plans={plans} onStartPlan={onStartPlan} />

          <div className="space-y-4">
          {plans.length === 0 ? (
            <p className="text-sm text-[#5C5951] card-soft rounded-3xl p-8 text-center">
              No plans yet. Pick any spot on Discover and tap Plan this.
            </p>
          ) : (
            plans.map((plan) => {
              const waUrl = `https://wa.me/?text=${encodeURIComponent(
                `SOCIALISE plan: ${plan.title} on ${plan.date} at ${plan.time} (${plan.neighbourhood}).`
              )}`;
              return (
                <article
                  key={plan.id}
                  className="card-soft rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-[#5C5951] tabular-nums">
                      <span
                        className={
                          plan.status === 'completed'
                            ? 'text-[#1F6E52] font-semibold'
                            : 'text-[#E85D3F] font-semibold capitalize'
                        }
                      >
                        {plan.status}
                      </span>
                      <span>·</span>
                      <span>{plan.date} at {plan.time}</span>
                      <span>·</span>
                      <span>{plan.neighbourhood}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#1C1B18]">{plan.title}</h3>
                    <p className="text-xs text-[#5C5951]">
                      {plan.companyType === 'solo'
                        ? 'Solo outing'
                        : plan.participants.length > 0
                          ? `With ${plan.participants.join(', ')}`
                          : `Company: ${plan.companyType}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {plan.status !== 'completed' && plan.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => onStartPlan(plan)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1F6E52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175841]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Start
                      </button>
                    )}
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full glass-pill px-3.5 py-2 text-xs font-medium text-[#1C1B18]"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </a>
                    {plan.status !== 'completed' && plan.status !== 'cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onCompletePlan(plan)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0EB]/85 px-3.5 py-2 text-xs font-semibold text-[#E85D3F] hover:bg-[#E85D3F] hover:text-white transition-colors"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdatePlanStatus(plan.id, 'cancelled')}
                          className="rounded-full glass-pill px-3 py-2 text-xs text-[#5C5951]"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeletePlan(plan.id)}
                      aria-label={`Delete plan ${plan.title}`}
                      className="p-2 rounded-full text-[#5C5951] hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })
          )}
          </div>
        </div>
      )}

      {/* PROFILE-BASED FRIENDS & REQUESTS */}
      {section === 'friends' && (
        <div className="space-y-6">
          {/* Find Friend by Profile Username */}
          <div className="card-soft rounded-[2rem] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#E85D3F]" />
                <h2 className="text-lg font-bold text-[#1C1B18]">Find a friend</h2>
              </div>
              <button
                type="button"
                onClick={handleCopyHandle}
                className="inline-flex items-center gap-1.5 rounded-full glass-pill px-3 py-1 text-[11px] font-semibold text-[#1C1B18]"
              >
                {copiedHandle ? <Check className="h-3 w-3 text-[#1F6E52]" /> : <Copy className="h-3 w-3" />}
                {copiedHandle ? 'Copied' : `Your @${profile.username}`}
              </button>
            </div>

            <form onSubmit={handleLookupSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 z-10 h-4 w-4 text-[#7B776D]" />
                <input
                  type="text"
                  value={searchHandle}
                  onChange={(e) => {
                    setSearchHandle(e.target.value);
                    setLookupError('');
                  }}
                  placeholder="Enter exact @username..."
                  className="w-full rounded-full glass-input pl-10 pr-4 py-3 text-sm text-[#1C1B18] placeholder-[#7B776D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#E85D3F] px-6 py-3 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(232,93,63,0.28)] hover:bg-[#D44E32] disabled:opacity-60 whitespace-nowrap"
              >
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search profile'}
              </button>
            </form>

            {lookupError && (
              <p className="text-xs text-[#5C5951] bg-white/45 border border-white/70 rounded-2xl px-4 py-2.5">
                {lookupError}
              </p>
            )}

            {!isAuthenticated && !lookupError && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl glass-subcard p-4">
                <p className="text-xs text-[#5C5951]">
                  Sign in with Google to search real profiles and send friend requests.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-full bg-[#E85D3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D44E32] whitespace-nowrap"
                >
                  Sign in
                </button>
              </div>
            )}

            {/* Found Profile Preview Card */}
            {foundProfile && (
              <div className="glass-subcard rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <AvatarCircle
                    name={foundProfile.displayName}
                    photoUrl={foundProfile.photoUrl}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1C1B18] truncate">
                      {foundProfile.displayName}
                    </p>
                    <p className="text-xs text-[#5C5951] flex flex-wrap items-center gap-1.5">
                      <span>@{foundProfile.username}</span>
                      {foundProfile.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="h-3 w-3 text-[#1F6E52]" />
                            {foundProfile.city}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {(() => {
                  const status = existingRelationStatus(foundProfile.uid);
                  if (status === 'connected') {
                    return (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F4EF] px-3.5 py-2 text-xs font-semibold text-[#1F6E52]">
                        <UserCheck className="h-3.5 w-3.5" />
                        Friends
                      </span>
                    );
                  }
                  if (status === 'sent') {
                    return (
                      <span className="rounded-full glass-pill px-3.5 py-2 text-xs font-semibold text-[#5C5951]">
                        Request sent
                      </span>
                    );
                  }
                  if (status === 'incoming') {
                    return (
                      <span className="rounded-full bg-[#FFF0EB] px-3.5 py-2 text-xs font-semibold text-[#E85D3F]">
                        Sent you a request
                      </span>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => handleSendRequest(foundProfile)}
                      disabled={sendingTo === foundProfile.uid}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1F6E52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175841] disabled:opacity-60 whitespace-nowrap"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {sendingTo === foundProfile.uid ? 'Sending...' : 'Send request'}
                    </button>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Incoming Requests */}
          {incomingRequests.length > 0 && (
            <div className="card-soft rounded-[2rem] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1C1B18]">
                Incoming requests ({incomingRequests.length})
              </h2>
              <div className="space-y-3">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="glass-subcard rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarCircle
                        name={req.fromDisplayName}
                        photoUrl={req.fromPhotoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C1B18] truncate">
                          {req.fromDisplayName}
                        </p>
                        <p className="text-xs text-[#5C5951] truncate">
                          @{req.fromUsername}
                          {req.fromCity ? ` · ${req.fromCity}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRespondFriendRequest(req.id, 'accepted')}
                        className="inline-flex items-center gap-1 rounded-full bg-[#1F6E52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175841]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondFriendRequest(req.id, 'declined')}
                        className="inline-flex items-center gap-1 rounded-full glass-pill px-3.5 py-2 text-xs font-semibold text-[#5C5951] hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sent Requests */}
          {sentRequests.length > 0 && (
            <div className="card-soft rounded-[2rem] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1C1B18]">
                Sent requests ({sentRequests.length})
              </h2>
              <div className="space-y-3">
                {sentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="glass-subcard rounded-2xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarCircle
                        name={req.toDisplayName}
                        photoUrl={req.toPhotoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C1B18] truncate">
                          {req.toDisplayName}
                        </p>
                        <p className="text-xs text-[#5C5951] truncate">
                          @{req.toUsername} · Pending
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveFriendRequest(req.id)}
                      className="rounded-full glass-pill px-3.5 py-1.5 text-xs font-semibold text-[#5C5951] hover:text-red-600 shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Connected Friends + Groups */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card-soft rounded-[2rem] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#1C1B18]">
                Connected friends ({totalConnected})
              </h2>
              {totalConnected === 0 ? (
                <p className="text-xs text-[#5C5951]">
                  Once someone accepts your request, their profile shows up here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {acceptedRequestFriends.map((f) => {
                    const fConn: FriendConnection = {
                      id: f.requestId,
                      uid: f.uid,
                      friendUsername: f.username,
                      friendDisplayName: f.displayName,
                      friendPhotoUrl: f.photoUrl,
                      friendCity: f.city,
                      whatsappNumber: f.whatsappNumber,
                      personality: f.personality,
                      status: 'connected',
                    };
                    return (
                      <div
                        key={f.requestId}
                        className="glass-subcard rounded-2xl p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarCircle name={f.displayName} photoUrl={f.photoUrl} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#1C1B18] truncate">
                                {f.displayName}
                              </p>
                              <p className="text-xs text-[#5C5951] truncate">
                                @{f.username}
                                {f.city ? ` · ${f.city}` : ''}
                              </p>
                              {f.personality && (
                                <p className="text-[11px] font-semibold text-[#1F6E52] truncate mt-0.5">
                                  {f.personality.archetype}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveFriendRequest(f.requestId)}
                            className="rounded-full glass-pill px-3 py-1 text-[11px] font-medium text-[#5C5951] hover:text-red-600 shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onPlanWithFriend(fConn)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EB] px-3 py-1.5 text-[11px] font-semibold text-[#E85D3F]"
                          >
                            <Sparkles className="h-3 w-3" />
                            Plan together
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWaModalData({
                                title: f.displayName.split(' ')[0],
                                recipients: [
                                  {
                                    id: f.uid,
                                    displayName: f.displayName,
                                    username: f.username,
                                    photoUrl: f.photoUrl,
                                    whatsappNumber: f.whatsappNumber,
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#25D366]/15 border border-[#25D366]/35 px-3 py-1.5 text-[11px] font-semibold text-[#128C4A]"
                          >
                            <MessageCircle className="h-3 w-3" />
                            {f.whatsappNumber ? 'WhatsApp' : 'Invite'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {!isAuthenticated &&
                    friends.map((f) => (
                      <div
                        key={f.id}
                        className="glass-subcard rounded-2xl p-3.5 space-y-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarCircle name={f.friendDisplayName} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#1C1B18] truncate">
                              {f.friendDisplayName}
                            </p>
                            <p className="text-xs text-[#5C5951] truncate">
                              @{f.friendUsername} · Sample
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onPlanWithFriend(f)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EB] px-3 py-1.5 text-[11px] font-semibold text-[#E85D3F]"
                          >
                            <Sparkles className="h-3 w-3" />
                            Plan together
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWaModalData({
                                title: f.friendDisplayName,
                                recipients: [
                                  {
                                    id: f.id,
                                    displayName: f.friendDisplayName,
                                    username: f.friendUsername,
                                    whatsappNumber: f.whatsappNumber,
                                  },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#25D366]/15 border border-[#25D366]/35 px-3 py-1.5 text-[11px] font-semibold text-[#128C4A]"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="card-soft rounded-[2rem] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#E85D3F]" />
                <h2 className="text-base font-bold text-[#1C1B18]">Friend groups</h2>
              </div>
              <form onSubmit={handleGroupSubmit} className="space-y-2.5">
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group name (e.g. Weekend Coffee Crew)"
                  className="w-full rounded-xl glass-input px-3.5 py-2.5 text-xs text-[#1C1B18] focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <select
                      value={groupBudget}
                      onChange={(e) => setGroupBudget(e.target.value)}
                      className="w-full appearance-none rounded-xl glass-input pl-3 pr-8 py-2 text-xs text-[#1C1B18]"
                    >
                      {BUDGET_OPTIONS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7B776D]" />
                  </div>
                  <input
                    type="text"
                    value={groupDietary}
                    onChange={(e) => setGroupDietary(e.target.value)}
                    placeholder="Dietary note (optional)"
                    className="w-full rounded-xl glass-input px-3 py-2 text-xs text-[#1C1B18]"
                  />
                </div>
                {friends.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-medium text-[#5C5951]">Pick members</p>
                    <div className="flex flex-wrap gap-1.5">
                      {friends.map((f) => {
                        const handle = `@${f.friendUsername}`;
                        const active = groupMemberPick.includes(handle);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              setGroupMemberPick((prev) =>
                                active ? prev.filter((x) => x !== handle) : [...prev, handle]
                              )
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                              active ? 'bg-[#1C1B18] text-white' : 'glass-pill text-[#5C5951]'
                            }`}
                          >
                            {f.friendDisplayName.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <button
                  type="submit"
                  className="rounded-full bg-[#E85D3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D44E32]"
                >
                  Create group
                </button>
              </form>

              <div className="space-y-3">
                {groups.map((g) => {
                  const groupRecipients: WhatsAppRecipient[] = g.memberUsernames
                    .map((h) => h.replace(/^@/, '').toLowerCase())
                    .map((uname) =>
                      friends.find((f) => f.friendUsername.toLowerCase() === uname)
                    )
                    .filter((f): f is FriendConnection => Boolean(f))
                    .map((f) => ({
                      id: f.id,
                      displayName: f.friendDisplayName,
                      username: f.friendUsername,
                      photoUrl: f.friendPhotoUrl,
                      whatsappNumber: f.whatsappNumber,
                    }));

                  return (
                    <div key={g.id} className="glass-subcard rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#1C1B18]">{g.name}</h3>
                          <p className="text-xs text-[#5C5951]">
                            {g.budgetLimit} · {g.memberUsernames.length > 0 ? g.memberUsernames.join(', ') : 'Just you'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setWaModalData({
                                title: g.name,
                                recipients: groupRecipients,
                                defaultMessage: `Hey ${g.name}! Who is free for a meal or hangout together soon?`,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#25D366]/15 border border-[#25D366]/35 px-3 py-1.5 text-[11px] font-semibold text-[#128C4A]"
                          >
                            <MessageCircle className="h-3 w-3" />
                            Message
                          </button>
                          <button
                            type="button"
                            onClick={() => onPlanForGroup(g)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#FFF0EB] px-3 py-1.5 text-[11px] font-semibold text-[#E85D3F]"
                          >
                            <Sparkles className="h-3 w-3" />
                            Plan
                          </button>
                        </div>
                      </div>

                      <PersonalityCard
                        title="Group Personality"
                        personality={g.personality}
                        loading={groupPersonalityLoadingId === g.id}
                        compact
                        emptyHint="Automatically built from the group’s shared interests, budget, and tastes."
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SAVED */}
      {section === 'saved' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {savedExperiences.length === 0 ? (
            <p className="md:col-span-2 text-sm text-[#5C5951] card-soft rounded-3xl p-8 text-center">
              You haven&apos;t saved any places yet.
            </p>
          ) : (
            savedExperiences.map((exp) => (
              <button
                key={exp.id}
                type="button"
                onClick={() => onSelectExperience(exp)}
                className="text-left card-soft card-soft-hover rounded-2xl p-5"
              >
                <p className="text-xs font-medium text-[#5C5951] tabular-nums">
                  {exp.neighbourhood} · {exp.durationLabel} · {exp.budgetLabel}
                </p>
                <h3 className="mt-1 text-base font-bold text-[#1C1B18]">{exp.title}</h3>
              </button>
            ))
          )}
        </div>
      )}

      {/* REWARDS & XP */}
      {section === 'rewards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card-soft rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#E85D3F]" />
              <h2 className="text-lg font-bold text-[#1C1B18]">Milestones</h2>
            </div>
            {achievements.length === 0 ? (
              <p className="text-xs text-[#5C5951]">
                Finish your first outing or snap a memory to unlock milestones.
              </p>
            ) : (
              <ul className="space-y-3">
                {achievements.map((a) => (
                  <li key={a.id} className="glass-subcard rounded-2xl p-4">
                    <p className="text-sm font-bold text-[#E85D3F]">{a.title}</p>
                    <p className="text-xs text-[#5C5951] mt-0.5">{a.description}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card-soft rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1C1B18]">Activity history</h2>
            {xpLedger.length === 0 ? (
              <p className="text-xs text-[#5C5951]">No completed outings recorded yet.</p>
            ) : (
              <ul className="divide-y divide-white/50">
                {xpLedger.map((entry) => (
                  <li key={entry.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1B18] truncate">{entry.reason}</p>
                      <p className="text-[11px] text-[#5C5951] capitalize">
                        {entry.proofStatus.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#1F6E52] tabular-nums shrink-0">
                      +{entry.xpDelta} XP
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {section === 'settings' && (
        <div className="card-soft rounded-3xl p-6 space-y-6 max-w-2xl">
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-[#1C1B18]">WhatsApp (friends only)</h2>
            <p className="text-xs text-[#5C5951]">
              Only accepted friends can access your WhatsApp number so you can send a quick meal, call, or outing message in one tap.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingWa(true);
                try {
                  await onUpdateWhatsapp(waDraft.trim());
                } finally {
                  setSavingWa(false);
                }
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="tel"
                value={waDraft}
                onChange={(e) => setWaDraft(e.target.value)}
                placeholder="+91 98765 43210"
                className="flex-1 rounded-full glass-input px-4 py-2.5 text-sm text-[#1C1B18] placeholder-[#7B776D] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingWa}
                className="rounded-full bg-[#16A34A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-60 whitespace-nowrap"
              >
                {savingWa ? 'Saving...' : 'Save WhatsApp'}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-white/60 space-y-3">
            <h2 className="text-lg font-bold text-[#1C1B18]">Reminders</h2>
            {(
              [
                { key: 'invites', label: 'Friend & plan invitations' },
                { key: 'planChanges', label: 'Schedule updates' },
                { key: 'reminders', label: 'Upcoming outing reminders' },
                { key: 'memoryPrompts', label: 'Photo prompts during outings' },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-3 py-1.5 text-sm text-[#1C1B18] cursor-pointer">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={preferences.notifications[item.key]}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      notifications: {
                        ...preferences.notifications,
                        [item.key]: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 shrink-0 accent-[#E85D3F]"
                />
              </label>
            ))}
          </div>

          <div className="pt-4 border-t border-white/60 space-y-3">
            <h2 className="text-lg font-bold text-[#1C1B18]">Account & Privacy</h2>
            <p className="text-xs text-[#5C5951]">
              Memory Lane stays private by default. Location is only used to discover nearby places.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#1C1B18]"
              >
                Edit tastes
              </button>
              {isAuthenticated && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="rounded-full border border-red-200 bg-red-50/80 px-4 py-2 text-xs font-semibold text-red-700"
                >
                  Delete account data
                </button>
              )}
              {confirmDelete && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    onDeleteAccount();
                  }}
                  className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Confirm deletion
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {waModalData && (
        <WhatsAppInviteModal
          title={waModalData.title}
          recipients={waModalData.recipients}
          defaultMessage={waModalData.defaultMessage}
          onClose={() => setWaModalData(null)}
        />
      )}
    </div>
  );
};
