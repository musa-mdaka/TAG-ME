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
    title: 'Create Account · TAG',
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
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-7 sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-[#162D50]">
          Create your TAG account
        </h1>
        <p className="mt-1.5 text-sm text-[#5B6B82]">
          Join as a customer looking for services or register as a service provider.
        </p>

        <div
          role="group"
          aria-label="Account role"
          className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#F7F9FC] border border-[#E5EAF0]"
        >
          <button
            type="button"
            aria-pressed={role === 'seeker'}
            onClick={() => setRole('seeker')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              role === 'seeker'
                ? 'bg-[#162D50] text-white'
                : 'text-[#5B6B82] hover:text-[#172337]'
            }`}
          >
            Find Services
          </button>
          <button
            type="button"
            aria-pressed={role === 'provider'}
            onClick={() => setRole('provider')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              role === 'provider'
                ? 'bg-[#0F766E] text-white'
                : 'text-[#5B6B82] hover:text-[#172337]'
            }`}
          >
            Offer Services
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="mt-5 w-full py-2.5 px-4 rounded-lg border border-[#E5EAF0] bg-white hover:bg-[#F7F9FC] text-sm font-semibold text-[#172337] transition-colors cursor-pointer"
        >
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#5B6B82]">
          <div className="h-px flex-1 bg-[#E5EAF0]" />
          <span>or register with email</span>
          <div className="h-px flex-1 bg-[#E5EAF0]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-fullname" className="block text-xs font-semibold text-[#172337] mb-1">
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#172337] mb-1">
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#172337] mb-1">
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#172337] mb-1">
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
          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg bg-[#EAF6F0] border border-[#21865A]/25 px-3.5 py-2.5 text-xs text-[#21865A]"
            >
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#5B6B82]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#162D50] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
