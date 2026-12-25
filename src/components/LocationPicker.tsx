import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Search, Navigation, X, Loader2 } from 'lucide-react';

export interface SelectedLocation {
  label: string;
  city: string;
  neighbourhood: string;
  lat: number | null;
  lng: number | null;
}

interface LocationResult {
  id: string;
  name: string;
  subtitle: string;
  city: string;
  neighbourhood: string;
  lat: number | null;
  lng: number | null;
}

interface LocationPickerModalProps {
  currentLabel: string;
  onSelect: (loc: SelectedLocation) => void;
  onClose: () => void;
}

const POPULAR_CITIES: SelectedLocation[] = [
  { label: 'Indiranagar, Bengaluru', city: 'Bengaluru', neighbourhood: 'Indiranagar', lat: 12.9719, lng: 77.6412 },
  { label: 'Shibuya, Tokyo', city: 'Tokyo', neighbourhood: 'Shibuya', lat: 35.6595, lng: 139.7004 },
  { label: 'Le Marais, Paris', city: 'Paris', neighbourhood: 'Le Marais', lat: 48.8599, lng: 2.3579 },
  { label: 'Soho, London', city: 'London', neighbourhood: 'Soho', lat: 51.5137, lng: -0.1337 },
  { label: 'SoHo, New York', city: 'New York', neighbourhood: 'SoHo', lat: 40.7233, lng: -74.003 },
  { label: 'Bandra West, Mumbai', city: 'Mumbai', neighbourhood: 'Bandra West', lat: 19.0596, lng: 72.8295 },
];

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  currentLabel,
  onSelect,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/places/autocomplete?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (!cancelled) {
          setResults(Array.isArray(data?.suggestions) ? data.suggestions : []);
        }
      } catch {
        if (!cancelled) {
          setError('Could not search locations right now.');
          setResults([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not available in this browser.');
      return;
    }
    setGpsLoading(true);
    setError('');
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
          const data = await res.json();
          onSelect({
            label: data?.label || `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
            city: data?.city || 'Nearby',
            neighbourhood: data?.neighbourhood || data?.city || 'Current area',
            lat,
            lng,
          });
          onClose();
        } catch {
          onSelect({
            label: 'Current location',
            city: 'Nearby',
            neighbourhood: 'Current area',
            lat,
            lng,
          });
          onClose();
        } finally {
          setGpsLoading(false);
        }
      },
      () => {
        setGpsLoading(false);
        setError('Location permission denied — search any city or neighbourhood above.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Choose location anywhere in the world"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/60 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1C1B18] truncate">Choose any location</h2>
            <p className="text-xs text-[#5C5951] truncate">Currently: {currentLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full glass-pill text-[#5C5951] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto pb-safe">
          {/* Search Input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 z-10 h-4 w-4 text-[#7B776D]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any city, area, or neighbourhood..."
              className="w-full rounded-full glass-input pl-11 pr-10 py-3.5 text-sm text-[#1C1B18] placeholder-[#7B776D] focus:outline-none"
            />
            {loading && (
              <Loader2 className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 z-10 h-4 w-4 animate-spin text-[#E85D3F]" />
            )}
          </div>

          {/* One-Tap GPS Button */}
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={gpsLoading}
            className="min-h-[46px] w-full flex items-center justify-center gap-2 rounded-2xl bg-[#E9F4EF] border border-[#1F6E52]/15 py-3 px-4 text-sm font-semibold text-[#1F6E52] hover:bg-[#DDF0E7] transition-colors disabled:opacity-60"
          >
            {gpsLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4" />
            )}
            {gpsLoading ? 'Finding your location...' : 'Use my current location'}
          </button>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          {/* Live Search Results */}
          {query.trim().length >= 2 ? (
            <div className="space-y-1.5">
              {results.length === 0 && !loading ? (
                <p className="text-xs text-[#66635B] py-4 text-center">
                  No matching spots found — try a city or neighbourhood name.
                </p>
              ) : (
                results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect({
                        label: `${item.neighbourhood}${item.city && item.city !== item.neighbourhood ? `, ${item.city}` : ''}`,
                        city: item.city,
                        neighbourhood: item.neighbourhood,
                        lat: item.lat,
                        lng: item.lng,
                      });
                      onClose();
                    }}
                    className="min-h-[48px] w-full flex items-start gap-3 rounded-2xl px-3.5 py-3 text-left hover:bg-[#FAF9F6] transition-colors"
                  >
                    <MapPin className="h-4 w-4 text-[#E85D3F] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1B18] truncate">{item.name}</p>
                      <p className="text-xs text-[#66635B] truncate">{item.subtitle}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#66635B]">Quick jumps</p>
              <div className="flex flex-wrap gap-2">
                {POPULAR_CITIES.map((loc) => (
                  <button
                    key={loc.label}
                    type="button"
                    onClick={() => {
                      onSelect(loc);
                      onClose();
                    }}
                    className="min-h-[40px] rounded-full glass-pill px-3.5 py-2 text-xs font-medium text-[#1C1B18] hover:border-[#E85D3F]/60 hover:text-[#E85D3F] transition-colors"
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
