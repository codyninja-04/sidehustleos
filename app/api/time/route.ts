import { createClient } from '@/lib/supabase/server';
import { withSession, readJson, fail, ok, text, num, bool } from '@/lib/api';

/**
 * POST /api/time
 *
 * Two modes. Without start_at/end_at it starts a live timer. With both it logs
 * a completed entry after the fact, for the evening when you worked two hours
 * and forgot to hit start.
 */
export async function POST(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const body = await readJson<Record<string, unknown>>(request);
  const projectId = text(body?.project_id, 40);
  if (!projectId) return fail('Which project is this for?');

  const supabase = createClient();

  // Confirm the project belongs to this user before writing a child row.
  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('user_id', gate.session.userId)
    .maybeSingle();
  if (!project) return fail('Project not found', 404);

  const startedAt = text(body?.started_at, 40);
  const endedAt = text(body?.ended_at, 40);
  const manual = Boolean(startedAt && endedAt);

  if (manual) {
    const start = new Date(startedAt!);
    const end = new Date(endedAt!);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return fail('Those times are not valid');
    }
    if (end <= start) return fail('The end time has to be after the start time');

    const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
    if (minutes > 24 * 60) return fail('A single entry cannot be longer than 24 hours');

    const { data, error } = await supabase
      .from('time_entries')
      .insert({
        user_id: gate.session.userId,
        project_id: projectId,
        started_at: start.toISOString(),
        ended_at: end.toISOString(),
        duration_minutes: minutes,
        description: text(body?.description, 500),
        is_billable: bool(body?.is_billable, true),
      })
      .select('*')
      .single();

    if (error) return fail(error.message, 500);
    return ok({ entry: data }, 201);
  }

  const { data, error } = await supabase
    .from('time_entries')
    .insert({
      user_id: gate.session.userId,
      project_id: projectId,
      started_at: new Date().toISOString(),
      description: text(body?.description, 500),
      is_billable: bool(body?.is_billable, true),
    })
    .select('*')
    .single();

  if (error) {
    // The partial unique index is what stops two timers running at once.
    if (error.code === '23505') {
      return fail('A timer is already running. Stop that one first.', 409);
    }
    return fail(error.message, 500);
  }
  return ok({ entry: data }, 201);
}

// GET /api/time?project_id=… — entries for a project, or the last 100 overall.
export async function GET(request: Request) {
  const gate = await withSession();
  if ('response' in gate) return gate.response;

  const projectId = new URL(request.url).searchParams.get('project_id');
  const supabase = createClient();

  let query = supabase
    .from('time_entries')
    .select('*, project:projects(id, name, hourly_rate)')
    .eq('user_id', gate.session.userId)
    .order('started_at', { ascending: false })
    .limit(100);

  if (projectId) query = query.eq('project_id', projectId);

  const { data, error } = await query;
  if (error) return fail(error.message, 500);
  return ok({ entries: data ?? [], count: num(data?.length) ?? 0 });
}
