import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { PreferencesForm } from '@/components/settings/PreferencesForm';
import { SignOutButton } from '@/components/settings/SignOutButton';
import { activeProjectCount, invoicesThisMonth, limitsFor } from '@/lib/plan';

export const metadata = { title: 'Settings' };

const PRO_FEATURES = [
  'Unlimited projects and invoices',
  'PDF invoices with your branding',
  'PayNow QR codes locked to the amount owed',
  'Claude written proposals',
  'One click invoice chasers',
  'IRAS income summary export',
];

export default async function SettingsPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const [projectsUsed, invoicesUsed] = await Promise.all([
    activeProjectCount(session.userId),
    invoicesThisMonth(session.userId),
  ]);

  const limits = limitsFor(session.profile.plan);
  const isPro = session.profile.plan === 'pro';

  return (
    <div className="page max-w-3xl">
      <div className="mb-7">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Signed in as {session.email}</p>
      </div>

      <div className="mb-6 flex gap-2">
        <span className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white">
          Preferences
        </span>
        <Link href="/settings/profile" className="btn-secondary">
          Business profile
        </Link>
      </div>

      <div className="space-y-6">
        <section className={`card p-6 ${isPro ? '' : 'border-brand/30 bg-emerald-50/40'}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">
                {isPro ? 'You are on Pro' : 'Free plan'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {isPro
                  ? 'Everything is unlocked. Thanks for paying for the thing.'
                  : `${projectsUsed} of ${limits.activeProjects} active projects · ${invoicesUsed} of ${limits.invoicesPerMonth} invoices this month`}
              </p>
            </div>
            {isPro && <span className="chip bg-emerald-100 text-emerald-800">Pro</span>}
          </div>

          {!isPro && (
            <>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {PRO_FEATURES.map((feature) => (
                  <li key={feature} className="flex gap-2 text-sm text-gray-700">
                    <span className="text-brand">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-muted">
                Pro is $12 a month. Billing is not wired up in this build, so flip the plan column
                on your profile row to try it.
              </p>
            </>
          )}
        </section>

        <PreferencesForm profile={session.profile} />

        <section className="card p-6">
          <h2 className="text-[15px] font-semibold tracking-tight">Account</h2>
          <p className="mt-1 text-sm text-muted">{session.email}</p>
          <div className="mt-5">
            <SignOutButton />
          </div>
        </section>
      </div>
    </div>
  );
}
