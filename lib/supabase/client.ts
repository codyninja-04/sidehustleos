'use client';

import { createBrowserClient } from '@supabase/ssr';

// Browser side Supabase client. Query results are cast to the hand written
// types in @/lib/types at the call site, which reads more clearly than wiring
// up fully generated database types.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
