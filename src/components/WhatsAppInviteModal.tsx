import React, { useState } from 'react';
import { X, MessageCircle, Copy, Check, ExternalLink } from 'lucide-react';
import { buildWhatsAppLink, formatWhatsAppDigits } from '../shared/moods';

export interface WhatsAppRecipient {
  id: string;
  displayName: string;
  username: string;
  photoUrl?: string;
  whatsappNumber?: string;
}

interface WhatsAppInviteModalProps {
  title: string;
  recipients: WhatsAppRecipient[];
  defaultMessage?: string;
  onClose: () => void;
}

const QUICK_TEMPLATES = [
  {
    id: 'meal',
    label: 'Meal out',
    text: 'Hey! Free for a meal together soon? Found a great spot we should try.',
  },
  {
    id: 'coffee',
    label: 'Coffee & talk',
    text: 'Want to grab a slow coffee and catch up this week?',
  },
  {
    id: 'call',
    label: 'Quick call',
    text: 'Hey! Free for a quick catch-up call when you have 10 minutes?',
  },
  {
    id: 'plan',
    label: 'Outing idea',
    text: 'Put together a fun outing plan for us — let me know what day works!',
  },
];

export const WhatsAppInviteModal: React.FC<WhatsAppInviteModalProps> = ({
  title,
  recipients,
  defaultMessage,
  onClose,
}) => {
  const [message, setMessage] = useState(
    defaultMessage || QUICK_TEMPLATES[0].text
  );
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Send WhatsApp message to ${title}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-[1.75rem] sm:rounded-[2rem] glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/60 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageCircle className="h-4 w-4 text-[#16A34A] shrink-0" />
            <h2 className="text-base font-extrabold text-[#1C1B18] truncate">
              WhatsApp · {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp modal"
            className="h-10 w-10 shrink-0 rounded-full glass-pill flex items-center justify-center text-[#5C5951] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 pb-safe">
          <div className="flex flex-wrap gap-2">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setMessage(tpl.text)}
                className="min-h-[38px] rounded-full glass-pill px-3.5 py-1.5 text-xs font-semibold text-[#1C1B18] hover:border-[#16A34A]/50 hover:text-[#15803D]"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wa-message-box" className="text-xs font-semibold text-[#5C5951]">
              One message for everyone
            </label>
            <textarea
              id="wa-message-box"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-2xl glass-input px-4 py-3 text-sm text-[#1C1B18] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F6E52] hover:underline"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied for your group chat' : 'Copy message for a WhatsApp group chat'}
            </button>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#1C1B18]">
              Send directly ({recipients.length})
            </p>
            {recipients.length === 0 ? (
              <p className="text-xs text-[#5C5951] glass-subcard rounded-2xl p-4">
                No connected friends in this selection yet — use Copy above to paste straight into any WhatsApp chat.
              </p>
            ) : (
              recipients.map((r) => {
                const hasPhone = formatWhatsAppDigits(r.whatsappNumber).length >= 8;
                const url = buildWhatsAppLink(r.whatsappNumber, message);
                return (
                  <div
                    key={r.id}
                    className="glass-subcard rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-[#FFF0EB] border border-white flex items-center justify-center font-bold text-xs text-[#E85D3F] shrink-0 overflow-hidden">
                        {r.photoUrl ? (
                          <img
                            src={r.photoUrl}
                            alt={r.displayName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          r.displayName.slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1C1B18] truncate">
                          {r.displayName}
                        </p>
                        <p className="text-[11px] text-[#5C5951] truncate">
                          {hasPhone ? r.whatsappNumber : `@${r.username} · no number saved yet`}
                        </p>
                      </div>
                    </div>

                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                        hasPhone
                          ? 'bg-[#16A34A] text-white hover:bg-[#15803D]'
                          : 'glass-pill text-[#1C1B18] hover:bg-white/85'
                      }`}
                    >
                      {hasPhone ? 'Send' : 'Share'}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
