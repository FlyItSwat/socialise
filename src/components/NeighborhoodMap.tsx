import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  MapPin,
  Plus,
  Minus,
  Crosshair,
  ArrowUpRight,
} from 'lucide-react';
import type { Experience } from '../shared/types';
import { resolveExperienceImage } from '../shared/images';

interface NeighborhoodMapProps {
  city: string;
  neighbourhood?: string;
  centerCoords?: { lat: number | null; lng: number | null };
  experiences: Experience[];
  onSelectExperience: (exp: Experience) => void;
}

const TILE_SIZE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const sinLat = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  const scale = TILE_SIZE * Math.pow(2, zoom);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale,
  };
}

function worldToLatLng(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

export const NeighborhoodMap: React.FC<NeighborhoodMapProps> = ({
  city,
  neighbourhood,
  centerCoords,
  experiences,
  onSelectExperience,
}) => {
  const areaLabel =
    neighbourhood && city && neighbourhood.toLowerCase() !== city.toLowerCase()
      ? `${neighbourhood}, ${city}`
      : city || neighbourhood || 'this area';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 800, height: 460 });
  const [selectedIdx, setSelectedIdx] = useState(0);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);

  const hasCenter =
    typeof centerCoords?.lat === 'number' && typeof centerCoords?.lng === 'number';

  const expPoints = useMemo(() => {
    const exact = experiences
      .map((exp) => {
        const firstLoc = exp.locations.find(
          (l) => typeof l.lat === 'number' && typeof l.lng === 'number'
        );
        if (firstLoc && typeof firstLoc.lat === 'number' && typeof firstLoc.lng === 'number') {
          return { exp, lat: firstLoc.lat, lng: firstLoc.lng };
        }
        return null;
      })
      .filter((p): p is { exp: Experience; lat: number; lng: number } => p !== null);

    if (exact.length > 0) return exact;
    if (hasCenter) {
      return experiences.map((exp, idx) => ({
        exp,
        lat: (centerCoords!.lat as number) + ((idx % 3) - 1) * 0.004,
        lng: (centerCoords!.lng as number) + ((idx % 2) === 0 ? 0.004 : -0.004),
      }));
    }
    return [];
  }, [experiences, hasCenter, centerCoords]);

  const initialView = useMemo(() => {
    if (expPoints.length === 0) {
      return {
        lat: hasCenter ? (centerCoords!.lat as number) : 12.9719,
        lng: hasCenter ? (centerCoords!.lng as number) : 77.6412,
        zoom: 14,
      };
    }
    const lats = expPoints.map((p) => p.lat);
    const lngs = expPoints.map((p) => p.lng);
    const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
    const midLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
    const spread = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
    const zoom = spread > 0.14 ? 12 : spread > 0.06 ? 13 : spread > 0.025 ? 14 : 15;
    return { lat: midLat, lng: midLng, zoom };
  }, [expPoints, hasCenter, centerCoords]);

  const [view, setView] = useState(initialView);

  useEffect(() => {
    setView(initialView);
    setSelectedIdx(0);
  }, [initialView.lat, initialView.lng, initialView.zoom, areaLabel]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (expPoints.length === 0) {
    return (
      <div className="card-soft rounded-3xl p-10 text-center space-y-2">
        <MapPin className="h-6 w-6 text-[#E85D3F] mx-auto" />
        <p className="text-sm font-semibold text-[#1C1B18]">No map pins for {areaLabel} yet</p>
        <p className="text-xs text-[#5C5951]">
          Try clearing your search filter or choosing another area.
        </p>
      </div>
    );
  }

  const safeIdx = Math.min(selectedIdx, expPoints.length - 1);
  const selected = expPoints[safeIdx];
  const centerWorld = latLngToWorld(view.lat, view.lng, view.zoom);
  const topLeftX = centerWorld.x - size.width / 2;
  const topLeftY = centerWorld.y - size.height / 2;

  const minTileX = Math.floor(topLeftX / TILE_SIZE);
  const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE);
  const minTileY = Math.floor(topLeftY / TILE_SIZE);
  const maxTileY = Math.floor((topLeftY + size.height) / TILE_SIZE);
  const maxTileIdx = Math.pow(2, view.zoom);

  const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
  for (let tx = minTileX; tx <= maxTileX; tx++) {
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      if (ty < 0 || ty >= maxTileIdx) continue;
      const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
      tiles.push({
        key: `${view.zoom}_${tx}_${ty}`,
        url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${view.zoom}/${ty}/${wrappedX}`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startCenterX: centerWorld.x,
      startCenterY: centerWorld.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const next = worldToLatLng(
      dragRef.current.startCenterX - dx,
      dragRef.current.startCenterY - dy,
      view.zoom
    );
    setView((v) => ({ ...v, lat: next.lat, lng: next.lng }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const focusPoint = (idx: number) => {
    setSelectedIdx(idx);
    const pt = expPoints[idx];
    if (pt) {
      setView((v) => ({ ...v, lat: pt.lat, lng: pt.lng }));
    }
  };

  const selLoc = selected.exp.locations[0];
  const selMapsUrl = selLoc?.googleMapsUrl || selected.exp.googleMapsUrl;
  const selRatingMatch = selected.exp.subtitle?.match(/(\d\.\d★(?:\s*·\s*[\d,]+\s*reviews)?)/);
  const selRating = selRatingMatch ? selRatingMatch[1] : null;

  return (
    <div className="space-y-4">
      <div className="card-soft rounded-[2rem] overflow-hidden">
        {/* Interactive Street Map Canvas */}
        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full h-[380px] sm:h-[480px] bg-[#EDE9E0] overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
          role="application"
          aria-label={`Interactive map of spots around ${areaLabel}`}
        >
          {/* Real Street Map Tiles */}
          {tiles.map((t) => (
            <img
              key={t.key}
              src={t.url}
              alt=""
              draggable={false}
              className="absolute w-[256px] h-[256px] max-w-none pointer-events-none opacity-95 saturate-[0.88]"
              style={{ left: `${t.left}px`, top: `${t.top}px` }}
            />
          ))}

          {/* Top Left Area Badge */}
          <div className="absolute top-3.5 left-3.5 z-20 glass-pill rounded-full px-3.5 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#1C1B18]">
            <MapPin className="h-3.5 w-3.5 text-[#E85D3F]" />
            <span className="truncate max-w-[180px] sm:max-w-xs">{areaLabel}</span>
          </div>

          {/* Top Right Zoom & Recenter Controls */}
          <div className="absolute top-3.5 right-3.5 z-20 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setView((v) => ({ ...v, zoom: Math.min(18, v.zoom + 1) }))}
              aria-label="Zoom in"
              className="h-9 w-9 rounded-full glass-pill flex items-center justify-center text-[#1C1B18] hover:bg-white/85"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView((v) => ({ ...v, zoom: Math.max(10, v.zoom - 1) }))}
              aria-label="Zoom out"
              className="h-9 w-9 rounded-full glass-pill flex items-center justify-center text-[#1C1B18] hover:bg-white/85"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView(initialView)}
              aria-label="Recenter map"
              className="h-9 w-9 rounded-full glass-pill flex items-center justify-center text-[#1F6E52] hover:bg-white/85"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          </div>

          {/* Interactive Numbered Pins */}
          {expPoints.map(({ exp, lat, lng }, idx) => {
            const ptWorld = latLngToWorld(lat, lng, view.zoom);
            const left = ptWorld.x - topLeftX;
            const top = ptWorld.y - topLeftY;
            if (left < -40 || left > size.width + 40 || top < -40 || top > size.height + 40) {
              return null;
            }
            const isActive = idx === safeIdx;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => focusPoint(idx)}
                aria-label={`Select spot ${idx + 1}: ${exp.title}`}
                aria-pressed={isActive}
                style={{ left: `${left}px`, top: `${top}px` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full font-display font-bold tabular-nums transition-all cursor-pointer ${
                  isActive
                    ? 'z-20 h-11 w-11 bg-[#E85D3F] text-white text-sm border-2 border-white shadow-[0_6px_22px_rgba(232,93,63,0.48)] ring-4 ring-[#E85D3F]/25 scale-105'
                    : 'z-10 h-9 w-9 bg-white/95 text-[#1C1B18] text-xs border-2 border-[#E85D3F] shadow-md hover:scale-105'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}

          {/* Single Prominent Frosted Glass Preview Card */}
          <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-4 sm:bottom-4 sm:w-[390px] z-20 glass-modal rounded-2xl p-3 flex items-center gap-3">
            <img
              src={resolveExperienceImage(selected.exp.imageKey)}
              alt={selected.exp.title}
              referrerPolicy="no-referrer"
              className="h-20 w-20 rounded-xl object-cover shrink-0 bg-white/40"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#E85D3F] tabular-nums">
                  Stop {safeIdx + 1}
                </span>
                {selRating && (
                  <span className="font-semibold text-[#1F6E52] tabular-nums truncate">
                    {selRating}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-[#1C1B18] leading-snug line-clamp-1">
                {selLoc?.name || selected.exp.title}
              </h3>
              <p className="text-[11px] text-[#5C5951] tabular-nums truncate">
                {selected.exp.durationLabel} · {selected.exp.budgetLabel}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onSelectExperience(selected.exp)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E85D3F] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#D44E32] whitespace-nowrap"
                >
                  Details <ArrowUpRight className="h-3 w-3" />
                </button>
                {selMapsUrl && (
                  <a
                    href={selMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full glass-pill px-3 py-1 text-[11px] font-semibold text-[#1F6E52] whitespace-nowrap"
                  >
                    Maps <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Attribution */}
        <div className="px-4 py-1.5 text-[10px] text-[#7B776D] flex items-center justify-between border-t border-white/50">
          <span>Drag to pan · tap a pin to preview</span>
          <span>Tiles © Esri · OpenStreetMap</span>
        </div>
      </div>

      {/* Mobile-friendly horizontal snap strip of spots */}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
        {expPoints.map(({ exp }, idx) => {
          const isActive = idx === safeIdx;
          const locName = exp.locations[0]?.name || exp.title;
          return (
            <button
              key={exp.id}
              type="button"
              onClick={() => focusPoint(idx)}
              className={`snap-start shrink-0 flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition-all max-w-[230px] ${
                isActive
                  ? 'glass-pill-active ring-1 ring-[#E85D3F]/40'
                  : 'glass-pill hover:bg-white/70'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                  isActive ? 'bg-[#E85D3F] text-white' : 'bg-[#1C1B18]/10 text-[#1C1B18]'
                }`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-[#1C1B18] truncate">{locName}</span>
                <span className="block text-[10px] text-[#5C5951] tabular-nums truncate">
                  {exp.durationLabel} · {exp.budgetLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
