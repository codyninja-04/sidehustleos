import { redirect } from 'next/navigation';
import { getSessionContext, billingName } from '@/lib/session';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { TimerProvider } from '@/components/time/TimerProvider';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  return (
    <TimerProvider>
      <div className="flex min-h-screen flex-col sm:flex-row">
        <Sidebar name={billingName(session.profile)} plan={session.profile.plan} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1">{children}</main>
        </div>
      </div>
    </TimerProvider>
  );
}
