import React from 'react';
import type { PersonalityProfile } from '../shared/types';

interface PersonalityCardProps {
  title: string;
  personality?: PersonalityProfile;
  loading?: boolean;
  error?: string;
  onGenerate?: () => void;
  compact?: boolean;
  emptyHint?: string;
}

function joinStorySentences(...parts: Array<string | undefined>): string {
  return parts
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(' ');
}

export const PersonalityCard: React.FC<PersonalityCardProps> = ({
  title,
  personality,
  loading = false,
  error,
  compact = false,
  emptyHint,
}) => {
  if (compact) {
    const groupStory = personality
      ? joinStorySentences(
          personality.summary,
          personality.idealOutingBlueprint,
          personality.foodCompass
        )
      : '';

    return (
      <div className="rounded-[1.5rem] bg-white/55 border border-white/80 p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#C64B30]">{title}</p>
          {loading && (
            <span className="text-xs font-semibold text-[#B9432B] animate-pulse">
              Writing story...
            </span>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50/85 border border-red-200/80 rounded-2xl px-4 py-3">
            {error}
          </p>
        )}

        {!personality && loading && (
          <div className="space-y-3" aria-hidden="true">
            <div className="h-6 w-52 rounded-full skeleton-shimmer" />
            <div className="h-4 w-full rounded-full skeleton-shimmer" />
            <div className="h-4 w-4/5 rounded-full skeleton-shimmer" />
          </div>
        )}

        {!personality && !loading && (
          <p className="text-sm sm:text-base text-[#5C5951] leading-relaxed">
            {emptyHint ||
              'Automatically written from the group’s shared interests, budget, and tastes.'}
          </p>
        )}

        {personality && (
          <div className="space-y-3">
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#1C1B18] tracking-tight">
              {personality.archetype}
            </h3>
            {personality.traits && personality.traits.length > 0 && (
              <p className="text-sm font-medium text-[#66635B]">
                {personality.traits.slice(0, 5).join(' · ')}
              </p>
            )}
            <p className="text-sm sm:text-[15.5px] text-[#35332D] leading-[1.7]">{groupStory}</p>
          </div>
        )}
      </div>
    );
  }

  const rhythmChapter = personality
    ? joinStorySentences(
        personality.energyStyle,
        personality.socialDynamic,
        personality.adventureAppetite
      )
    : '';

  const tableChapter = personality
    ? joinStorySentences(
        personality.foodCompass,
        personality.spendingRhythm,
        personality.idealOutingBlueprint
      )
    : '';

  return (
    <section className="card-soft rounded-[2rem] p-7 sm:p-10 lg:p-12 space-y-8">
      {/* Opening Chapter Header */}
      <header className="space-y-4 max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[#C64B30]">{title}</p>
          {loading && (
            <span className="text-sm font-semibold text-[#B9432B] animate-pulse">
              Writing your story...
            </span>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-700 bg-red-50/85 border border-red-200/80 rounded-2xl px-4 py-3">
            {error}
          </p>
        )}

        {!personality && loading && (
          <div className="space-y-3.5 py-2" aria-hidden="true">
            <div className="h-9 w-72 rounded-full skeleton-shimmer" />
            <div className="h-5 w-full rounded-full skeleton-shimmer" />
            <div className="h-5 w-11/12 rounded-full skeleton-shimmer" />
            <div className="h-5 w-3/4 rounded-full skeleton-shimmer" />
          </div>
        )}

        {!personality && !loading && (
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1C1B18] tracking-tight">
              Your story is on the way
            </h2>
            <p className="text-base sm:text-lg text-[#5C5951] leading-relaxed">
              {emptyHint ||
                'Automatically written from your tastes, saved spots, completed plans, and memories.'}
            </p>
          </div>
        )}

        {personality && (
          <>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#1C1B18] tracking-tight leading-[1.12]">
              {personality.archetype}
            </h2>

            {personality.traits && personality.traits.length > 0 && (
              <p className="text-sm sm:text-base font-medium text-[#5C5951]">
                {personality.traits.join(' · ')}
              </p>
            )}

            <p className="pt-2 text-lg sm:text-[1.2rem] text-[#22201C] leading-[1.7] font-normal">
              {personality.summary}
            </p>
          </>
        )}
      </header>

      {/* Flowing Story Chapters separated by generous whitespace & subtle dividers */}
      {personality && (
        <div className="space-y-8 max-w-3xl">
          {rhythmChapter && (
            <div className="pt-7 border-t border-[#1C1B18]/10 space-y-2.5">
              <h3 className="text-base sm:text-lg font-bold text-[#1F6E52]">
                How you move through a day
              </h3>
              <p className="text-base sm:text-[17px] text-[#35332D] leading-[1.78]">
                {rhythmChapter}
              </p>
            </div>
          )}

          {tableChapter && (
            <div className="pt-7 border-t border-[#1C1B18]/10 space-y-2.5">
              <h3 className="text-base sm:text-lg font-bold text-[#C64B30]">
                What feels right at the table
              </h3>
              <p className="text-base sm:text-[17px] text-[#35332D] leading-[1.78]">
                {tableChapter}
              </p>
            </div>
          )}

          {((personality.signaturePlaces && personality.signaturePlaces.length > 0) ||
            (personality.avoidances && personality.avoidances.length > 0)) && (
            <div className="pt-7 border-t border-[#1C1B18]/10 grid grid-cols-1 md:grid-cols-2 gap-8">
              {personality.signaturePlaces && personality.signaturePlaces.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-base font-bold text-[#1C1B18]">Places that fit</h3>
                  <p className="text-base text-[#35332D] leading-[1.75]">
                    {personality.signaturePlaces.join(' · ')}
                  </p>
                </div>
              )}

              {personality.avoidances && personality.avoidances.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-base font-bold text-[#5C5951]">What drains the vibe</h3>
                  <p className="text-base text-[#5C5951] leading-[1.75]">
                    {personality.avoidances.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          )}

          {personality.conversationStarters && personality.conversationStarters.length > 0 && (
            <div className="pt-7 border-t border-[#1C1B18]/10 space-y-2.5">
              <h3 className="text-base font-bold text-[#1C1B18]">Little sparks you enjoy</h3>
              <p className="text-base text-[#35332D] leading-[1.75]">
                {personality.conversationStarters.join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
