import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { ProjectForm } from '@/components/projects/ProjectForm';
import { activeProjectCount, limitsFor } from '@/lib/plan';

export const metadata = { title: 'New project' };

export default async function NewProjectPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const [{ data: clients }, used] = await Promise.all([
    supabase
      .from('clients')
      .select('id, name, company')
      .eq('user_id', session.userId)
      .order('name'),
    activeProjectCount(session.userId),
  ]);

  const limits = limitsFor(session.profile.plan);
  const atLimit = used >= limits.activeProjects;

  return (
    <div className="page max-w-3xl">
      <Link href="/projects" className="text-sm text-muted hover:text-ink">
        ← Projects
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">New project</h1>
        <p className="page-subtitle">
          Only the name is required. Everything else can be filled in as the job takes shape.
        </p>
      </div>

      {atLimit ? (
        <div className="card p-6">
          <h2 className="text-[15px] font-semibold">You are at the free plan limit</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The free plan covers {limits.activeProjects} active projects at a time. Complete or
            cancel one to free up a slot, or move to Pro for unlimited projects.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/projects" className="btn-secondary">
              Back to the board
            </Link>
            <Link href="/settings" className="btn-primary">
              See Pro
            </Link>
          </div>
        </div>
      ) : (
        <ProjectForm clients={clients ?? []} />
      )}
    </div>
  );
}
