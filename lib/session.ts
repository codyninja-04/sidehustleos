import { createClient } from '@/lib/supabase/server';
import type { FreelancerProfile } from '@/lib/types';

export interface SessionContext {
  userId: string;
  email: string;
  profile: FreelancerProfile;
}

/**
 * Resolve the signed in freelancer along with their profile.
 *
 * The profile row is created lazily on first load, seeded from whatever the
 * auth provider gave us. That keeps sign up to a single step with no form to
 * fill in before you can look around. Returns null when nobody is signed in,
 * and callers redirect to login.
 */
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const email = user.email ?? '';

  const { data: existing } = await supabase
    .from('freelancer_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    return { userId: user.id, email, profile: existing as FreelancerProfile };
  }

  const metadata = user.user_metadata ?? {};
  const fallbackName =
    (metadata.display_name as string | undefined)?.trim() ||
    (metadata.full_name as string | undefined)?.trim() ||
    (metadata.name as string | undefined)?.trim() ||
    email.split('@')[0] ||
    'My business';

  const { data: created } = await supabase
    .from('freelancer_profiles')
    .insert({ user_id: user.id, display_name: fallbackName, email })
    .select('*')
    .single();

  if (!created) return null;
  return { userId: user.id, email, profile: created as FreelancerProfile };
}

/** Route handler variant. Returns null instead of redirecting. */
export async function requireSession(): Promise<SessionContext | null> {
  return getSessionContext();
}

/** The name to put on invoices, proposals and emails. */
export function billingName(profile: FreelancerProfile): string {
  return profile.business_name?.trim() || profile.display_name;
}
