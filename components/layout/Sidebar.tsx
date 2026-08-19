'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { Plan } from '@/lib/types';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: '◎' },
  { href: '/projects', label: 'Projects', icon: '▦' },
  { href: '/clients', label: 'Clients', icon: '☺' },
  { href: '/invoices', label: 'Invoices', icon: '$' },
  { href: '/proposals', label: 'Proposals', icon: '✎' },
  { href: '/income', label: 'Income', icon: '↗' },
  { href: '/settings', label: 'Settings', icon: '⚙' },
];

export function Sidebar({ name, plan }: { name: string; plan: Plan }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <aside className="shrink-0 border-hairline bg-surface sm:flex sm:w-56 sm:flex-col sm:border-r">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <Link href="/dashboard" className="text-[15px] font-bold tracking-tight">
          SideHustle<span className="text-brand">OS</span>
        </Link>
        {plan === 'pro' && (
          <span className="chip bg-emerald-50 text-emerald-700">Pro</span>
        )}
      </div>

      <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 sm:mt-3 sm:flex-col sm:gap-0.5 sm:overflow-visible">
        {NAV.map((item) => {
          const active =
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition ${
                active ? 'bg-ink text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <span className={`text-xs ${active ? 'opacity-90' : 'text-muted'}`}>
                {item.icon}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden border-t border-hairline px-5 py-4 sm:block">
        <p className="truncate text-sm font-medium">{name}</p>
        <button onClick={signOut} className="mt-0.5 text-xs text-muted hover:text-ink">
          Sign out
        </button>
      </div>
    </aside>
  );
}
