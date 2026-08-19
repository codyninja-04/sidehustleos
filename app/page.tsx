import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const FEATURES = [
  {
    title: 'Every project on one board',
    body: 'Scoping, proposal sent, active, on hold, done. See what is live, what is stalled and what each one is actually worth.',
  },
  {
    title: 'A timer that follows you around',
    body: 'Start it from anywhere in the app. It sits in the top bar while it runs and turns unbilled hours into an invoice in one click.',
  },
  {
    title: 'Invoices with a PayNow QR',
    body: 'A proper PDF with your details on it, and a scannable code locked to the exact amount owed. No more copying account numbers.',
  },
  {
    title: 'Chasers you do not have to write',
    body: 'Claude drafts the follow up at the right temperature for chase one, two or three. Read it for five seconds, hit send.',
  },
  {
    title: 'Proposals in a couple of minutes',
    body: 'Describe the job, get a proposal that states what is included, what is not, and when it expires. Send it as a link.',
  },
  {
    title: 'Know what you earned',
    body: 'Monthly income, what is still outstanding, and a year end summary you can hand straight to IRAS.',
  },
];

export default async function LandingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');

  return (
    <div className="min-h-screen bg-canvas">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <span className="text-lg font-bold tracking-tight">
          SideHustle<span className="text-brand">OS</span>
        </span>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn-ghost">
            Sign in
          </Link>
          <Link href="/signup" className="btn-primary">
            Get started
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-5 pb-16 pt-12 text-center sm:px-8 sm:pt-20">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-hairline bg-white px-3 py-1.5 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            Built for Singapore freelancers
          </p>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
            Your side hustle deserves better than
            <span className="text-muted"> a group chat and a spreadsheet.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted">
            Two to five small projects a month, run alongside a full time job. SideHustleOS keeps
            the projects, the hours, the invoices and the chasing in one place, so the work you
            already did actually gets paid for.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="btn-primary w-full px-7 py-3 sm:w-auto">
              Start free
            </Link>
            <Link href="/login" className="btn-secondary w-full px-7 py-3 sm:w-auto">
              I already have an account
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted">
            Free plan covers 3 active projects and 5 invoices a month. No card needed.
          </p>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="card p-6">
                <h2 className="text-[15px] font-semibold tracking-tight">{feature.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{feature.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pb-24 sm:px-8">
          <div className="card p-8 text-center">
            <h2 className="text-xl font-semibold tracking-tight">The honest pitch</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Most side hustlers lose money in the gaps: hours never logged, invoices sent late,
              overdue payments nobody wants to chase, and rates set by guesswork. This closes those
              gaps. That is the whole product.
            </p>
            <Link href="/signup" className="btn-primary mt-7">
              Set it up in two minutes
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline">
        <div className="mx-auto max-w-6xl px-5 py-8 text-xs text-muted sm:px-8">
          SideHustleOS · Made in Singapore
        </div>
      </footer>
    </div>
  );
}
