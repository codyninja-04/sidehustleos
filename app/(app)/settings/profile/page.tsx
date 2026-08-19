import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { BusinessForm } from '@/components/settings/BusinessForm';

export const metadata = { title: 'Business profile' };

export default async function BusinessProfilePage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  return (
    <div className="page max-w-3xl">
      <div className="mb-7">
        <h1 className="page-title">Business profile</h1>
        <p className="page-subtitle">
          Everything here is snapshotted onto each invoice when you raise it, so editing this never
          rewrites history.
        </p>
      </div>

      <div className="mb-6 flex gap-2">
        <Link href="/settings" className="btn-secondary">
          Preferences
        </Link>
        <span className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white">
          Business profile
        </span>
      </div>

      <BusinessForm profile={session.profile} />
    </div>
  );
}
