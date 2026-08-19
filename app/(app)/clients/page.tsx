import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ClientsManager } from '@/components/clients/ClientsManager';
import type { Client } from '@/lib/types';

export const metadata = { title: 'Clients' };

export default async function ClientsPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', session.userId)
    .order('name');

  const clients = (data ?? []) as Client[];

  return (
    <div className="page">
      <div className="mb-7">
        <h1 className="page-title">Clients</h1>
        <p className="page-subtitle">
          {clients.length === 0
            ? 'Save a client once and their details fill in every invoice and proposal after that.'
            : `${clients.length} client${clients.length === 1 ? '' : 's'}.`}
        </p>
      </div>

      <ClientsManager clients={clients} />
    </div>
  );
}
