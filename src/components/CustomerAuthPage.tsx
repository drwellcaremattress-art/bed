import { type FormEvent, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, LogIn, UserPlus } from 'lucide-react';
import {
  loginCustomer,
  registerCustomer,
  resetCustomerPassword,
  type CustomerUser,
} from '../lib/customerAuth.ts';

interface CustomerAuthPageProps {
  onAuthenticated: (user: CustomerUser) => void;
  onBack: () => void;
}

export function CustomerAuthPage({ onAuthenticated, onBack }: CustomerAuthPageProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'reset') {
        const msg = await resetCustomerPassword(email, password);
        setNotice(msg);
        setMode('login');
        setPassword('');
      } else {
        const user =
          mode === 'login'
            ? await loginCustomer(email, password)
            : await registerCustomer({ name, email, password, phone });
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="min-h-[75vh] bg-[#FAF6EE] py-14 px-4 flex items-center justify-center">
      <div className="w-full max-w-md bg-white border border-[#E2CFA8] rounded-3xl p-6 sm:p-8 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] hover:text-[#18181B] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to store
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-[#143326] text-[#F5C56B] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#18181B]">
              {mode === 'login'
                ? 'Sign In to Your Profile'
                : mode === 'register'
                  ? 'Create Customer Account'
                  : 'Reset Password'}
            </h1>
            <p className="text-xs text-[#57534E]">
              Sign in required to view your saved addresses, wishlist &amp; orders.
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF6EE] border border-[#E6DFD3] mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#143326] text-white'
                : 'text-[#57534E] hover:text-[#18181B]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#143326] text-white'
                : 'text-[#57534E] hover:text-[#18181B]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]"
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46]"
            >
              {notice}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="cust-name" className="block text-xs font-semibold text-[#18181B] mb-1">
                Full Name *
              </label>
              <input
                id="cust-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Meenakshi Rajan"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm focus:outline-none focus:border-[#143326]"
              />
            </div>
          )}

          <div>
            <label htmlFor="cust-email" className="block text-xs font-semibold text-[#18181B] mb-1">
              Email Address *
            </label>
            <input
              id="cust-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm focus:outline-none focus:border-[#143326]"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="cust-phone" className="block text-xs font-semibold text-[#18181B] mb-1">
                Phone Number
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 00000"
                className="w-full h-11 px-3.5 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm focus:outline-none focus:border-[#143326]"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="cust-password" className="block text-xs font-semibold text-[#18181B]">
                {mode === 'reset' ? 'New Password *' : 'Password *'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError('');
                    setNotice('');
                  }}
                  className="text-[11px] font-medium text-[#143326] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="cust-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E6E4DE] bg-[#FAFAF8] text-sm focus:outline-none focus:border-[#143326]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-full bg-[#143326] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1E4735] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {mode === 'login' ? (
              <>
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Signing in…' : 'Sign In to Profile'}</span>
              </>
            ) : mode === 'register' ? (
              <>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Creating Account…' : 'Create Account & Continue'}</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                <span>{loading ? 'Updating…' : 'Update Password'}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
