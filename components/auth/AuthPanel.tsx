'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Shared sign in and sign up panel. Google is the headline route since most
 * freelancers already run their business off a Google account, with a magic
 * link as the fallback for anyone who does not.
 */
export function AuthPanel({ mode }: { mode: 'login' | 'signup' }) {
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState<string | null>(params.get('error'));

  const isSignup = mode === 'signup';

  async function signInWithGoogle() {
    setBusy('google');
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setBusy(null);
    }
  }

  async function sendMagicLink(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy('email');
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: isSignup && name.trim() ? { display_name: name.trim() } : undefined,
      },
    });

    if (error) {
      setError(error.message);
      setBusy(null);
      return;
    }
    setSent(true);
    setBusy(null);
  }

  if (sent) {
    return (
      <div className="card p-7">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-xl">
          ✉️
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          We sent a sign in link to <strong className="text-ink">{email}</strong>. Open it on this
          device and you are in. You can close this tab.
        </p>
        <button onClick={() => setSent(false)} className="btn-ghost mt-5 px-0">
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="card p-7">
      <h1 className="text-xl font-semibold tracking-tight">
        {isSignup ? 'Start running your side hustle properly' : 'Welcome back'}
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        {isSignup
          ? 'Projects, time, invoices and proposals in one place. Free to start.'
          : 'Sign in to your projects, invoices and timers.'}
      </p>

      <button
        onClick={signInWithGoogle}
        disabled={busy !== null}
        className="mt-6 flex w-full items-center justify-center gap-3 rounded-full border border-hairline bg-white px-5 py-3 text-sm font-medium transition hover:bg-gray-50 disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.46 14.97.5 12 .5A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.29 9.14 4.75 12 4.75z"
          />
        </svg>
        {busy === 'google' ? 'Redirecting...' : 'Continue with Google'}
      </button>

      <div className="my-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-hairline" />
        <span className="text-xs uppercase tracking-wide text-muted">or</span>
        <div className="h-px flex-1 bg-hairline" />
      </div>

      <form onSubmit={sendMagicLink}>
        {isSignup && (
          <>
            <label htmlFor="name" className="field-label">
              Your name or business name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Wei Ming Design"
              className="field mb-4"
            />
          </>
        )}

        <label htmlFor="email" className="field-label">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="field"
        />

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button type="submit" disabled={busy !== null} className="btn-primary mt-4 w-full">
          {busy === 'email' ? 'Sending...' : 'Email me a sign in link'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {isSignup ? 'Already have an account?' : 'New here?'}{' '}
        <Link
          href={isSignup ? '/login' : '/signup'}
          className="font-medium text-ink hover:underline"
        >
          {isSignup ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
