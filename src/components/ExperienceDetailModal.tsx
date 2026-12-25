import React, { useState } from 'react';
import {
  X,
  Bookmark,
  Share2,
  CalendarPlus,
  ExternalLink,
  Flag,
  Check,
  AlertTriangle,
  MapPin,
  Backpack,
  Play,
  Camera,
} from 'lucide-react';
import type { Experience, FeedbackType } from '../shared/types';
import { resolveExperienceImage } from '../shared/images';

interface ExperienceDetailModalProps {
  experience: Experience;
  isSaved: boolean;
  currentFeedback?: FeedbackType;
  onClose: () => void;
  onToggleSave: (exp: Experience) => void;
  onMakePlan: (exp: Experience) => void;
  onStartNow: (exp: Experience) => void;
  onFeedback: (expId: string, type: FeedbackType) => void;
  onReport: (expId: string, reason: string) => void;
}

const FEEDBACK_OPTIONS: Array<{ type: FeedbackType; label: string }> = [
  { type: 'love', label: 'Love this' },
  { type: 'more_like_this', label: 'More like this' },
  { type: 'not_interested', label: 'Not interested' },
  { type: 'too_expensive', label: 'Too expensive' },
  { type: 'too_far', label: 'Too far' },
  { type: 'already_visited', label: 'Already visited' },
];

export const ExperienceDetailModal: React.FC<ExperienceDetailModalProps> = ({
  experience,
  isSaved,
  currentFeedback,
  onClose,
  onToggleSave,
  onMakePlan,
  onStartNow,
  onFeedback,
  onReport,
}) => {
  const [copied, setCopied] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const imgSrc = resolveExperienceImage(experience.imageKey);
  const primaryMapsUrl =
    experience.googleMapsUrl ||
    experience.locations.find((l) => l.googleMapsUrl)?.googleMapsUrl ||
    experience.locations.find((l) => l.sourceUrl)?.sourceUrl ||
    null;

  const shareText = `${experience.title} (${experience.neighbourhood}, ${experience.budgetLabel}, ${experience.durationLabel}) — discovered on SOCIALISE.${primaryMapsUrl ? ` ${primaryMapsUrl}` : ''}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSendReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (reportText.trim().length < 4) return;
    onReport(experience.id, reportText.trim());
    setReportSent(true);
    setReportText('');
  };

  const carryItems = experience.thingsToCarry || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-5 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={experience.title}
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[95dvh] sm:max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[1.75rem] sm:rounded-[2rem] glass-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close experience details"
          className="absolute right-4 top-4 sm:right-6 sm:top-6 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 border border-[#EAE7DF] text-[#1C1B18] shadow-md hover:bg-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto flex-1">
          <div className="relative aspect-[16/10] sm:aspect-[16/8] min-h-[240px] sm:min-h-[300px] w-full bg-[#F3F1EB]">
            <img
              src={imgSrc}
              alt={`${experience.title} — ${experience.coverImageLabel}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-white/90 mb-2">
                  <span>{experience.family}</span>
                  <span aria-hidden="true">·</span>
                  <span>{experience.category}</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-white leading-[1.15] tracking-tight">
                  {experience.title}
                </h2>
              </div>

              {primaryMapsUrl && (
                <a
                  href={primaryMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 self-start sm:self-end rounded-full bg-white px-5 py-3 min-h-[44px] text-xs sm:text-sm font-semibold text-[#1F6E52] shadow-sm hover:bg-[#E9F4EF] transition-colors whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-4 w-4" />
                  Open in Google Maps
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-9 md:p-11 space-y-8 sm:space-y-11">
            {/* Spacious Key Facts Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-[#66635B]">Neighbourhood</p>
                <p className="mt-1.5 text-base sm:text-lg font-bold text-[#1C1B18] leading-snug">
                  {experience.neighbourhood}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-[#66635B]">{experience.city}</p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-[#66635B]">Estimated budget</p>
                <p className="mt-1.5 text-base sm:text-lg font-bold text-[#1C1B18] tabular-nums leading-snug">
                  {experience.budgetLabel}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-[#66635B]">Duration</p>
                <p className="mt-1.5 text-base sm:text-lg font-bold text-[#1C1B18] tabular-nums leading-snug">
                  {experience.durationLabel}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-[#66635B]">Best time</p>
                <p className="mt-1.5 text-base sm:text-lg font-bold text-[#1C1B18] leading-snug">
                  {experience.bestTime}
                </p>
              </div>
            </div>

            {/* Description & Why for You */}
            <div className="space-y-5">
              <p className="text-base sm:text-lg leading-[1.7] text-[#3C3933]">
                {experience.description}
              </p>
              <div className="rounded-3xl bg-[#FFF8F5] p-6 sm:p-8 border border-[#F0D6CE] space-y-2.5">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#E85D3F]">
                  Why you&apos;ll enjoy it
                </p>
                <p className="text-base sm:text-lg leading-relaxed text-[#1C1B18]">
                  {experience.whyForYou}
                </p>
              </div>
            </div>

            {/* Things to Carry */}
            {carryItems.length > 0 && (
              <section className="rounded-3xl bg-[#FAF9F6] border border-[#EAE7DF] p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl sm:text-2xl font-bold text-[#1C1B18] flex items-center gap-2.5">
                    <Backpack className="h-5 w-5 text-[#E85D3F]" />
                    Things to carry
                  </h3>
                  <button
                    type="button"
                    onClick={() => onMakePlan(experience)}
                    className="text-xs sm:text-sm font-semibold text-[#E85D3F] hover:underline"
                  >
                    Interactive checklist in Plan
                  </button>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {carryItems.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-white border border-[#EAE7DF] px-4 py-2 text-sm font-medium text-[#1C1B18]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* What you can do once you're there */}
            <section>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#1C1B18] mb-5">
                Once you&apos;re there — what to do
              </h3>
              <ol className="space-y-4 sm:space-y-5">
                {experience.steps.map((step) => (
                  <li
                    key={step.order}
                    className="flex flex-col sm:flex-row gap-4 sm:gap-5 rounded-3xl bg-[#FAF9F6] border border-[#EAE7DF] p-5 sm:p-7"
                  >
                    <span className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full bg-[#E85D3F] text-sm sm:text-base font-bold text-white tabular-nums">
                      {step.order}
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-[#1C1B18] text-base sm:text-xl leading-snug">
                          {step.title}
                        </h4>
                        <span className="rounded-full bg-white border border-[#EAE7DF] px-3 py-1 text-xs sm:text-sm font-semibold text-[#5C5951] tabular-nums">
                          {step.durationMins} mins
                        </span>
                      </div>
                      <p className="text-sm sm:text-base text-[#4F4C45] leading-relaxed">
                        {step.description}
                      </p>
                      {step.travelNote && (
                        <p className="text-xs sm:text-sm font-semibold text-[#1F6E52] pt-0.5">
                          {step.travelNote}
                        </p>
                      )}
                      {step.photoPrompt && (
                        <p className="text-xs sm:text-sm text-[#E85D3F] flex items-start gap-2 pt-1">
                          <Camera className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>Photo moment: {step.photoPrompt}</span>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* Locations & Verified Sources */}
            <section>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#1C1B18] mb-3">
                Places on this outing
              </h3>
              <p className="text-sm sm:text-base text-[#5C5951] mb-5 leading-relaxed">
                {experience.routeSummary}
              </p>
              <div className="space-y-4">
                {experience.locations.map((loc, idx) => {
                  const locMaps = loc.googleMapsUrl || loc.sourceUrl;
                  return (
                    <div
                      key={`${loc.name}-${idx}`}
                      className="rounded-3xl bg-white p-5 sm:p-7 border border-[#EAE7DF] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <h4 className="font-bold text-[#1C1B18] text-base sm:text-lg flex items-center gap-2">
                          <MapPin className="h-4 w-4 sm:h-5 sm:w-5 text-[#1F6E52] shrink-0" />
                          <span>{loc.name}</span>
                        </h4>
                        {locMaps && (
                          <a
                            href={locMaps}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F4EF] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#1F6E52] hover:bg-[#DDF0E7] transition-colors"
                          >
                            Google Maps <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      {loc.address && <p className="text-sm text-[#66635B]">{loc.address}</p>}
                      {loc.reviewSnippet && (
                        <p className="text-sm italic text-[#4F4C45]">&ldquo;{loc.reviewSnippet}&rdquo;</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-[#66635B] pt-1">
                        {loc.openingHours && <span>Hours: {loc.openingHours}</span>}
                        <span>Booking: {loc.bookingRequired ? 'Recommended' : 'Walk-in / flexible'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {experience.bookingInfo && (
                <p className="mt-4 text-sm text-[#4F4C45]">{experience.bookingInfo}</p>
              )}
            </section>

            {/* Warnings */}
            {experience.warnings.length > 0 && (
              <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Good to know before you go</span>
                </div>
                {experience.warnings.map((w, i) => (
                  <p key={i} className="text-sm text-amber-900/85 pl-6">
                    {w}
                  </p>
                ))}
              </div>
            )}

            {/* Personalisation Feedback */}
            <section className="pt-6 border-t border-[#EAE7DF]">
              <p className="text-sm font-semibold text-[#66635B] mb-3.5">
                Help tailor future ideas for you
              </p>
              <div className="flex flex-wrap gap-2.5">
                {FEEDBACK_OPTIONS.map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => onFeedback(experience.id, opt.type)}
                    className={`min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-full border transition-colors whitespace-nowrap ${
                      currentFeedback === opt.type
                        ? 'bg-[#E85D3F] border-[#E85D3F] text-white'
                        : 'bg-[#FAF9F6] border-[#EAE7DF] text-[#1C1B18] hover:border-[#DCD7CC]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="mt-5">
                {!showReport ? (
                  <button
                    type="button"
                    onClick={() => setShowReport(true)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#66635B] hover:text-[#1C1B18]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report inaccurate info
                  </button>
                ) : reportSent ? (
                  <p className="text-sm font-medium text-[#1F6E52]">
                    Thanks — we recorded your report.
                  </p>
                ) : (
                  <form onSubmit={handleSendReport} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={reportText}
                      onChange={(e) => setReportText(e.target.value)}
                      placeholder="Tell us what looks wrong or closed..."
                      className="flex-1 rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] px-4 py-3 text-sm text-[#1C1B18] placeholder-[#8A867C]"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#F3F1EB] text-sm font-semibold text-[#1C1B18] hover:bg-[#EAE7DF]"
                    >
                      Submit
                    </button>
                  </form>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* Sticky Primary Actions — Two spacious rows on mobile, single clean row on desktop */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/65 bg-white/75 backdrop-blur-md px-5 sm:px-8 py-4 sm:py-5 pb-safe">
          <div className="grid grid-cols-3 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSave(experience)}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                isSaved
                  ? 'border-[#E85D3F] bg-[#FFF0EB] text-[#E85D3F]'
                  : 'border-[#EAE7DF] bg-[#FAF9F6] text-[#1C1B18] hover:bg-[#F3F1EB]'
              }`}
            >
              <Bookmark className="h-4 w-4 shrink-0" fill={isSaved ? 'currentColor' : 'none'} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyShare}
              aria-label="Copy link"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#EAE7DF] bg-[#FAF9F6] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-[#1C1B18] hover:bg-[#F3F1EB] whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4 text-[#1F6E52] shrink-0" /> : <Share2 className="h-4 w-4 shrink-0" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#EAE7DF] bg-[#FAF9F6] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-medium text-[#1C1B18] hover:bg-[#F3F1EB] whitespace-nowrap"
            >
              WhatsApp
            </a>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartNow(experience)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#1F6E52] px-5 sm:px-6 py-3 text-sm sm:text-base font-semibold text-white hover:bg-[#175841] transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              Start now
            </button>
            <button
              type="button"
              onClick={() => onMakePlan(experience)}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#E85D3F] px-5 sm:px-6 py-3 text-sm sm:text-base font-semibold text-white hover:bg-[#D44E32] transition-colors whitespace-nowrap"
            >
              <CalendarPlus className="h-4 w-4" />
              Plan this
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
