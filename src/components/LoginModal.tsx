import { useState } from 'react';
import { LogOut, UserCheck, X } from 'lucide-react';
import {
  clearLocalUser,
  reportLoginToServer,
  saveLocalUser,
  type LocalUser,
} from '../lib/authLocal';

interface LoginModalProps {
  user: LocalUser | null;
  onClose: () => void;
  onAuthChange: (user: LocalUser | null) => void;
  onOpenOwner: () => void;
}

export function LoginModal({ user, onClose, onAuthChange, onOpenOwner }: LoginModalProps) {
  const [nameInput, setNameInput] = useState(user?.name ?? '');
  const [contactInput, setContactInput] = useState(user?.contact ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = nameInput.trim();
    const c = contactInput.trim();
    if (n.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
    const digits = c.replace(/\D/g, '');
    const looksLikePhone = digits.length >= 10 && digits.length <= 13;
    if (!looksLikeEmail && !looksLikePhone) {
      setError('Please enter a valid email address or 10-digit mobile number.');
      return;
    }
    setError('');
    const saved = saveLocalUser(n, c);
    reportLoginToServer(saved);
    onAuthChange(saved);
    onClose();
  };

  const handleSignOut = () => {
    clearLocalUser();
    onAuthChange(null);
    setNameInput('');
    setContactInput('');
    setError('');
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="login-modal-title" className="text-lg font-semibold text-slate-900">
              {user ? 'Your account' : 'Login to CVNest'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {user
                ? 'You are signed in on this browser.'
                : 'Sign in with your name and email or mobile number.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="header-login-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full name
            </label>
            <input
              id="header-login-name"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="header-login-contact" className="block text-xs font-medium text-slate-700 mb-1">
              Email or Mobile number
            </label>
            <input
              id="header-login-contact"
              type="text"
              value={contactInput}
              onChange={(e) => {
                setContactInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@email.com or 9876543210"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
          >
            <UserCheck className="w-4 h-4" />
            {user ? 'Update details' : 'Login'}
          </button>

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          )}

          <div className="pt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>Saved locally in this browser.</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOwner();
              }}
              className="font-medium text-slate-500 hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Owner dashboard
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
