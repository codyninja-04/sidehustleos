'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Client, PricingType, Project } from '@/lib/types';
import { PROJECT_TYPES } from '@/lib/status';
import { ProposalPreview } from '@/components/proposals/ProposalPreview';
import { formatMoney } from '@/lib/format';

interface Props {
  clients: Pick<Client, 'id' | 'name' | 'company' | 'email'>[];
  projects: Pick<Project, 'id' | 'name' | 'description' | 'project_type' | 'client_id' | 'deliverables' | 'fixed_price' | 'hourly_rate' | 'pricing_type'>[];
  canGenerate: boolean;
  specialty: string;
}

/**
 * Two stages in one screen: describe the job, then read what Claude wrote.
 * The generated markdown stays editable, because the freelancer knows things
 * about this client that the brief never mentioned.
 */
export function ProposalForm({ clients, projects, canGenerate, specialty }: Props) {
  const router = useRouter();

  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientIndustry, setClientIndustry] = useState('');
  const [projectType, setProjectType] = useState('web_design');
  const [brief, setBrief] = useState('');
  const [deliverables, setDeliverables] = useState<string[]>(['']);
  const [timeline, setTimeline] = useState('');
  const [pricingType, setPricingType] = useState<PricingType>('fixed');
  const [amount, setAmount] = useState('');
  const [validDays, setValidDays] = useState(14);

  const [markdown, setMarkdown] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<'generate' | 'save' | 'send' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const client = clients.find((c) => c.id === clientId);

  /** Picking an existing project fills the brief in from what is already known. */
  function pickProject(id: string) {
    setProjectId(id);
    const project = projects.find((p) => p.id === id);
    if (!project) return;

    setTitle(project.name);
    setBrief(project.description ?? '');
    setProjectType(project.project_type ?? 'web_design');
    setClientId(project.client_id ?? '');
    setDeliverables(project.deliverables?.length ? project.deliverables : ['']);
    setPricingType(project.pricing_type ?? 'fixed');
    setAmount(
      project.pricing_type === 'hourly'
        ? (project.hourly_rate?.toString() ?? '')
        : (project.fixed_price?.toString() ?? '')
    );
  }

  async function generate() {
    setBusy('generate');
    setError(null);

    try {
      const res = await fetch('/api/proposals/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_title: title,
          project_type: PROJECT_TYPES.find((t) => t.value === projectType)?.label ?? projectType,
          client_name: client?.name ?? '',
          client_industry: clientIndustry,
          project_brief: brief,
          deliverables: deliverables.filter(Boolean),
          timeline,
          pricing_type: pricingType,
          quoted_amount: Number(amount || 0),
          freelancer_specialty: specialty,
          valid_days: validDays,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? 'Could not write the proposal');
      setMarkdown(payload.markdown);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not write the proposal');
    } finally {
      setBusy(null);
    }
  }

  async function save(thenSend: boolean) {
    setBusy(thenSend ? 'send' : 'save');
    setError(null);

    try {
      const res = await fetch('/api/proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId || null,
          client_id: clientId || null,
          project_title: title,
          project_type: projectType,
          proposal_markdown: markdown,
          quoted_amount: Number(amount || 0) || null,
          pricing_type: pricingType,
          client_name: client?.name ?? null,
          client_email: client?.email ?? null,
          valid_days: validDays,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? 'Could not save the proposal');

      if (thenSend) {
        const sendRes = await fetch(`/api/proposals/${payload.proposal.id}/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        });
        const sendPayload = await sendRes.json();
        if (!sendRes.ok) throw new Error(sendPayload.error ?? 'Saved, but could not send it');
      }

      router.push('/proposals');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the proposal');
      setBusy(null);
    }
  }

  const canSubmit = title.trim().length > 0 && brief.trim().length >= 20;

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <div className="space-y-4">
        <div className="card p-5">
          <h2 className="text-sm font-semibold">The job</h2>

          <div className="mt-4 space-y-4">
            {projects.length > 0 && (
              <div>
                <label htmlFor="p-project" className="field-label">
                  Start from a project
                </label>
                <select
                  id="p-project"
                  value={projectId}
                  onChange={(e) => pickProject(e.target.value)}
                  className="field"
                >
                  <option value="">Start from scratch</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="p-title" className="field-label">
                Project title
              </label>
              <input
                id="p-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Brand refresh and new website"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="p-client" className="field-label">
                Client
              </label>
              <select
                id="p-client"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="field"
              >
                <option value="">Choose a client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.company ? ` · ${c.company}` : ''}
                  </option>
                ))}
              </select>
              {clientId && !client?.email && (
                <p className="hint">
                  No email saved for them, so you will not be able to send this one directly.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="p-industry" className="field-label">
                Their industry
              </label>
              <input
                id="p-industry"
                value={clientIndustry}
                onChange={(e) => setClientIndustry(e.target.value)}
                placeholder="Specialty coffee retail"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="p-type" className="field-label">
                Type of work
              </label>
              <select
                id="p-type"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="field"
              >
                {PROJECT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="p-brief" className="field-label">
                What did they ask for
              </label>
              <textarea
                id="p-brief"
                rows={5}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="They want a new site before their second outlet opens in March. Five pages, online ordering can wait until phase two."
                className="field resize-y"
              />
              <p className="hint">
                Write it how you would explain it to a friend. The detail here is what stops the
                proposal sounding generic.
              </p>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold">Scope and price</h2>

          <div className="mt-4 space-y-4">
            <div>
              <span className="field-label">Deliverables</span>
              <div className="space-y-2">
                {deliverables.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      value={item}
                      onChange={(e) =>
                        setDeliverables((prev) =>
                          prev.map((d, i) => (i === index ? e.target.value : d))
                        )
                      }
                      placeholder="Five page responsive site"
                      className="field"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDeliverables((prev) => prev.filter((_, i) => i !== index))
                      }
                      disabled={deliverables.length === 1}
                      className="btn-secondary shrink-0 px-3 disabled:opacity-40"
                      aria-label="Remove"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setDeliverables((prev) => [...prev, ''])}
                className="btn-ghost mt-2 px-0"
              >
                + Add
              </button>
            </div>

            <div>
              <label htmlFor="p-timeline" className="field-label">
                Timeline
              </label>
              <input
                id="p-timeline"
                value={timeline}
                onChange={(e) => setTimeline(e.target.value)}
                placeholder="Four weeks from deposit, launch by mid March"
                className="field"
              />
            </div>

            <div>
              <span className="field-label">Pricing</span>
              <div className="flex flex-wrap gap-2">
                {(['fixed', 'hourly', 'retainer'] as PricingType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPricingType(type)}
                    className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                      pricingType === type
                        ? 'bg-ink text-white'
                        : 'border border-hairline bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {type === 'fixed' ? 'Fixed' : type === 'hourly' ? 'Hourly' : 'Retainer'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="p-amount" className="field-label">
                  Amount (SGD)
                </label>
                <input
                  id="p-amount"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="2400"
                  className="field tabular"
                />
              </div>
              <div>
                <label htmlFor="p-valid" className="field-label">
                  Valid for
                </label>
                <select
                  id="p-valid"
                  value={validDays}
                  onChange={(e) => setValidDays(Number(e.target.value))}
                  className="field"
                >
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                  <option value={30}>30 days</option>
                  <option value={60}>60 days</option>
                </select>
              </div>
            </div>
          </div>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          <button
            onClick={generate}
            disabled={busy !== null || !canSubmit || !canGenerate}
            className="btn-primary mt-5 w-full"
            title={canGenerate ? undefined : 'Claude written proposals are part of Pro'}
          >
            {busy === 'generate'
              ? 'Writing...'
              : markdown
                ? 'Write it again'
                : 'Write the proposal'}
          </button>

          {!canGenerate && (
            <p className="hint text-center">Claude written proposals are part of Pro.</p>
          )}
          {canGenerate && !canSubmit && (
            <p className="hint text-center">
              A title and a couple of sentences of brief are enough to start.
            </p>
          )}
        </div>
      </div>

      <div>
        {markdown ? (
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">{title}</h2>
                <p className="mt-1 text-sm text-muted">
                  For {client?.name ?? 'your client'}
                  {amount
                    ? ` · ${formatMoney(Number(amount))}${
                        pricingType === 'hourly' ? ' per hour' : ''
                      }`
                    : ''}
                </p>
              </div>
              <button
                onClick={() => setEditing((v) => !v)}
                className="btn-secondary px-4 py-2 text-sm"
              >
                {editing ? 'Preview' : 'Edit text'}
              </button>
            </div>

            {editing ? (
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                rows={26}
                className="field mt-5 resize-y font-mono text-[13px] leading-relaxed"
              />
            ) : (
              <div className="mt-2">
                <ProposalPreview markdown={markdown} />
              </div>
            )}

            <div className="mt-7 flex flex-wrap gap-3 border-t border-hairline pt-6">
              <button
                onClick={() => void save(true)}
                disabled={busy !== null || !client?.email}
                className="btn-primary"
                title={client?.email ? undefined : 'This client has no email saved'}
              >
                {busy === 'send' ? 'Sending...' : 'Save and send'}
              </button>
              <button
                onClick={() => void save(false)}
                disabled={busy !== null}
                className="btn-secondary"
              >
                {busy === 'save' ? 'Saving...' : 'Save as draft'}
              </button>
            </div>
          </div>
        ) : (
          <div className="card flex h-full min-h-[420px] flex-col items-center justify-center p-10 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-xl">
              ✎
            </div>
            <h2 className="text-[15px] font-semibold tracking-tight">
              The proposal shows up here
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
              Fill in the brief on the left. What comes back states what is included, what is not,
              a timeline with milestones, and an expiry date, which is the part most freelancers
              forget.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
