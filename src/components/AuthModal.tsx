import React, { useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';

interface AuthModalProps {
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onGoogleSignIn }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setLoading(true);
    setError('');
    try {
      await onGoogleSignIn();
      onClose();
    } catch (err: any) {
      setError(
        err?.code === 'auth/popup-closed-by-user'
          ? 'Sign-in window was closed before completing.'
          : err?.message || 'Unable to sign in right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B18]/45 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to SOCIALISE"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[1.75rem] sm:rounded-3xl glass-modal overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#EAE7DF] shrink-0">
          <h2 className="text-lg font-bold text-[#1C1B18]">Welcome back</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE7DF] text-[#66635B] hover:text-[#1C1B18]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto pb-safe">
          <p className="text-sm text-[#66635B] leading-relaxed">
            Sign in with Google to sync your saved places, active plans, friend groups, and private Memory Lane across devices.
          </p>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="min-h-[48px] w-full flex items-center justify-center gap-2.5 rounded-full bg-[#E85D3F] py-3 px-4 text-sm font-semibold text-white hover:bg-[#D44E32] transition-colors disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {loading ? 'Opening Google Sign-In...' : 'Continue with Google'}
          </button>

          {error && (
            <p className="text-xs text-red-700 rounded-xl bg-red-50 border border-red-200 px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-full border border-[#EAE7DF] bg-[#FAF9F6] py-2.5 text-sm font-medium text-[#1C1B18] hover:bg-[#F3F1EB]"
          >
            Keep exploring as guest
          </button>
        </div>
      </div>
    </div>
  );
};
