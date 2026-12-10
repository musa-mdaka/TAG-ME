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
    title: 'Sign In · TAG',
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
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-7 sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-[#162D50]">
          Sign in to TAG
        </h1>
        <p className="mt-1.5 text-sm text-[#5B6B82]">
          Manage enquiries, quotations, bookings, and your provider profile.
        </p>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-6 w-full py-2.5 px-4 rounded-lg border border-[#E5EAF0] bg-white hover:bg-[#F7F9FC] text-sm font-semibold text-[#172337] transition-colors cursor-pointer"
        >
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-[#5B6B82]">
          <div className="h-px flex-1 bg-[#E5EAF0]" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-[#E5EAF0]" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#172337] mb-1">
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-password" className="text-xs font-semibold text-[#172337]">
                Password
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-[#FDF0EF] border border-[#D9534F]/25 px-3.5 py-2.5 text-xs text-[#D9534F]"
            >
              {error}
            </div>
          )}
          {info && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg bg-[#EAF6F0] border border-[#21865A]/25 px-3.5 py-2.5 text-xs text-[#21865A]"
            >
              {info}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5B6B82]">
          New to TAG?{' '}
          <Link to="/register" className="font-semibold text-[#162D50] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
