import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ProjectForm } from '@/components/projects/ProjectForm';
import type { Project } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'Edit project' };

export default async function EditProjectPage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const [{ data: project }, { data: clients }] = await Promise.all([
    supabase
      .from('projects')
      .select('*, client:clients(id, name, company)')
      .eq('id', params.id)
      .eq('user_id', session.userId)
      .maybeSingle(),
    supabase
      .from('clients')
      .select('id, name, company')
      .eq('user_id', session.userId)
      .order('name'),
  ]);

  if (!project) notFound();

  return (
    <div className="page max-w-3xl">
      <Link href={`/projects/${params.id}`} className="text-sm text-muted hover:text-ink">
        ← {project.name}
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">Edit project</h1>
        <p className="page-subtitle">Changes here do not touch invoices already raised.</p>
      </div>

      <ProjectForm clients={clients ?? []} project={project as Project} />
    </div>
  );
}
