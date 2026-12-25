import React, { useMemo, useState } from 'react';
import { Lock, Users, Plus, Trash2, X } from 'lucide-react';
import type { MemoryEntry, MemoryPrivacy } from '../shared/types';
import { resolveExperienceImage } from '../shared/images';

interface MemoryLaneViewProps {
  memories: MemoryEntry[];
  defaultCity: string;
  defaultNeighbourhood: string;
  defaultPrivacy: MemoryPrivacy;
  ownerId: string;
  onCreateMemory: (memory: MemoryEntry) => void;
  onUpdatePrivacy: (id: string, privacy: MemoryPrivacy) => void;
  onDeleteMemory: (id: string) => void;
}

const IMAGE_KEYS = ['lake', 'pottery', 'dessert', 'market', 'vinyl', 'hero'] as const;

export const MemoryLaneView: React.FC<MemoryLaneViewProps> = ({
  memories,
  defaultCity,
  defaultNeighbourhood,
  defaultPrivacy,
  ownerId,
  onCreateMemory,
  onUpdatePrivacy,
  onDeleteMemory,
}) => {
  const [selectedAlbum, setSelectedAlbum] = useState('All');
  const [showComposer, setShowComposer] = useState(false);

  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [locationLabel, setLocationLabel] = useState(`${defaultNeighbourhood}, ${defaultCity}`);
  const [album, setAlbum] = useState('Weekend Highlights');
  const [privacy, setPrivacy] = useState<MemoryPrivacy>(defaultPrivacy);
  const [imageRef, setImageRef] = useState<(typeof IMAGE_KEYS)[number]>('hero');

  const albums = useMemo(
    () => ['All', ...Array.from(new Set(memories.map((m) => m.album || 'Highlights')))],
    [memories]
  );

  const filtered = useMemo(
    () =>
      selectedAlbum === 'All'
        ? memories
        : memories.filter((m) => (m.album || 'Highlights') === selectedAlbum),
    [memories, selectedAlbum]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateMemory({
      id: `mem-${Date.now()}`,
      ownerId,
      title: title.trim(),
      note: note.trim(),
      date,
      locationLabel: locationLabel.trim() || `${defaultNeighbourhood}, ${defaultCity}`,
      neighbourhood: defaultNeighbourhood,
      album: album.trim() || 'Highlights',
      privacy,
      imageRef,
    });
    setTitle('');
    setNote('');
    setShowComposer(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1B18] tracking-tight">Memory Lane</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowComposer(true)}
          className="inline-flex items-center gap-2 rounded-full glass-pill px-4 py-2.5 text-xs font-semibold text-[#1C1B18] hover:bg-white/75 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Add note
        </button>
      </div>

      {/* Album Filter Bar */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1">
        {albums.map((alb) => (
          <button
            key={alb}
            type="button"
            onClick={() => setSelectedAlbum(alb)}
            className={`rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedAlbum === alb
                ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                : 'border-[#EAE7DF] bg-white text-[#1C1B18] hover:border-[#DCD7CC]'
            }`}
          >
            {alb}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="card-soft rounded-3xl p-12 text-center space-y-3">
          <p className="text-base font-bold text-[#1C1B18]">No memories in this album yet.</p>
          <p className="text-sm text-[#66635B]">
            Start an outing and snap a photo — it will appear right here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {filtered.map((mem) => {
            const hasRealPhoto = Boolean(mem.photoDataUrl);
            const imgSrc = mem.photoDataUrl || resolveExperienceImage(
              (IMAGE_KEYS.includes(mem.imageRef as any) ? mem.imageRef : 'hero') as any
            );
            return (
              <article
                key={mem.id}
                className="flex flex-col card-soft rounded-[2rem] overflow-hidden"
              >
                <div className="relative aspect-[16/10] bg-[#F3F1EB]">
                  <img
                    src={imgSrc}
                    alt={mem.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4">
                    {hasRealPhoto ? (
                      <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#1F6E52] shadow-sm">
                        Your photo
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[#66635B] shadow-sm">
                        Recap cover
                      </span>
                    )}
                  </div>
                  <span className="absolute bottom-3.5 left-5 text-xs font-medium text-white/95">
                    {mem.date} · {mem.album}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6 sm:p-8 space-y-3">
                  <div>
                    <h2 className="text-xl sm:text-[1.4rem] font-extrabold text-[#1C1B18] leading-snug">{mem.title}</h2>
                    <p className="mt-1 text-sm font-medium text-[#66635B]">{mem.locationLabel}</p>
                  </div>
                  {mem.note && (
                    <p className="text-base text-[#4F4C45] leading-relaxed">{mem.note}</p>
                  )}

                  <div className="mt-auto pt-4 border-t border-[#F0EDE6] flex flex-wrap items-center justify-between gap-2.5 text-sm">
                    <div className="flex items-center gap-2">
                      {mem.privacy === 'private' ? (
                        <Lock className="h-4 w-4 text-[#66635B] shrink-0" />
                      ) : (
                        <Users className="h-4 w-4 text-[#1F6E52] shrink-0" />
                      )}
                      <select
                        aria-label={`Privacy for ${mem.title}`}
                        value={mem.privacy}
                        onChange={(e) => onUpdatePrivacy(mem.id, e.target.value as MemoryPrivacy)}
                        className="min-h-[38px] rounded-full bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-1.5 text-sm font-medium text-[#1C1B18]"
                      >
                        <option value="private">Private</option>
                        <option value="friends">Friends only</option>
                        <option value="shared_album">Shared album</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(mem.id)}
                      aria-label={`Delete memory ${mem.title}`}
                      className="inline-flex items-center gap-1.5 text-[#66635B] hover:text-red-600 font-semibold min-h-[40px] px-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showComposer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Add memory"
          onClick={() => setShowComposer(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EAE7DF] shrink-0">
              <h2 className="text-lg font-bold text-[#1C1B18]">Add a quick note</h2>
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                aria-label="Close memory composer"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE7DF] text-[#66635B] hover:text-[#1C1B18]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 pb-safe">
              <label className="block">
                <span className="text-xs font-medium text-[#66635B]">Title</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Rainy evening dessert stop"
                  className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#66635B]">Date</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#66635B]">Album</span>
                  <input
                    type="text"
                    value={album}
                    onChange={(e) => setAlbum(e.target.value)}
                    placeholder="Highlights"
                    className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-[#66635B]">Location</span>
                <input
                  type="text"
                  required
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#66635B]">Note</span>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What made it memorable?"
                  className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2 text-sm text-[#1C1B18]"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#66635B]">Privacy</span>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as MemoryPrivacy)}
                    className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                  >
                    <option value="private">Private (default)</option>
                    <option value="friends">Friends only</option>
                    <option value="shared_album">Shared album</option>
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="text-xs font-medium text-[#66635B]">Cover theme</span>
                  <select
                    value={imageRef}
                    onChange={(e) => setImageRef(e.target.value as any)}
                    className="mt-1 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18] capitalize"
                  >
                    {IMAGE_KEYS.map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="submit"
                className="min-h-[48px] w-full rounded-full bg-[#E85D3F] py-3 text-sm font-semibold text-white hover:bg-[#D44E32]"
              >
                Save memory
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
