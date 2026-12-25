import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  MapPin,
  ExternalLink,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Backpack,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import type { Experience, MemoryEntry, Plan } from '../shared/types';
import { resolveExperienceImage } from '../shared/images';

interface ActiveExperienceViewProps {
  plan: Plan;
  experience: Experience;
  savedPhotos: MemoryEntry[];
  onClose: () => void;
  onToggleCarryItem: (planId: string, item: string) => void;
  onAddCarryItem: (planId: string, item: string) => void;
  onAutoSavePhoto: (plan: Plan, experience: Experience, stopTitle: string, photoDataUrl: string) => void;
  onFinishExperience: (plan: Plan) => void;
}

/**
 * Resizes and compresses a captured camera image client-side so it fits comfortably
 * in browser storage and renders instantly in Memory Lane without manual uploads.
 */
async function compressImageToDataUrl(file: File, maxWidth = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Could not decode photo'));
      };
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof reader.result === 'string' ? reader.result : '');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const ActiveExperienceView: React.FC<ActiveExperienceViewProps> = ({
  plan,
  experience,
  savedPhotos,
  onClose,
  onToggleCarryItem,
  onAddCarryItem,
  onAutoSavePhoto,
  onFinishExperience,
}) => {
  const steps = experience.steps.length > 0
    ? experience.steps
    : [
        {
          order: 1,
          title: 'Arrive & soak it in',
          description: experience.description,
          durationMins: Math.max(30, experience.durationMins),
          photoPrompt: 'Snap a favourite corner or detail to save in Memory Lane.',
        },
      ];

  const [currentIdx, setCurrentIdx] = useState(0);
  const [doneSteps, setDoneSteps] = useState<number[]>([]);
  const [showCarry, setShowCarry] = useState(false);
  const [customCarry, setCustomCarry] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentStep = steps[currentIdx];
  const isLastStep = currentIdx === steps.length - 1;
  const carryItems = plan.thingsToCarry && plan.thingsToCarry.length > 0
    ? plan.thingsToCarry
    : experience.thingsToCarry || [];
  const checkedCarry = useMemo(() => new Set(plan.checkedCarry || []), [plan.checkedCarry]);

  const primaryLocation =
    experience.locations[Math.min(currentIdx, Math.max(0, experience.locations.length - 1))] ||
    experience.locations[0];
  const mapsUrl =
    primaryLocation?.googleMapsUrl ||
    experience.googleMapsUrl ||
    primaryLocation?.sourceUrl ||
    null;

  const progressPct = Math.round(((doneSteps.length || 0) / steps.length) * 100);
  const fallbackCover = resolveExperienceImage(experience.imageKey);

  const toggleStepDone = (order: number) => {
    setDoneSteps((prev) =>
      prev.includes(order) ? prev.filter((o) => o !== order) : [...prev, order]
    );
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingPhoto(true);
    setPhotoError(null);
    setPhotoNotice(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onAutoSavePhoto(plan, experience, currentStep.title, dataUrl);
      setPhotoNotice(`Saved straight to Memory Lane for "${currentStep.title}"`);
      setTimeout(() => setPhotoNotice(null), 4000);
    } catch {
      setPhotoError('Could not process that photo. Please try again.');
    } finally {
      setSavingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddCarrySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customCarry.trim();
    if (!cleaned) return;
    onAddCarryItem(plan.id, cleaned);
    setCustomCarry('');
  };

  const handleNext = () => {
    if (!doneSteps.includes(currentStep.order)) {
      setDoneSteps((prev) => [...prev, currentStep.order]);
    }
    if (isLastStep) {
      onFinishExperience(plan);
    } else {
      setCurrentIdx((i) => Math.min(steps.length - 1, i + 1));
    }
  };

  return (
    <div
      className="fixed inset-0 h-[100dvh] z-50 flex flex-col bg-[#FAF9F6] text-[#1C1B18] overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Active guide for ${experience.title}`}
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-6 h-16 bg-white/95 backdrop-blur-md border-b border-[#EAE7DF] shrink-0">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1F6E52] flex items-center gap-1.5 truncate">
            <span className="h-2 w-2 rounded-full bg-[#1F6E52] shrink-0" aria-hidden="true" />
            Stop {currentIdx + 1} of {steps.length}
          </p>
          <h1 className="text-sm sm:text-base font-semibold text-[#1C1B18] truncate">
            {experience.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCarry((v) => !v)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              showCarry
                ? 'border-[#E85D3F] bg-[#FFF0EB] text-[#E85D3F]'
                : 'border-[#EAE7DF] bg-[#F3F1EB] text-[#1C1B18] hover:border-[#DCD7CC]'
            }`}
          >
            <Backpack className="h-3.5 w-3.5" />
            <span>Carry ({checkedCarry.size}/{carryItems.length})</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit active guide"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE7DF] bg-white text-[#66635B] hover:text-[#1C1B18] hover:border-[#DCD7CC] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Progress Track */}
      <div className="h-1.5 w-full bg-[#EAE7DF] shrink-0">
        <div
          className="h-full bg-[#1F6E52] transition-all duration-300"
          style={{ width: `${Math.max(12, progressPct)}%` }}
        />
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* Collapsible Things to Carry drawer */}
          {showCarry && (
            <section className="card-soft rounded-2xl p-5 space-y-3 bg-white">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#1C1B18] flex items-center gap-2">
                  <Backpack className="h-4 w-4 text-[#E85D3F]" />
                  Things to carry
                </h2>
                <span className="text-xs text-[#66635B] tabular-nums">
                  {checkedCarry.size} of {carryItems.length} packed
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {carryItems.map((item) => {
                  const checked = checkedCarry.has(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => onToggleCarryItem(plan.id, item)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                        checked
                          ? 'border-[#1F6E52]/30 bg-[#E9F4EF] text-[#1F6E52]'
                          : 'border-[#EAE7DF] bg-[#FAF9F6] text-[#1C1B18] hover:border-[#DCD7CC]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#1F6E52] bg-[#1F6E52] text-white'
                            : 'border-[#C8C3B8] bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className={checked ? 'line-through opacity-85' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>
              <form onSubmit={handleAddCarrySubmit} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customCarry}
                  onChange={(e) => setCustomCarry(e.target.value)}
                  placeholder="Add another item..."
                  className="flex-1 rounded-xl border border-[#EAE7DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1C1B18] placeholder-[#8A867C] focus:border-[#E85D3F] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#F3F1EB] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-[#EAE7DF] whitespace-nowrap"
                >
                  Add
                </button>
              </form>
            </section>
          )}

          {/* Location Header Card */}
          <section className="card-soft rounded-3xl overflow-hidden bg-white">
            <div className="relative h-44 sm:h-52 w-full bg-[#F3F1EB]">
              <img
                src={fallbackCover}
                alt={experience.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex flex-wrap items-end justify-between gap-3">
                <div className="text-white">
                  <p className="text-xs font-medium text-white/90 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {primaryLocation?.name || experience.neighbourhood}
                  </p>
                  <p className="text-[11px] text-white/80 mt-0.5">
                    {primaryLocation?.neighbourhood || experience.neighbourhood}, {experience.city}
                  </p>
                </div>
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#1F6E52] shadow-sm hover:bg-[#E9F4EF] transition-colors whitespace-nowrap"
                  >
                    Google Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Step Pill Switcher */}
            <div className="px-5 pt-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {steps.map((st, idx) => {
                const isDone = doneSteps.includes(st.order);
                const isCurrent = idx === currentIdx;
                return (
                  <button
                    key={st.order}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isCurrent
                        ? 'bg-[#E85D3F] text-white'
                        : isDone
                          ? 'bg-[#E9F4EF] text-[#1F6E52]'
                          : 'bg-[#F3F1EB] text-[#66635B] hover:text-[#1C1B18]'
                    }`}
                  >
                    {isDone && <Check className="h-3 w-3" />}
                    Stop {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Once You're Here Guide */}
            <div className="p-5 sm:p-6 space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#E85D3F]">
                    Once you&apos;re here, do this
                  </span>
                  <span className="text-xs font-medium text-[#66635B] tabular-nums">
                    About {currentStep.durationMins} mins
                  </span>
                </div>
                <h2 className="mt-2 text-2xl font-bold text-[#1C1B18] leading-snug">
                  {currentStep.title}
                </h2>
                <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#4F4C45]">
                  {currentStep.description}
                </p>
                {currentStep.travelNote && (
                  <p className="mt-3 rounded-xl bg-[#F3F1EB] px-3.5 py-2.5 text-xs text-[#4F4C45]">
                    Getting there: {currentStep.travelNote}
                  </p>
                )}
              </div>

              {/* Mark step done toggle */}
              <button
                type="button"
                onClick={() => toggleStepDone(currentStep.order)}
                className={`w-full flex items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-semibold transition-colors ${
                  doneSteps.includes(currentStep.order)
                    ? 'border-[#1F6E52] bg-[#E9F4EF] text-[#1F6E52]'
                    : 'border-[#EAE7DF] bg-[#FAF9F6] text-[#1C1B18] hover:border-[#1F6E52]/50'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {doneSteps.includes(currentStep.order) ? 'Step completed!' : 'Mark this stop done'}
              </button>
            </div>
          </section>

          {/* Auto-Save Photo Capture to Memory Lane */}
          <section className="rounded-3xl border border-[#F0D6CE] bg-[#FFF8F5] p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E85D3F] text-white shadow-sm">
                <Camera className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E85D3F]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Auto-saves to Memory Lane</span>
                </div>
                <h3 className="mt-0.5 text-base font-bold text-[#1C1B18]">
                  Capture this moment
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-[#66635B] leading-relaxed">
                  {currentStep.photoPrompt ||
                    'Snap a quick photo right from here — we save it privately to your Memory Lane automatically, with the place and date attached.'}
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSelected}
              className="sr-only"
              aria-label="Take or choose a photo to save to Memory Lane"
            />

            <button
              type="button"
              disabled={savingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E85D3F] hover:bg-[#D44E32] text-white py-3.5 px-5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              <Camera className="h-4 w-4" />
              {savingPhoto ? 'Saving to Memory Lane...' : 'Take photo'}
            </button>

            {photoNotice && (
              <p className="rounded-xl bg-[#E9F4EF] border border-[#1F6E52]/20 px-3.5 py-2.5 text-xs font-medium text-[#1F6E52] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {photoNotice}
              </p>
            )}

            {photoError && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {photoError}
              </p>
            )}

            {/* Thumbnail strip of auto-saved photos from this outing */}
            {savedPhotos.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#F0D6CE]/70">
                <p className="text-xs font-semibold text-[#1C1B18] flex items-center gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5 text-[#E85D3F]" />
                  Saved in Memory Lane ({savedPhotos.length})
                </p>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {savedPhotos.map((mem) => (
                    <div
                      key={mem.id}
                      className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[#EAE7DF] bg-white"
                    >
                      <img
                        src={mem.photoDataUrl || resolveExperienceImage(experience.imageKey)}
                        alt={mem.title}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-0.5 text-[9px] text-white truncate">
                        {mem.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Navigation Bar */}
      <footer className="bg-white border-t border-[#EAE7DF] px-4 sm:px-6 py-3.5 pb-safe shrink-0">
        <div className="mx-auto max-w-2xl flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            disabled={currentIdx === 0}
            className="min-h-[46px] inline-flex items-center gap-1 rounded-full border border-[#EAE7DF] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1B18] disabled:opacity-35 hover:bg-[#F3F1EB] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          <button
            type="button"
            onClick={handleNext}
            className={`min-h-[46px] inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors whitespace-nowrap ${
              isLastStep
                ? 'bg-[#1F6E52] hover:bg-[#175841]'
                : 'bg-[#E85D3F] hover:bg-[#D44E32]'
            }`}
          >
            <span>{isLastStep ? 'Finish experience' : 'Next stop'}</span>
            {isLastStep ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};
