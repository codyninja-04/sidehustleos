import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Landing point for both the Google OAuth redirect and the magic link.
// Exchanges the code for a session, then drops the freelancer on their
// dashboard. getSessionContext creates the profile row on first load, so
// there is nothing to provision here.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error_description');
  const next = searchParams.get('next');

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error)}`);
  }

  if (code) {
    const supabase = createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent(exchangeError.message)}`
      );
    }
  }

  return NextResponse.redirect(`${origin}${next || '/dashboard'}`);
}
