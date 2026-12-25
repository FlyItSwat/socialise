import React, { useMemo, useState } from 'react';
import {
  MapPin,
  RefreshCw,
  ChevronDown,
  List,
  Map as MapIcon,
} from 'lucide-react';
import type {
  CompanyType,
  Experience,
  FeedbackType,
  FriendConnection,
  FriendGroup,
  MoodSelection,
  Plan,
  UserPreferences,
  UserProfile,
} from '../shared/types';
import { personalizeReason, rankExperiences } from '../shared/personalization';
import { ExperienceCard } from './ExperienceCard';
import { LocationPickerModal, type SelectedLocation } from './LocationPicker';
import { NeighborhoodMap } from './NeighborhoodMap';

export interface PlannerLaunchFilters {
  mood?: string;
  moodDetails?: MoodSelection;
  budgetBand?: string;
  durationPref?: string;
  company?: CompanyType;
  friendIds?: string[];
  groupId?: string;
}

interface HomeViewProps {
  profile: UserProfile;
  coords: { lat: number | null; lng: number | null };
  preferences: UserPreferences;
  feedback: Record<string, FeedbackType>;
  liveExperiences: Experience[];
  liveLoading: boolean;
  liveStatusNote: string | null;
  liveProviderMode: 'live_grounded' | 'curated_fallback' | null;
  sampleExperiences: Experience[];
  savedIds: Set<string>;
  plans: Plan[];
  friends: FriendConnection[];
  groups: FriendGroup[];
  onRefreshLive: () => void;
  onSelectLocation: (loc: SelectedLocation) => void;
  onOpenAiWithPrompt: (prompt: string, filters?: PlannerLaunchFilters) => void;
  onSelectExperience: (exp: Experience) => void;
  onToggleSave: (exp: Experience) => void;
  onQuickPlan: (exp: Experience) => void;
  onStartNow: (exp: Experience) => void;
  onStartPlan: (plan: Plan) => void;
  onOpenOnboarding: () => void;
  onNavigateTab: (tab: 'home' | 'ai' | 'memory' | 'profile') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  coords,
  preferences,
  feedback,
  liveExperiences,
  liveLoading,
  sampleExperiences,
  savedIds,
  onRefreshLive,
  onSelectLocation,
  onSelectExperience,
  onToggleSave,
  onQuickPlan,
  onStartNow,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const areaHeading =
    profile.neighbourhood && profile.neighbourhood.toLowerCase() !== profile.city.toLowerCase()
      ? profile.neighbourhood
      : profile.city;

  const locationChipLabel =
    profile.neighbourhood &&
    profile.city &&
    profile.neighbourhood.toLowerCase() !== profile.city.toLowerCase()
      ? `${profile.neighbourhood}, ${profile.city}`
      : profile.city || profile.neighbourhood;

  const filteredExperiences = useMemo(() => {
    const basePool = liveExperiences.length > 0 ? liveExperiences : sampleExperiences;
    return rankExperiences(basePool, {
      city: profile.city,
      neighbourhood: profile.neighbourhood,
      preferences,
      feedback,
    });
  }, [
    liveExperiences,
    sampleExperiences,
    profile.city,
    profile.neighbourhood,
    preferences,
    feedback,
  ]);

  return (
    <div className="space-y-6">
      {/* Clean Discover Header + Controls */}
      <section id="discover-feed" className="scroll-mt-24 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F4EF]/85 backdrop-blur-md border border-white/80 px-4 py-1.5 text-xs text-[#1F6E52] font-semibold shadow-sm hover:bg-[#DDF0E7] transition-colors"
              aria-label={`Change location, currently ${locationChipLabel}`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-[200px] sm:max-w-[260px]">
                {locationChipLabel}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1B18] tracking-tight">
              Discover around {areaHeading}
            </h1>

            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center rounded-full glass-pill p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    viewMode === 'list'
                      ? 'glass-pill-active text-[#1C1B18]'
                      : 'text-[#5C5951] hover:text-[#1C1B18]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  aria-pressed={viewMode === 'map'}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    viewMode === 'map'
                      ? 'glass-pill-active text-[#1C1B18]'
                      : 'text-[#5C5951] hover:text-[#1C1B18]'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  Map
                </button>
              </div>

              <button
                type="button"
                onClick={onRefreshLive}
                disabled={liveLoading}
                aria-label="Refresh spots"
                className="inline-flex items-center justify-center rounded-full glass-pill h-9 w-9 text-[#1C1B18] hover:bg-white/80 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {liveLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="card-soft rounded-[1.75rem] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/11] bg-white/40" />
                <div className="p-7 space-y-3">
                  <div className="h-3 w-32 rounded-full bg-white/55" />
                  <div className="h-5 w-3/4 rounded-full bg-white/65" />
                  <div className="h-3 w-full rounded-full bg-white/45" />
                </div>
              </div>
            ))}
          </div>
        ) : viewMode === 'map' ? (
          <NeighborhoodMap
            city={profile.city}
            neighbourhood={profile.neighbourhood}
            centerCoords={coords}
            experiences={filteredExperiences}
            onSelectExperience={onSelectExperience}
          />
        ) : filteredExperiences.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {filteredExperiences.map((exp) => (
              <ExperienceCard
                key={exp.id}
                experience={exp}
                reason={personalizeReason(exp, preferences)}
                isSaved={savedIds.has(exp.id)}
                onSelect={onSelectExperience}
                onToggleSave={onToggleSave}
                onQuickPlan={onQuickPlan}
                onStartNow={onStartNow}
              />
            ))}
          </div>
        ) : (
          <div className="card-soft rounded-3xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#1C1B18]">
              No spots found around {areaHeading} yet.
            </p>
            <button
              type="button"
              onClick={onRefreshLive}
              className="rounded-full glass-pill px-5 py-2 text-xs font-semibold text-[#1C1B18]"
            >
              Refresh spots
            </button>
          </div>
        )}
      </section>

      {showLocationPicker && (
        <LocationPickerModal
          currentLabel={locationChipLabel}
          onSelect={(loc) => onSelectLocation(loc)}
          onClose={() => setShowLocationPicker(false)}
        />
      )}

    </div>
  );
};
