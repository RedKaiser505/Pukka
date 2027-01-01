import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { UserAccount } from '../types/marketplace';
import { DEMO_ADMIN_ID, DEMO_BUYER_ID, DEMO_SELLER_ID } from '../lib/seedData';
import { isValidPhone, isValidPinCode } from '../lib/pricing';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignup: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    city: string;
    state: string;
    addressLine1: string;
    pinCode: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onDemoSignIn: (userId: string) => void;
  users: UserAccount[];
}

export function AuthModal({
  open,
  onClose,
  onLogin,
  onSignup,
  onDemoSignIn,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [addressLine1, setAddressLine1] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        if (!email.trim() || !password) {
          setError('Enter both your email and password.');
          return;
        }
        const res = await onLogin(email.trim(), password);
        if (!res.ok) {
          setError(res.error || 'Could not sign in.');
          return;
        }
        onClose();
      } else {
        if (name.trim().length < 2) {
          setError('Please enter your full name.');
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          setError('Enter a valid email address.');
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        if (!isValidPhone(phone)) {
          setError('Enter a valid 10-digit Indian mobile number.');
          return;
        }
        if (!addressLine1.trim() || !isValidPinCode(pinCode)) {
          setError('Enter a street address and valid 6-digit Indian pin code.');
          return;
        }
        const res = await onSignup({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.replace(/\D/g, '').slice(-10),
          city: city.trim(),
          state: stateName.trim(),
          addressLine1: addressLine1.trim(),
          pinCode: pinCode.trim(),
        });
        if (!res.ok) {
          setError(res.error || 'Could not create account.');
          return;
        }
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 shadow-xl animate-soft-reveal max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {mode === 'signin' ? 'Sign in to Pukka' : 'Create your Pukka account'}
            </h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
              Buy, bid, negotiate, and ship verified electronics with escrow.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="rounded-md p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'signin'
                ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Full name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Siddharth Verma"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Email address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.in"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              required
            />
          </div>

          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Mobile (+91)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9845012345"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Pin code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="560038"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Pickup / Delivery address
                </label>
                <input
                  type="text"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  placeholder="Flat, building, street area"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
              </div>
            </>
          )}

          {error && (
            <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#0F766E] py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors"
          >
            {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Quick demo accounts for instant testing */}
        <div className="mt-5 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
            <span>Quick local demo accounts</span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onDemoSignIn(DEMO_SELLER_ID);
                onClose();
              }}
              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] px-2.5 py-2 text-left hover:border-[#0F766E] dark:hover:border-[#2DD4BF] hover:bg-[#F0FDFA] dark:hover:bg-[#042F2E]/60 transition-colors"
            >
              <span className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Rohan</span>
              <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">Seller</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDemoSignIn(DEMO_BUYER_ID);
                onClose();
              }}
              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] px-2.5 py-2 text-left hover:border-[#0F766E] dark:hover:border-[#2DD4BF] hover:bg-[#F0FDFA] dark:hover:bg-[#042F2E]/60 transition-colors"
            >
              <span className="block text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Ananya</span>
              <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">Buyer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDemoSignIn(DEMO_ADMIN_ID);
                onClose();
              }}
              className="rounded-lg border border-[#99F6E4] dark:border-[#115E59] bg-[#F0FDFA] dark:bg-[#042F2E]/60 px-2.5 py-2 text-left hover:border-[#0F766E] dark:hover:border-[#2DD4BF] transition-colors"
            >
              <span className="block text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF]">Priya</span>
              <span className="block text-[11px] text-[#0F766E]/80">Admin</span>
            </button>
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            Accounts, listings, offers, and orders are stored securely in your browser. Passwords are
            hashed with SHA-256.
          </p>
        </div>
      </div>
    </div>
  );
}
