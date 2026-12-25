import React, { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import type { Plan, ProofStatus } from '../shared/types';
import { XP_AWARDS } from '../shared/xp';

interface CompletionModalProps {
  plan: Plan;
  onClose: () => void;
  onConfirmComplete: (
    plan: Plan,
    proofStatus: ProofStatus,
    proofNote: string,
    saveToMemory: boolean
  ) => void;
}

export const CompletionModal: React.FC<CompletionModalProps> = ({
  plan,
  onClose,
  onConfirmComplete,
}) => {
  const [proofStatus, setProofStatus] = useState<ProofStatus>('self_reported');
  const [proofNote, setProofNote] = useState('');
  const [saveToMemory, setSaveToMemory] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmComplete(plan, proofStatus, proofNote.trim(), saveToMemory);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Complete experience"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EAE7DF] shrink-0">
          <h2 className="text-lg font-bold text-[#1C1B18]">Did you make it happen?</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close completion dialog"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE7DF] text-[#66635B] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 pb-safe">
          <div className="rounded-2xl bg-[#FAF9F6] border border-[#EAE7DF] p-4">
            <p className="text-sm font-bold text-[#1C1B18]">{plan.title}</p>
            <p className="text-xs text-[#66635B] mt-0.5 tabular-nums">
              {plan.date} · {plan.neighbourhood}
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#66635B] block">How would you like to mark it?</span>
            {[
              {
                status: 'self_reported' as ProofStatus,
                title: 'We went!',
                desc: `Quick honour-system check-in · +${XP_AWARDS.self_reported} XP`,
              },
              {
                status: 'evidence_submitted' as ProofStatus,
                title: 'Add a note or booking ref',
                desc: `Optional extra detail · +${XP_AWARDS.evidence_submitted} XP`,
              },
              {
                status: 'partner_verified' as ProofStatus,
                title: 'Venue code',
                desc: `Enter partner code if given · +${XP_AWARDS.partner_verified} XP`,
              },
            ].map((opt) => (
              <button
                key={opt.status}
                type="button"
                onClick={() => setProofStatus(opt.status)}
                className={`w-full text-left rounded-2xl border p-3.5 transition-colors ${
                  proofStatus === opt.status
                    ? 'border-[#1F6E52] bg-[#E9F4EF]'
                    : 'border-[#EAE7DF] bg-white hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#1C1B18]">{opt.title}</span>
                  {proofStatus === opt.status && (
                    <CheckCircle2 className="h-4 w-4 text-[#1F6E52]" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#66635B]">{opt.desc}</p>
              </button>
            ))}
          </div>

          {proofStatus !== 'self_reported' && (
            <label className="block">
              <span className="text-xs font-medium text-[#66635B]">
                {proofStatus === 'partner_verified'
                  ? 'Partner code (demo accepts SOC-VERIFY)'
                  : 'Short note or booking reference'}
              </span>
              <input
                type="text"
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                placeholder={
                  proofStatus === 'partner_verified' ? 'SOC-VERIFY' : 'e.g. Loved the corner table!'
                }
                className="mt-1.5 w-full rounded-xl bg-[#FAF9F6] border border-[#EAE7DF] px-3 py-2.5 text-sm text-[#1C1B18] placeholder-[#8A867C] focus:border-[#E85D3F] focus:outline-none"
              />
            </label>
          )}

          <label className="flex items-center gap-2.5 text-xs font-medium text-[#1C1B18] cursor-pointer">
            <input
              type="checkbox"
              checked={saveToMemory}
              onChange={(e) => setSaveToMemory(e.target.checked)}
              className="h-4 w-4 accent-[#E85D3F] rounded"
            />
            Save a private recap card in Memory Lane
          </label>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-full bg-[#E85D3F] py-3 text-sm font-semibold text-white hover:bg-[#D44E32] transition-colors"
          >
            Complete experience
          </button>
        </form>
      </div>
    </div>
  );
};
