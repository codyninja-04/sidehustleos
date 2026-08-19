import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { listInvoices, listProjects, outstandingByProject } from '@/lib/queries';
import { ProjectKanban } from '@/components/projects/ProjectKanban';
import { EmptyState } from '@/components/ui/EmptyState';

export const metadata = { title: 'Projects' };

export default async function ProjectsPage() {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const [projects, invoices] = await Promise.all([
    listProjects(session.userId),
    listInvoices(session.userId),
  ]);

  const live = projects.filter((p) => p.status !== 'cancelled');
  const cancelled = projects.filter((p) => p.status === 'cancelled');
  const outstanding = outstandingByProject(invoices);

  return (
    <div className="page">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">
            {live.length === 0
              ? 'Everything you are working on, in one board.'
              : `${live.length} project${live.length === 1 ? '' : 's'} on the board.`}
          </p>
        </div>
        <Link href="/projects/new" className="btn-primary">
          New project
        </Link>
      </div>

      {live.length === 0 ? (
        <EmptyState
          icon="▦"
          title="No projects yet"
          body="Add the first one and it lands in Scoping. From there you can track time against it, send a proposal, and invoice it when the work is done."
          action={{ href: '/projects/new', label: 'Create your first project' }}
        />
      ) : (
        <ProjectKanban projects={live} outstanding={outstanding} />
      )}

      {cancelled.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-medium text-muted hover:text-ink">
            {cancelled.length} cancelled project{cancelled.length === 1 ? '' : 's'}
          </summary>
          <ul className="mt-3 space-y-1.5">
            {cancelled.map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="card flex items-center justify-between px-4 py-3 text-sm hover:border-gray-300"
                >
                  <span className="font-medium line-through decoration-gray-300">
                    {project.name}
                  </span>
                  <span className="text-muted">{project.client?.name ?? 'No client'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
