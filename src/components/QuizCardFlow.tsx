import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Armchair,
  Cake,
  Check,
  ChevronDown,
  Coffee,
  Compass,
  Flame,
  Footprints,
  MessageCircle,
  Palette,
  PartyPopper,
  RotateCcw,
  Sparkles,
  User,
  UserPlus,
  Users,
  Utensils,
  Wind,
} from 'lucide-react';
import type { CompanyType, MoodSelection } from '../shared/types';
import {
  buildAdaptiveQuizDeck,
  resolveQuizImageKey,
  type RenderedQuizOption,
} from '../shared/copyRepository';
import { resolveExperienceImage } from '../shared/images';
import { BUDGET_OPTIONS, DURATION_OPTIONS } from '../shared/sampleData';

interface QuizCardFlowProps {
  moodDetails: MoodSelection;
  onChangeMoodDetails: (next: MoodSelection) => void;
  company: CompanyType;
  onSelectCompany: (company: CompanyType, openPicker: boolean) => void;
  companySummaryLabel?: string | null;
  budgetBand: string;
  onChangeBudget: (b: string) => void;
  durationPref: string;
  onChangeDuration: (d: string) => void;
  variant?: 'compact' | 'full';
  onSubmitQuiz?: () => void;
  submitLabel?: string;
  submitting?: boolean;
  locationLabel?: string;
  isLocating?: boolean;
  onOpenLocationPicker?: () => void;
  extraNote?: string;
  onChangeExtraNote?: (value: string) => void;
  initialAtSummary?: boolean;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  utensils: Utensils,
  cake: Cake,
  coffee: Coffee,
  sparkles: Sparkles,
  armchair: Armchair,
  footprints: Footprints,
  palette: Palette,
  flame: Flame,
  message: MessageCircle,
  wind: Wind,
  party: PartyPopper,
  compass: Compass,
  user: User,
  'user-plus': UserPlus,
  users: Users,
};

export const QuizCardFlow: React.FC<QuizCardFlowProps> = ({
  moodDetails,
  onChangeMoodDetails,
  company,
  onSelectCompany,
  companySummaryLabel,
  budgetBand,
  onChangeBudget,
  durationPref,
  onChangeDuration,
  variant = 'full',
  onSubmitQuiz,
  submitLabel = 'Build outings',
  submitting = false,
  locationLabel,
  isLocating = false,
  onOpenLocationPicker,
  extraNote,
  onChangeExtraNote,
  initialAtSummary = false,
}) => {
  const [variationSeed, setVariationSeed] = useState<number>(() =>
    Math.floor(Math.random() * 100000)
  );
  const [stepIndex, setStepIndex] = useState<number>(() => (initialAtSummary ? 4 : 0));
  const advanceTimer = useRef<number | null>(null);

  const deck = useMemo(
    () => buildAdaptiveQuizDeck(moodDetails, variationSeed),
    [moodDetails, variationSeed]
  );
  const coverImageKey = useMemo(() => resolveQuizImageKey(moodDetails), [moodDetails]);
  const coverSrc = resolveExperienceImage(coverImageKey);

  const totalSteps = deck.length;
  useEffect(() => {
    if (initialAtSummary) {
      setStepIndex(totalSteps);
    }
  }, [initialAtSummary, totalSteps]);
  const isSummary = stepIndex >= totalSteps;
  const currentCard = isSummary ? null : deck[stepIndex];
  const isCompact = variant === 'compact';

  const scheduleAdvance = (targetStep: number) => {
    if (advanceTimer.current) {
      window.clearTimeout(advanceTimer.current);
    }
    advanceTimer.current = window.setTimeout(() => {
      setStepIndex(targetStep);
    }, 180);
  };

  const isOptionSelected = (cardId: string, opt: RenderedQuizOption): boolean => {
    if (cardId === 'company') {
      return company === opt.id;
    }
    const val = moodDetails[cardId as keyof MoodSelection];
    return val === opt.canonicalLabel || val === opt.id;
  };

  const handlePickOption = (
    cardId: 'hunger' | 'energy' | 'occasion' | 'company',
    opt: RenderedQuizOption
  ) => {
    if (cardId === 'company') {
      const nextCompany = opt.id as CompanyType;
      const shouldOpenPicker = nextCompany === 'friend' || nextCompany === 'group';
      onSelectCompany(nextCompany, shouldOpenPicker);
      scheduleAdvance(totalSteps);
      return;
    }
    onChangeMoodDetails({
      ...moodDetails,
      [cardId]: opt.canonicalLabel,
    });
    scheduleAdvance(stepIndex + 1);
  };

  const handleShuffle = () => {
    setVariationSeed((prev) => prev + Math.floor(Math.random() * 997) + 1);
  };

  const handleRestart = () => {
    handleShuffle();
    setStepIndex(0);
  };

  const summaryChips: Array<{ step: number; label: string; value: string; picked: boolean }> = [
    {
      step: 0,
      label: 'Food',
      picked: Boolean(moodDetails.hunger),
      value:
        deck[0].options.find(
          (o) => moodDetails.hunger === o.canonicalLabel || moodDetails.hunger === o.id
        )?.label || 'Anything',
    },
    {
      step: 1,
      label: 'Pace',
      picked: Boolean(moodDetails.energy),
      value:
        deck[1].options.find(
          (o) => moodDetails.energy === o.canonicalLabel || moodDetails.energy === o.id
        )?.label || 'Any pace',
    },
    {
      step: 2,
      label: 'Moment',
      picked: Boolean(moodDetails.occasion),
      value:
        deck[2].options.find(
          (o) => moodDetails.occasion === o.canonicalLabel || moodDetails.occasion === o.id
        )?.label || 'Open vibe',
    },
    {
      step: 3,
      label: 'With',
      picked: true,
      value:
        company === 'solo'
          ? 'Solo'
          : company === 'friend'
            ? companySummaryLabel || 'Friend'
            : companySummaryLabel || 'Group',
    },
  ];

  const pickedTrail = summaryChips.filter((c) => c.step < 3 && c.picked);
  const progressPct = isSummary ? 100 : ((stepIndex + 1) / totalSteps) * 100;

  return (
    <article
      className={`card-soft overflow-hidden ${
        isCompact ? 'rounded-[1.75rem]' : 'rounded-[2rem]'
      }`}
    >
      <div className={isCompact ? 'flex flex-col' : 'grid grid-cols-1 lg:grid-cols-12'}>
        {/* Editorial Cover Photo — matches Discover's ExperienceCard & adapts to user choices */}
        {!isCompact && (
          <div className="relative lg:col-span-5 h-48 sm:h-56 lg:h-auto lg:min-h-[430px] overflow-hidden bg-[#F3F1EB]">
            <img
              key={coverImageKey}
              src={coverSrc}
              alt="Outing mood atmosphere"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-all duration-700 ease-out"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

            {/* Top-left translucent location pill mirroring Discover card overlays */}
            {locationLabel && onOpenLocationPicker && (
              <button
                type="button"
                onClick={onOpenLocationPicker}
                className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-md border border-white/90 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#1F6E52] shadow-sm hover:bg-white transition-colors max-w-[calc(100%-1.75rem)] sm:max-w-[82%]"
              >
                <Compass
                  className={`h-3.5 w-3.5 shrink-0 ${isLocating ? 'animate-spin' : ''}`}
                  style={isLocating ? { animationDuration: '2s' } : undefined}
                />
                <span className="truncate">{isLocating ? 'Locating...' : locationLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
              </button>
            )}

            {/* Live vibe trail built so far — larger animated frosted pills */}
            {pickedTrail.length > 0 && (
              <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:bottom-5 sm:left-5 sm:right-5 flex flex-wrap gap-1.5 sm:gap-2.5">
                {pickedTrail.map((chip, idx) => (
                  <button
                    key={`${chip.step}-${chip.value}`}
                    type="button"
                    onClick={() => setStepIndex(chip.step)}
                    style={{ animationDelay: `${idx * 65}ms` }}
                    className="animate-chip-pop rounded-full bg-white/90 backdrop-blur-md border border-white px-3 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-[15px] font-bold text-[#1C1B18] shadow-[0_12px_28px_rgba(0,0,0,0.22)] hover:bg-white hover:scale-105 active:scale-95 transition-transform"
                  >
                    {chip.value}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Spacious Quiz / Summary Panel */}
        <div
          className={`${
            isCompact
              ? 'p-5 sm:p-6 space-y-5'
              : 'lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between space-y-5'
          }`}
        >
          {/* Progress & Controls */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {stepIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIndex(Math.max(0, stepIndex - 1))}
                    aria-label="Previous question"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full glass-pill text-[#4F4C45] hover:text-[#1C1B18] transition-colors"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-[#E85D3F] tabular-nums">
                  {isSummary ? 'Ready' : `${stepIndex + 1} / ${totalSteps}`}
                </span>
              </div>

              {isSummary && (
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1.5 rounded-full glass-pill px-3.5 py-1.5 text-xs font-semibold text-[#5C5951] hover:text-[#1C1B18] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retake
                </button>
              )}
            </div>

            <div className="h-1.5 w-full rounded-full bg-white/65 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#E85D3F] transition-all duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Active Adaptive MCQ Card */}
          {!isSummary && currentCard && (
            <div key={`${currentCard.id}-${variationSeed}`} className="space-y-6 my-auto animate-fade-up">
              <div className="space-y-1.5">
                <h2
                  className={`${
                    isCompact
                      ? 'text-lg sm:text-xl'
                      : 'text-2xl sm:text-[1.9rem] leading-tight'
                  } font-extrabold text-[#1C1B18] tracking-tight`}
                >
                  {currentCard.question}
                </h2>
                <p className="text-xs sm:text-sm text-[#66635B]">{currentCard.helper}</p>
              </div>

              <div
                data-quiz-options="true"
                className={`grid ${isCompact ? 'gap-2.5' : 'gap-3 sm:gap-3.5'} ${
                  currentCard.options.length === 3
                    ? 'grid-cols-1'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {currentCard.options.map((opt) => {
                  const Icon = ICON_MAP[opt.iconKey] || Sparkles;
                  const selected = isOptionSelected(currentCard.id, opt);
                    const isCompanyCard = currentCard.id === 'company';
                    return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handlePickOption(currentCard.id, opt)}
                      aria-pressed={selected}
                      className={`group relative flex ${
                        isCompanyCard ? 'items-center' : 'items-start'
                      } gap-3.5 rounded-[1.5rem] text-left transition-all ${
                        isCompact ? 'p-4' : isCompanyCard ? 'p-4 sm:p-6 min-h-[76px] sm:min-h-[88px]' : 'p-4 sm:p-6 min-h-[84px] sm:min-h-[104px]'
                      } ${
                        selected
                          ? 'bg-[#1C1B18] text-white shadow-[0_12px_28px_rgba(28,27,24,0.18)] ring-2 ring-[#E85D3F]/65'
                          : 'bg-white/80 hover:bg-white border border-white/90 hover:border-[#E85D3F]/45 text-[#1C1B18] shadow-[0_6px_20px_rgba(28,27,24,0.04)] hover:-translate-y-0.5'
                      }`}
                    >
                      <span
                        className={`${isCompanyCard ? '' : 'mt-0.5 '}flex ${
                          isCompact ? 'h-9 w-9' : 'h-11 w-11'
                        } shrink-0 items-center justify-center rounded-2xl transition-colors ${
                          selected
                            ? 'bg-[#E85D3F] text-white'
                            : 'bg-[#FFF0EB] text-[#E85D3F] group-hover:bg-[#E85D3F] group-hover:text-white'
                        }`}
                      >
                        <Icon className={isCompact ? 'h-4 w-4' : 'h-5 w-5'} />
                      </span>
                      <span className="min-w-0 flex-1 pr-6">
                        <span
                          className={`block ${
                            isCompact ? 'text-sm' : 'text-[15px] sm:text-base'
                          } font-bold leading-snug`}
                        >
                          {opt.label}
                        </span>
                        {!isCompanyCard && (
                          <span
                            className={`mt-1 block text-xs leading-relaxed ${
                              selected ? 'text-white/75' : 'text-[#66635B]'
                            }`}
                          >
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                      <span
                        className={`absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                          selected
                            ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                            : 'border-[#D2CDC2] bg-white/80 text-transparent group-hover:border-[#E85D3F]/50'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Clean Spacious Summary View */}
          {isSummary && (
            <div className="space-y-5 my-auto animate-fade-up">
              <h2
                className={`${
                  isCompact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-[1.9rem] leading-tight'
                } font-extrabold text-[#1C1B18] tracking-tight`}
              >
                Ready to go
              </h2>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {summaryChips.map((chip) => (
                  <button
                    key={chip.step}
                    type="button"
                    onClick={() => setStepIndex(chip.step)}
                    className="rounded-2xl bg-white/80 hover:bg-white border border-white/90 hover:border-[#E85D3F]/45 p-3.5 sm:p-4 text-left transition-all shadow-[0_4px_14px_rgba(28,27,24,0.03)]"
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#7B776D]">
                      {chip.label}
                    </span>
                    <span className="mt-1 block truncate text-sm font-bold text-[#1C1B18]">
                      {chip.value}
                    </span>
                  </button>
                ))}
              </div>

              {onChangeExtraNote && (
                <input
                  type="text"
                  aria-label="Anything specific (optional)"
                  value={extraNote || ''}
                  onChange={(e) => onChangeExtraNote(e.target.value)}
                  placeholder="Anything specific? (optional)"
                  className="w-full rounded-full glass-input px-5 py-3 text-sm text-[#1C1B18] placeholder-[#7B776D] focus:outline-none"
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#5C5951]">Budget</span>
                  <div className="relative mt-1.5">
                    <select
                      value={budgetBand}
                      onChange={(e) => onChangeBudget(e.target.value)}
                      className="w-full appearance-none rounded-2xl glass-input pl-4 pr-9 py-2.5 text-sm font-medium text-[#1C1B18]"
                    >
                      {BUDGET_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B776D]" />
                  </div>
                </label>

                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#5C5951]">Time</span>
                  <div className="relative mt-1.5">
                    <select
                      value={durationPref}
                      onChange={(e) => onChangeDuration(e.target.value)}
                      className="w-full appearance-none rounded-2xl glass-input pl-4 pr-9 py-2.5 text-sm font-medium text-[#1C1B18]"
                    >
                      {DURATION_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7B776D]" />
                  </div>
                </label>
              </div>

              {onSubmitQuiz && (
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onSubmitQuiz}
                    className="min-h-[48px] inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#E85D3F] px-8 py-3.5 text-sm font-semibold text-white shadow-[0_10px_26px_rgba(232,93,63,0.32)] hover:bg-[#D44E32] transition-colors disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {submitting ? 'Crafting fresh ideas...' : submitLabel}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
