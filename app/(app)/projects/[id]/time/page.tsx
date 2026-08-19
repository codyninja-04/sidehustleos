import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionContext } from '@/lib/session';
import { createClient } from '@/lib/supabase/server';
import { TimeTracker } from '@/components/time/TimeTracker';
import { TimeEntryList } from '@/components/time/TimeEntryList';
import { TimeSummary } from '@/components/time/TimeSummary';
import type { Project, TimeEntry } from '@/lib/types';

type Params = { params: { id: string } };

export const metadata = { title: 'Time' };

export default async function ProjectTimePage({ params }: Params) {
  const session = await getSessionContext();
  if (!session) redirect('/login');

  const supabase = createClient();
  const { data: project } = await supabase
    .from('projects')
    .select('*, client:clients(id, name, company)')
    .eq('id', params.id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (!project) notFound();

  const { data: entries } = await supabase
    .from('time_entries')
    .select('*')
    .eq('project_id', params.id)
    .eq('user_id', session.userId)
    .order('started_at', { ascending: false });

  const timeEntries = (entries ?? []) as TimeEntry[];

  return (
    <div className="page">
      <Link href={`/projects/${params.id}`} className="text-sm text-muted hover:text-ink">
        ← {project.name}
      </Link>

      <div className="mb-7 mt-3">
        <h1 className="page-title">Time</h1>
        <p className="page-subtitle">
          Hours tracked here become invoice lines, so nothing you did quietly disappears.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <TimeTracker projectId={project.id} projectName={project.name} />
          <TimeEntryList entries={timeEntries} />
        </div>

        <div>
          <TimeSummary project={project as Project} entries={timeEntries} />
        </div>
      </div>
    </div>
  );
}
