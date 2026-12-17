import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  formatAuthError,
  resetPassword,
  resolvePostAuthPath,
  signInWithEmail,
  signInWithGoogle,
} from '../firebase/auth';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function LoginPage() {
  useDocumentMeta({
    title: 'Sign In · TAG ME',
    noindex: true,
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get('redirect');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const { user, profile } = await signInWithGoogle('seeker');
      const target = await resolvePostAuthPath(user, profile, requestedRedirect);
      navigate(target, { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const { user, profile } = await signInWithEmail(email, password);
      const target = await resolvePostAuthPath(user, profile, requestedRedirect);
      navigate(target, { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!email.trim()) {
      setError('Enter your email address above first to receive a password reset link.');
      return;
    }
    setError('');
    try {
      await resetPassword(email);
      setInfo('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(formatAuthError(err));
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="apple-card p-7 sm:p-9 tag-animate-fade-scale">
        <img
          src="/assets/aistudio/WhatsApp_Image_2026-12-17_at_17.32.42_b9baf7b6.jpeg"
          alt="TAG ME logo"
          referrerPolicy="no-referrer"
          className="h-16 w-auto rounded-2xl object-contain border border-black/[0.07] bg-[#FAF9F6] p-1 shadow-xs mb-4"
        />
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
          Sign in to TAG ME
        </h1>
        <p className="mt-1.5 text-sm text-[#6E6E73]">
          Manage enquiries, quotations, bookings, and your provider profile.
        </p>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-6 w-full py-2.5 px-4 rounded-full border border-black/[0.09] bg-[#F5F5F7] hover:bg-white text-sm font-semibold text-[#1D1D1F] transition-all cursor-pointer"
        >
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-[#6E6E73]">
          <div className="h-px flex-1 bg-black/[0.08]" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-black/[0.08]" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.co.za"
              className="w-full px-4 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-password" className="text-xs font-semibold text-[#1D1D1F]">
                Password
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-[#0066CC] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-2.5 text-xs text-[#D9534F]"
            >
              {error}
            </div>
          )}
          {info && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-[#EAF6F0] border border-[#21865A]/25 px-4 py-2.5 text-xs text-[#21865A]"
            >
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer shadow-sm"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#6E6E73]">
          New to TAG ME?{' '}
          <Link to="/register" className="font-semibold text-[#0066CC] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
