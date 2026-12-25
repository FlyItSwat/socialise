import React, { useState } from 'react';
import { X, ArrowLeft, ArrowRight, MapPin, ChevronDown } from 'lucide-react';
import type { UserPreferences } from '../shared/types';
import {
  BUDGET_OPTIONS,
  COMPANY_OPTIONS,
  CUISINE_OPTIONS,
  DIETARY_OPTIONS,
  DURATION_OPTIONS,
  INTEREST_OPTIONS,
  NOVELTY_OPTIONS,
  OUTING_STYLE_OPTIONS,
  SPONTANEITY_OPTIONS,
} from '../shared/sampleData';
import { LocationPickerModal } from './LocationPicker';

interface OnboardingModalProps {
  initialPrefs: UserPreferences;
  initialCity: string;
  initialNeighbourhood: string;
  initialCoords?: { lat: number | null; lng: number | null };
  initialWhatsapp?: string;
  onClose: () => void;
  onComplete: (
    prefs: UserPreferences,
    city: string,
    neighbourhood: string,
    coords?: { lat: number | null; lng: number | null },
    whatsappNumber?: string
  ) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialPrefs,
  initialCity,
  initialNeighbourhood,
  initialCoords,
  initialWhatsapp,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [prefs, setPrefs] = useState<UserPreferences>(initialPrefs);
  const [city, setCity] = useState(initialCity);
  const [neighbourhood, setNeighbourhood] = useState(initialNeighbourhood);
  const [whatsappNumber, setWhatsappNumber] = useState(initialWhatsapp || '');
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>(
    initialCoords || { lat: null, lng: null }
  );
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  const totalSteps = 9;
  const locationLabel =
    neighbourhood && city && neighbourhood.toLowerCase() !== city.toLowerCase()
      ? `${neighbourhood}, ${city}`
      : city || neighbourhood;

  const toggleItem = (field: 'interests' | 'outingStyles' | 'cuisines' | 'dietary', value: string) => {
    setPrefs((prev) => {
      const current = prev[field];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const renderChoices = (
    options: string[],
    selected: string | string[],
    onSelect: (val: string) => void,
    multi = false
  ) => (
    <div className="flex flex-wrap gap-2.5">
      {options.map((opt) => {
        const isActive = multi ? (selected as string[]).includes(opt) : selected === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onSelect(opt)}
            aria-pressed={isActive}
            className={`min-h-[44px] rounded-full border px-4 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                : 'border-[#EAE7DF] bg-[#FAF9F6] text-[#1C1B18] hover:border-[#DCD7CC]'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );

  const steps = [
    {
      title: 'What draws you out?',
      subtitle: 'Pick as many as you enjoy — you can tweak these anytime.',
      body: renderChoices(INTEREST_OPTIONS, prefs.interests, (v) => toggleItem('interests', v), true),
    },
    {
      title: 'Your favourite outing vibe?',
      subtitle: 'Helps us match pace and energy.',
      body: renderChoices(OUTING_STYLE_OPTIONS, prefs.outingStyles, (v) => toggleItem('outingStyles', v), true),
    },
    {
      title: 'How spontaneous are you?',
      subtitle: 'We balance walk-in places with book-ahead gems.',
      body: renderChoices(SPONTANEITY_OPTIONS, prefs.spontaneity, (v) => setPrefs((p) => ({ ...p, spontaneity: v }))),
    },
    {
      title: 'Comfortable spend per outing?',
      subtitle: 'You can always change this on any search.',
      body: renderChoices(BUDGET_OPTIONS, prefs.budgetBand, (v) => setPrefs((p) => ({ ...p, budgetBand: v }))),
    },
    {
      title: 'How much time do you usually have?',
      subtitle: 'Pick your sweet spot for an outing.',
      body: renderChoices(DURATION_OPTIONS, prefs.durationPref, (v) => setPrefs((p) => ({ ...p, durationPref: v }))),
    },
    {
      title: 'How far will you travel?',
      subtitle: `Discovery radius: ${prefs.travelRadiusKm} km around your area`,
      body: (
        <div className="space-y-4">
          <input
            type="range"
            min={2}
            max={30}
            step={1}
            value={prefs.travelRadiusKm}
            onChange={(e) => setPrefs((p) => ({ ...p, travelRadiusKm: Number(e.target.value) }))}
            aria-label="Travel radius in kilometers"
            className="w-full accent-[#E85D3F]"
          />
          <div className="grid grid-cols-2 sm:flex sm:justify-between gap-1.5 text-xs text-[#66635B] tabular-nums">
            <span>2 km (walkable)</span>
            <span>8 km (nearby)</span>
            <span>18 km (across town)</span>
            <span>30 km (day trip)</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Who do you normally go with?',
      subtitle: 'Solo, with a friend, or your own crew — always your call.',
      body: renderChoices(COMPANY_OPTIONS, prefs.companyPref, (v) => setPrefs((p) => ({ ...p, companyPref: v }))),
    },
    {
      title: 'Food & dietary notes',
      subtitle: 'Flavours you love and anything we should keep in mind.',
      body: (
        <div className="space-y-5">
          <div>
            <p className="text-xs font-medium text-[#66635B] mb-2">Preferred cuisines</p>
            {renderChoices(CUISINE_OPTIONS, prefs.cuisines, (v) => toggleItem('cuisines', v), true)}
          </div>
          <div>
            <p className="text-xs font-medium text-[#66635B] mb-2">Dietary notes</p>
            {renderChoices(DIETARY_OPTIONS, prefs.dietary, (v) => toggleItem('dietary', v), true)}
          </div>
        </div>
      ),
    },
    {
      title: 'Starting area',
      subtitle: 'Choose any city or neighbourhood in the world — or use your current location.',
      body: (
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium text-[#66635B] mb-2">Discovery balance</p>
            {renderChoices(NOVELTY_OPTIONS, prefs.noveltyPref, (v) => setPrefs((p) => ({ ...p, noveltyPref: v })))}
          </div>
          <div>
            <p className="text-xs font-medium text-[#66635B] mb-2">Location</p>
            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              className="w-full flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] px-4 py-3.5 text-sm font-semibold text-[#1C1B18] hover:border-[#E85D3F] transition-colors"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <MapPin className="h-4 w-4 text-[#1F6E52] shrink-0" />
                <span className="truncate">{locationLabel}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[#8A867C] shrink-0" />
            </button>
          </div>
          <div>
            <label htmlFor="onboarding-wa" className="block text-xs font-medium text-[#66635B] mb-2">
              WhatsApp number (optional)
            </label>
            <input
              id="onboarding-wa"
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] px-4 py-3 text-sm text-[#1C1B18] placeholder-[#9B968B] focus:border-[#E85D3F] focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-[#7B776D]">
              Only accepted friends can see this so you can message each other in one tap.
            </p>
          </div>
        </div>
      ),
    },
  ];

  const current = steps[step];
  const isLast = step === totalSteps - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Personalise SOCIALISE"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-2xl flex-col max-h-[92dvh] rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EAE7DF] shrink-0">
          <div className="text-xs font-semibold text-[#66635B] tabular-nums">
            Step {step + 1} of {totalSteps}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip and close onboarding"
            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[#66635B] hover:text-[#1C1B18]"
          >
            Skip for now
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="h-1.5 w-full bg-[#F3F1EB] shrink-0">
          <div
            className="h-full bg-[#E85D3F] transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${(step + 1) / totalSteps})` }}
          />
        </div>

        <div className="p-5 sm:p-8 overflow-y-auto flex-1 space-y-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1B18]">{current.title}</h2>
            <p className="mt-2 text-sm text-[#66635B]">{current.subtitle}</p>
          </div>
          {current.body}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-4 border-t border-[#EAE7DF] bg-white pb-safe shrink-0">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[#EAE7DF] px-4 py-2.5 text-sm font-medium text-[#1C1B18] disabled:opacity-40 hover:bg-[#F3F1EB]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2 sm:gap-3">
            {!isLast && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
                className="min-h-[44px] text-xs font-medium text-[#66635B] hover:text-[#1C1B18] px-2.5"
              >
                Skip
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onComplete(prefs, city, neighbourhood, coords, whatsappNumber.trim());
                else setStep((s) => s + 1);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#E85D3F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D44E32]"
            >
              {isLast ? 'Save preferences' : 'Continue'}
              {!isLast && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {showLocationPicker && (
        <LocationPickerModal
          currentLabel={locationLabel}
          onSelect={(loc) => {
            setCity(loc.city);
            setNeighbourhood(loc.neighbourhood);
            setCoords({ lat: loc.lat, lng: loc.lng });
          }}
          onClose={() => setShowLocationPicker(false)}
        />
      )}
    </div>
  );
};
