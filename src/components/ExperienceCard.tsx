import React, { useState } from 'react';
import { Bookmark, ExternalLink, ArrowUpRight, Play } from 'lucide-react';
import type { Experience } from '../shared/types';
import { resolveExperienceImage } from '../shared/images';

interface ExperienceCardProps {
  experience: Experience;
  reason?: string;
  isSaved: boolean;
  onSelect: (exp: Experience) => void;
  onToggleSave: (exp: Experience) => void;
  onQuickPlan?: (exp: Experience) => void;
  onStartNow?: (exp: Experience) => void;
  compact?: boolean;
}

export const ExperienceCard: React.FC<ExperienceCardProps> = ({
  experience,
  reason,
  isSaved,
  onSelect,
  onToggleSave,
  onQuickPlan,
  onStartNow,
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolveExperienceImage(experience.imageKey);

  const primaryLoc = experience.locations[0];
  const mapsUrl = primaryLoc?.googleMapsUrl || experience.googleMapsUrl || null;
  const ratingMatch = experience.subtitle?.match(/(\d\.\d★(?:\s*·\s*[\d,]+\s*reviews)?)/);
  const ratingLabel = ratingMatch ? ratingMatch[1] : null;

  return (
    <article className="group flex flex-col card-soft card-soft-hover rounded-[2rem] overflow-hidden">
      <div
        onClick={() => onSelect(experience)}
        className={`relative w-full overflow-hidden bg-[#F3F1EB] cursor-pointer ${
          compact ? 'aspect-[16/10]' : 'aspect-[16/10]'
        }`}
      >
        {!imgFailed ? (
          <img
            src={src}
            alt={experience.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#F3F1EB] p-6 text-center">
            <span className="text-base text-[#66635B]">{experience.category}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(experience);
          }}
          aria-label={isSaved ? `Remove ${experience.title} from saved` : `Save ${experience.title}`}
          aria-pressed={isSaved}
          className={`absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-md shadow-sm transition-all ${
            isSaved
              ? 'bg-[#E85D3F]/92 border border-white/40 text-white'
              : 'bg-white/75 border border-white/90 text-[#1C1B18] hover:bg-white'
          }`}
        >
          <Bookmark className="h-4.5 w-4.5" fill={isSaved ? 'currentColor' : 'none'} />
        </button>

        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md border border-white px-3.5 py-2 text-xs font-semibold text-[#1F6E52] shadow-sm hover:bg-white transition-colors"
          >
            Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-8">
        <div className="flex items-center justify-between gap-2 text-sm font-semibold text-[#66635B]">
          <span className="text-[#1C1B18] truncate">
            {experience.locations.length > 1
              ? `${primaryLoc?.name || experience.neighbourhood} + ${experience.locations.length - 1} more`
              : primaryLoc?.name || experience.neighbourhood}
          </span>
          {ratingLabel && (
            <span className="text-[#1F6E52] tabular-nums whitespace-nowrap shrink-0">
              {ratingLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(experience)}
          className="mt-2.5 text-left focus-visible:outline-[#E85D3F]"
        >
          <h3 className="text-xl sm:text-[1.45rem] font-extrabold leading-snug text-[#1C1B18] transition-colors group-hover:text-[#E85D3F]">
            {experience.title}
          </h3>
        </button>

        <p className="mt-3 text-base leading-relaxed text-[#545149] line-clamp-3">
          {reason || experience.whyForYou || experience.description}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium text-[#6F6B62] tabular-nums">
          <span>{experience.durationLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{experience.budgetLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{experience.neighbourhood}</span>
        </div>

        <div className="mt-auto pt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/60">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {onQuickPlan && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickPlan(experience);
                }}
                className="min-h-[44px] rounded-full bg-[#FFF0EB]/85 backdrop-blur-sm border border-[#E85D3F]/20 px-4 sm:px-5 py-2.5 text-sm font-semibold text-[#E85D3F] hover:bg-[#E85D3F] hover:text-white transition-colors whitespace-nowrap"
              >
                Plan this
              </button>
            )}
            {onStartNow && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartNow(experience);
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#E9F4EF]/85 backdrop-blur-sm border border-[#1F6E52]/20 px-4 py-2.5 text-sm font-semibold text-[#1F6E52] hover:bg-[#1F6E52] hover:text-white transition-colors whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Start
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(experience)}
            className="min-h-[44px] inline-flex items-center gap-1 text-sm font-semibold text-[#1C1B18] hover:text-[#E85D3F] transition-colors whitespace-nowrap px-1"
          >
            Details
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
