import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Users, UserPlus, Check, Sparkles, MessageCircle } from 'lucide-react';
import type { FriendConnection, FriendGroup } from '../shared/types';

interface CompanyPickerModalProps {
  mode: 'friend' | 'group';
  friends: FriendConnection[];
  groups: FriendGroup[];
  selectedFriendIds: string[];
  selectedGroupId: string;
  onConfirmFriends: (ids: string[]) => void;
  onConfirmGroup: (groupId: string) => void;
  onOpenFriendsProfile?: () => void;
  onMessageSelection?: (mode: 'friend' | 'group', idsOrGroupId: string | string[]) => void;
  onClose: () => void;
}

export const CompanyPickerModal: React.FC<CompanyPickerModalProps> = ({
  mode,
  friends,
  groups,
  selectedFriendIds,
  selectedGroupId,
  onConfirmFriends,
  onConfirmGroup,
  onOpenFriendsProfile,
  onMessageSelection,
  onClose,
}) => {
  const [draftFriendIds, setDraftFriendIds] = useState<string[]>(selectedFriendIds);
  const [draftGroupId, setDraftGroupId] = useState<string>(selectedGroupId);

  const toggleFriend = (id: string) => {
    setDraftFriendIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'friend' ? 'Choose who you are going with' : 'Choose your group'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-[1.75rem] sm:rounded-[2rem] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/60">
          <div className="flex items-center gap-2 min-w-0">
            {mode === 'friend' ? (
              <UserPlus className="h-4 w-4 text-[#E85D3F] shrink-0" />
            ) : (
              <Users className="h-4 w-4 text-[#E85D3F] shrink-0" />
            )}
            <h2 className="text-base sm:text-lg font-extrabold text-[#1C1B18] truncate">
              {mode === 'friend' ? 'Choose your friend' : 'Choose your group'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="h-10 w-10 shrink-0 rounded-full glass-pill flex items-center justify-center text-[#5C5951] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3">
          <p className="text-xs text-[#5C5951] leading-relaxed">
            {mode === 'friend'
              ? 'Pick one or more friends. Plans will blend your personality with theirs.'
              : 'Select a group so plans match the group’s shared personality, budget, and dietary needs.'}
          </p>

          {mode === 'friend' && (
            <>
              {friends.length === 0 ? (
                <div className="glass-subcard rounded-2xl p-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#1C1B18]">No friends added yet</p>
                  <p className="text-xs text-[#5C5951]">
                    Send a friend request by @username in your Profile to plan together.
                  </p>
                  {onOpenFriendsProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenFriendsProfile();
                      }}
                      className="rounded-full bg-[#E85D3F] px-5 py-2 text-xs font-semibold text-white"
                    >
                      Go to Friends
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {friends.map((f) => {
                    const active = draftFriendIds.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFriend(f.id)}
                        className={`w-full text-left rounded-2xl p-4 transition-all flex items-start justify-between gap-3 ${
                          active
                            ? 'bg-[#FFF0EB]/90 border border-[#E85D3F]/60 shadow-sm'
                            : 'glass-subcard hover:bg-white/65'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="h-11 w-11 rounded-full bg-white/90 border border-white flex items-center justify-center font-bold text-[#E85D3F] shrink-0 overflow-hidden shadow-sm">
                            {f.friendPhotoUrl ? (
                              <img
                                src={f.friendPhotoUrl}
                                alt={f.friendDisplayName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              f.friendDisplayName.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-bold text-[#1C1B18] truncate">
                              {f.friendDisplayName}
                            </p>
                            <p className="text-[11px] text-[#5C5951] truncate">
                              @{f.friendUsername}
                              {f.friendCity ? ` · ${f.friendCity}` : ''}
                              {f.whatsappNumber ? ' · WhatsApp ready' : ''}
                            </p>
                            {f.personality ? (
                              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F6E52]">
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span className="truncate">{f.personality.archetype}</span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-[#7B776D]">
                                Personality will blend once they build theirs
                              </p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            active
                              ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                              : 'border-[#CFC9BC] bg-white/60'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {mode === 'group' && (
            <>
              {groups.length === 0 ? (
                <div className="glass-subcard rounded-2xl p-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#1C1B18]">No groups yet</p>
                  <p className="text-xs text-[#5C5951]">
                    Create a friend group in Profile to give it a shared personality.
                  </p>
                  {onOpenFriendsProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenFriendsProfile();
                      }}
                      className="rounded-full bg-[#E85D3F] px-5 py-2 text-xs font-semibold text-white"
                    >
                      Create a group
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {groups.map((g) => {
                    const active = draftGroupId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setDraftGroupId(g.id)}
                        className={`w-full text-left rounded-2xl p-4 transition-all space-y-2 ${
                          active
                            ? 'bg-[#FFF0EB]/90 border border-[#E85D3F]/60 shadow-sm'
                            : 'glass-subcard hover:bg-white/65'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#1C1B18] truncate">{g.name}</p>
                            <p className="text-[11px] text-[#5C5951] truncate">
                              {g.memberUsernames.length} members · {g.budgetLimit}
                              {g.dietaryNotes ? ` · ${g.dietaryNotes}` : ''}
                            </p>
                          </div>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-[#E85D3F] bg-[#E85D3F] text-white'
                                : 'border-[#CFC9BC] bg-white/60'
                            }`}
                          >
                            {active && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </div>
                        {g.personality ? (
                          <div className="space-y-1">
                            <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F6E52]">
                              <Sparkles className="h-3 w-3 shrink-0" />
                              {g.personality.archetype}
                            </p>
                            <p className="text-[11px] text-[#42403A] line-clamp-2 leading-relaxed">
                              {g.personality.summary}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] text-[#7B776D]">
                            {g.sharedInterests.length > 0
                              ? `Vibes: ${g.sharedInterests.join(', ')}`
                              : 'Build this group’s personality in Profile for richer plans'}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-5 sm:px-6 py-4 pb-safe border-t border-white/60 flex flex-wrap items-center justify-between gap-2.5 bg-white/50">
          {onMessageSelection &&
          ((mode === 'friend' && draftFriendIds.length > 0) ||
            (mode === 'group' && Boolean(draftGroupId))) ? (
            <button
              type="button"
              onClick={() =>
                onMessageSelection(mode, mode === 'friend' ? draftFriendIds : draftGroupId)
              }
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/15 border border-[#25D366]/40 px-3.5 py-2 text-xs font-semibold text-[#128C4A] hover:bg-[#25D366]/25"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </button>
          ) : (
            <span className="hidden sm:inline" />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-full glass-pill px-4 py-2 text-xs font-semibold text-[#5C5951]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={mode === 'friend' ? draftFriendIds.length === 0 : !draftGroupId}
              onClick={() => {
                if (mode === 'friend') onConfirmFriends(draftFriendIds);
                else onConfirmGroup(draftGroupId);
                onClose();
              }}
              className="min-h-[44px] rounded-full bg-[#E85D3F] px-5 py-2 text-xs font-semibold text-white shadow-[0_6px_18px_rgba(232,93,63,0.28)] hover:bg-[#D44E32] disabled:opacity-50"
            >
              {mode === 'friend'
                ? draftFriendIds.length > 1
                  ? `Plan with ${draftFriendIds.length} friends`
                  : 'Use selection'
                : 'Use this group'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
