import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthPanel } from '@/components/auth/AuthPanel';
import { createClient } from '@/lib/supabase/server';

export const metadata = { title: 'Create your account' };

export default async function SignupPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-8 text-lg font-bold tracking-tight">
        SideHustle<span className="text-brand">OS</span>
      </Link>
      <Suspense fallback={<div className="card h-96" />}>
        <AuthPanel mode="signup" />
      </Suspense>
    </main>
  );
}
