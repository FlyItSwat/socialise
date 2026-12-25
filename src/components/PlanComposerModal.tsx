import React, { useState } from 'react';
import {
  X,
  Check,
  Share2,
  Copy,
  Backpack,
  MapPin,
  ExternalLink,
  Play,
  Plus,
} from 'lucide-react';
import type {
  CompanyType,
  Experience,
  FriendConnection,
  FriendGroup,
  Plan,
} from '../shared/types';

interface PlanComposerModalProps {
  experience: Experience;
  friends: FriendConnection[];
  groups: FriendGroup[];
  ownerId: string;
  onClose: () => void;
  onCreatePlan: (plan: Plan, startImmediately?: boolean) => void;
}

const DEFAULT_CARRY = ['Water bottle', 'Comfortable shoes', 'Charged phone', 'Light layer or umbrella'];

export const PlanComposerModal: React.FC<PlanComposerModalProps> = ({
  experience,
  friends,
  groups,
  ownerId,
  onClose,
  onCreatePlan,
}) => {
  const defaultDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('16:00');
  const [companyType, setCompanyType] = useState<CompanyType>('friend');
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groups[0]?.id || '');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [carryList, setCarryList] = useState<string[]>(
    experience.thingsToCarry && experience.thingsToCarry.length > 0
      ? experience.thingsToCarry
      : DEFAULT_CARRY
  );
  const [checkedCarry, setCheckedCarry] = useState<string[]>([]);
  const [customCarry, setCustomCarry] = useState('');
  const [createdPlan, setCreatedPlan] = useState<Plan | null>(null);
  const [copied, setCopied] = useState(false);

  const primaryLoc = experience.locations[0];
  const mapsUrl = primaryLoc?.googleMapsUrl || experience.googleMapsUrl || primaryLoc?.sourceUrl || null;

  const toggleFriend = (username: string) => {
    setSelectedFriends((prev) =>
      prev.includes(username) ? prev.filter((u) => u !== username) : [...prev, username]
    );
  };

  const toggleCarry = (item: string) => {
    setCheckedCarry((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleAddCarry = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customCarry.trim();
    if (!cleaned || carryList.includes(cleaned)) return;
    setCarryList((prev) => [...prev, cleaned]);
    setCustomCarry('');
  };

  const buildPlan = (): Plan => {
    const token = `soc-${Math.random().toString(36).slice(2, 10)}`;
    const groupObj = groups.find((g) => g.id === selectedGroupId);
    const participants =
      companyType === 'solo'
        ? []
        : companyType === 'group' && groupObj
          ? groupObj.memberUsernames
          : selectedFriends;

    return {
      id: `plan-${Date.now()}`,
      ownerId,
      experienceId: experience.id,
      title: experience.title,
      coverImage: experience.imageKey,
      date,
      time,
      neighbourhood: experience.neighbourhood,
      companyType,
      ...(companyType === 'group' && selectedGroupId ? { groupId: selectedGroupId } : {}),
      participants,
      status: companyType === 'solo' ? 'confirmed' : 'proposed',
      budgetEstimate: experience.budgetLabel,
      durationLabel: experience.durationLabel,
      shareToken: token,
      notes: notes.trim(),
      proofStatus: 'none',
      thingsToCarry: carryList,
      checkedCarry,
      experienceSnapshot: experience,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const plan = buildPlan();
    onCreatePlan(plan, false);
    setCreatedPlan(plan);
  };

  const handleStartNow = () => {
    const plan = buildPlan();
    onCreatePlan(plan, true);
  };

  const shareText = createdPlan
    ? `Let's do "${createdPlan.title}" on ${createdPlan.date} at ${createdPlan.time} (${createdPlan.neighbourhood}, ${createdPlan.budgetEstimate}).${mapsUrl ? ` Location: ${mapsUrl}` : ''} Pack: ${carryList.slice(0, 4).join(', ')}.`
    : '';
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Plan this experience"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[#EAE7DF] shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#1C1B18] truncate">
              {createdPlan ? 'You’re all set!' : 'Plan this outing'}
            </h2>
            {!createdPlan && (
              <p className="text-xs text-[#66635B] truncate">{experience.neighbourhood} · {experience.durationLabel}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan composer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAE7DF] text-[#66635B] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {createdPlan ? (
          <div className="p-5 sm:p-6 space-y-5 overflow-y-auto pb-safe">
            <div className="rounded-2xl bg-[#E9F4EF] border border-[#1F6E52]/20 p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#1F6E52]">
                Saved to your plans · {createdPlan.date} at {createdPlan.time}
              </p>
              <h3 className="text-base font-bold text-[#1C1B18]">{createdPlan.title}</h3>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6E52] hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Open in Google Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => onCreatePlan(createdPlan, true)}
                className="min-h-[46px] inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1F6E52] px-4 py-3 text-sm font-semibold text-white hover:bg-[#175841]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Experience now
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bg-[#E85D3F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#D44E32]"
              >
                <Share2 className="h-4 w-4" />
                WhatsApp
              </a>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#EAE7DF] bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-[#1C1B18] hover:bg-[#F3F1EB]"
              >
                {copied ? <Check className="h-4 w-4 text-[#1F6E52]" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Invite copied!' : 'Copy invite'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-full border border-[#EAE7DF] py-2.5 text-xs font-semibold text-[#66635B] hover:text-[#1C1B18]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 pb-safe">
            {/* Verified location banner */}
            <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#1C1B18] truncate">{experience.title}</h3>
                <p className="text-xs text-[#66635B] truncate mt-0.5 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#1F6E52] shrink-0" />
                  {primaryLoc?.name || experience.neighbourhood}
                </p>
              </div>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-[#EAE7DF] px-3 py-1.5 text-[11px] font-semibold text-[#1F6E52] hover:bg-[#E9F4EF] shrink-0 whitespace-nowrap"
                >
                  Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Interactive Things to Carry Checklist */}
            <section className="rounded-2xl bg-[#FFF8F5] border border-[#F0D6CE] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1C1B18] flex items-center gap-1.5">
                  <Backpack className="h-4 w-4 text-[#E85D3F]" />
                  Things to carry
                </span>
                <span className="text-[11px] font-medium text-[#66635B] tabular-nums">
                  {checkedCarry.length}/{carryList.length} checked
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {carryList.map((item) => {
                  const isChecked = checkedCarry.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleCarry(item)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        isChecked
                          ? 'border-[#1F6E52]/30 bg-[#E9F4EF] text-[#1F6E52]'
                          : 'border-[#EAE7DF] bg-white text-[#1C1B18] hover:border-[#E85D3F]/50'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isChecked
                            ? 'border-[#1F6E52] bg-[#1F6E52] text-white'
                            : 'border-[#C8C3B8] bg-white'
                        }`}
                      >
                        {isChecked && <Check className="h-3 w-3" />}
                      </span>
                      <span className={isChecked ? 'line-through opacity-80' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customCarry}
                  onChange={(e) => setCustomCarry(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCarry(e as any);
                    }
                  }}
                  placeholder="Add an item to pack..."
                  className="min-w-0 flex-1 rounded-xl border border-[#EAE7DF] bg-white px-3 py-2.5 text-xs text-[#1C1B18] placeholder-[#8A867C] focus:border-[#E85D3F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCarry as any}
                  className="min-h-[42px] inline-flex shrink-0 items-center gap-1 rounded-xl bg-white border border-[#EAE7DF] px-3.5 py-2 text-xs font-semibold text-[#1C1B18] hover:bg-[#F3F1EB] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </section>

            {/* Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block min-w-0">
                <span className="text-xs font-medium text-[#66635B]">When</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18] focus:border-[#E85D3F] focus:outline-none"
                />
              </label>
              <label className="block min-w-0">
                <span className="text-xs font-medium text-[#66635B]">Start time</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18] focus:border-[#E85D3F] focus:outline-none"
                />
              </label>
            </div>

            {/* Company */}
            <div>
              <span className="text-xs font-medium text-[#66635B] block mb-2">Who&apos;s joining?</span>
              <div className="grid grid-cols-3 gap-2">
                {(['solo', 'friend', 'group'] as CompanyType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCompanyType(type)}
                    className={`min-h-[44px] rounded-xl border px-2 sm:px-3 py-2.5 text-xs font-semibold transition-colors ${
                      companyType === type
                        ? 'bg-[#E85D3F] border-[#E85D3F] text-white'
                        : 'bg-[#FAF9F6] border-[#EAE7DF] text-[#1C1B18] hover:bg-[#F3F1EB]'
                    }`}
                  >
                    {type === 'solo' ? 'Just me' : type === 'friend' ? 'With friend' : 'Group'}
                  </button>
                ))}
              </div>
            </div>

            {companyType === 'friend' && friends.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {friends.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFriend(`@${f.friendUsername}`)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                      selectedFriends.includes(`@${f.friendUsername}`)
                        ? 'bg-[#1C1B18] border-[#1C1B18] text-white'
                        : 'bg-white border-[#EAE7DF] text-[#1C1B18]'
                    }`}
                  >
                    {f.friendDisplayName}
                  </button>
                ))}
              </div>
            )}

            {companyType === 'group' && groups.length > 0 && (
              <label className="block">
                <span className="text-xs font-medium text-[#66635B]">Friend group</span>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18]"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.memberUsernames.length} members)
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-[#66635B]">Quick note (optional)</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Meeting point or reminder..."
                className="mt-1.5 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2 text-sm text-[#1C1B18] placeholder-[#8A867C] focus:border-[#E85D3F] focus:outline-none"
              />
            </label>

            {/* Primary Actions */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleStartNow}
                className="min-h-[48px] inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#1F6E52] py-3 text-sm font-semibold text-white hover:bg-[#175841] transition-colors"
              >
                <Play className="h-4 w-4 fill-current" />
                Start now
              </button>
              <button
                type="submit"
                className="min-h-[48px] flex-1 rounded-full bg-[#E85D3F] py-3 text-sm font-semibold text-white hover:bg-[#D44E32] transition-colors"
              >
                Save plan
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
