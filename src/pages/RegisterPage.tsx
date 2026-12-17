import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import {
  formatAuthError,
  registerWithEmail,
  signInWithGoogle,
} from '../firebase/auth';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.'),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z.string(),
    role: z.enum(['seeker', 'provider']),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  useDocumentMeta({
    title: 'Create Account · TAG ME',
    noindex: true,
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<'seeker' | 'provider'>(
    searchParams.get('role') === 'provider' ? 'provider' : 'seeker'
  );
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle(role);
      navigate(role === 'provider' ? '/become-provider' : '/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      confirmPassword,
      role,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check your input fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerWithEmail({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        role: parsed.data.role,
      });
      setSuccessMsg(
        res.verificationSent
          ? 'Account created. We sent a verification link to your email — verify your email to unlock enquiries, bookings, and provider listings.'
          : 'Account created. Please verify your email in your dashboard.'
      );
      setTimeout(() => {
        navigate(role === 'provider' ? '/become-provider' : '/dashboard');
      }, 1400);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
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
          Create your TAG ME account
        </h1>
        <p className="mt-1.5 text-sm text-[#6E6E73]">
          Join as a customer looking for services or register as a service provider.
        </p>

        <div
          role="group"
          aria-label="Account role"
          className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F5F5F7] border border-black/[0.06]"
        >
          <button
            type="button"
            aria-pressed={role === 'seeker'}
            onClick={() => setRole('seeker')}
            className={`py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              role === 'seeker'
                ? 'bg-[#1D1D1F] text-white shadow-sm'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Find Services
          </button>
          <button
            type="button"
            aria-pressed={role === 'provider'}
            onClick={() => setRole('provider')}
            className={`py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              role === 'provider'
                ? 'bg-[#0066CC] text-white shadow-sm'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Offer Services
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-5 w-full py-2.5 px-4 rounded-full border border-black/[0.09] bg-[#F5F5F7] hover:bg-white text-sm font-semibold text-[#1D1D1F] transition-all cursor-pointer"
        >
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#6E6E73]">
          <div className="h-px flex-1 bg-black/[0.08]" />
          <span>or register with email</span>
          <div className="h-px flex-1 bg-black/[0.08]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-fullname" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
              Full name
            </label>
            <input
              id="reg-fullname"
              autoComplete="name"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Thabo Mokoena"
              className="w-full px-4 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
              Email address
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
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
          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-[#EAF6F0] border border-[#21865A]/25 px-4 py-2.5 text-xs text-[#21865A]"
            >
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer shadow-sm"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#6E6E73]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#0066CC] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
