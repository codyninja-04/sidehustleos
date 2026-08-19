'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Client, PricingType, Project, ProjectStatus } from '@/lib/types';
import { PROJECT_TYPES, PROJECT_STATUS } from '@/lib/status';
import { RateAdvisor } from '@/components/projects/RateAdvisor';

interface Props {
  clients: Pick<Client, 'id' | 'name' | 'company'>[];
  project?: Project;
}

/** Create and edit share one form, since the fields are identical. */
export function ProjectForm({ clients, project }: Props) {
  const router = useRouter();
  const editing = Boolean(project);

  const [name, setName] = useState(project?.name ?? '');
  const [clientId, setClientId] = useState(project?.client_id ?? '');
  const [projectType, setProjectType] = useState(project?.project_type ?? 'web_design');
  const [description, setDescription] = useState(project?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'scoping');
  const [startDate, setStartDate] = useState(project?.start_date ?? '');
  const [deadline, setDeadline] = useState(project?.deadline ?? '');
  const [pricingType, setPricingType] = useState<PricingType>(project?.pricing_type ?? 'fixed');
  const [fixedPrice, setFixedPrice] = useState(project?.fixed_price?.toString() ?? '');
  const [hourlyRate, setHourlyRate] = useState(project?.hourly_rate?.toString() ?? '');
  const [estimatedHours, setEstimatedHours] = useState(
    project?.estimated_hours?.toString() ?? ''
  );
  const [deliverables, setDeliverables] = useState<string[]>(
    project?.deliverables?.length ? project.deliverables : ['']
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateDeliverable(index: number, value: string) {
    setDeliverables((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const payload = {
      name,
      client_id: clientId || null,
      project_type: projectType,
      description: description || null,
      status,
      start_date: startDate || null,
      deadline: deadline || null,
      pricing_type: pricingType,
      fixed_price: fixedPrice ? Number(fixedPrice) : null,
      hourly_rate: hourlyRate ? Number(hourlyRate) : null,
      estimated_hours: estimatedHours ? Number(estimatedHours) : null,
      deliverables: deliverables.map((d) => d.trim()).filter(Boolean),
    };

    try {
      const res = await fetch(editing ? `/api/projects/${project!.id}` : '/api/projects', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not save the project');

      router.push(`/projects/${data.project.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the project');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">The basics</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="name" className="field-label">
              Project name
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Landing page redesign"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="client" className="field-label">
              Client
            </label>
            <select
              id="client"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="field"
            >
              <option value="">No client yet</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                  {client.company ? ` · ${client.company}` : ''}
                </option>
              ))}
            </select>
            {clients.length === 0 && (
              <p className="hint">
                You have no clients saved. You can add one later and link it here.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="type" className="field-label">
              Type of work
            </label>
            <select
              id="type"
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

          <div className="sm:col-span-2">
            <label htmlFor="description" className="field-label">
              What is the job
            </label>
            <textarea
              id="description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Five page marketing site on Webflow, they supply copy and photos, two rounds of revisions."
              className="field resize-y"
            />
            <p className="hint">
              The clearer this is, the better the rate advice and any proposal you generate later.
            </p>
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Timeline and status</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="status" className="field-label">
              Status
            </label>
            <select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="field"
            >
              {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((key) => (
                <option key={key} value={key}>
                  {PROJECT_STATUS[key].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="start" className="field-label">
              Start date
            </label>
            <input
              id="start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="deadline" className="field-label">
              Deadline
            </label>
            <input
              id="deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="field"
            />
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Money</h2>

        <div className="mt-5 flex flex-wrap gap-2">
          {(['fixed', 'hourly', 'retainer'] as PricingType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setPricingType(type)}
              className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${
                pricingType === type
                  ? 'bg-ink text-white'
                  : 'border border-hairline bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              {type === 'fixed' ? 'Fixed price' : type === 'hourly' ? 'Hourly' : 'Retainer'}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {pricingType === 'hourly' ? (
            <div>
              <label htmlFor="rate" className="field-label">
                Hourly rate (SGD)
              </label>
              <input
                id="rate"
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="80"
                className="field tabular"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="price" className="field-label">
                {pricingType === 'retainer' ? 'Monthly retainer (SGD)' : 'Fixed price (SGD)'}
              </label>
              <input
                id="price"
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={fixedPrice}
                onChange={(e) => setFixedPrice(e.target.value)}
                placeholder="1200"
                className="field tabular"
              />
            </div>
          )}

          <div>
            <label htmlFor="hours" className="field-label">
              Estimated hours
            </label>
            <input
              id="hours"
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              placeholder="20"
              className="field tabular"
            />
            <p className="hint">Used to work out your real hourly rate once the work is done.</p>
          </div>
        </div>

        <div className="mt-5">
          <RateAdvisor
            projectType={projectType}
            scope={description}
            deliverables={deliverables.filter(Boolean)}
            timeline={deadline ? `Deadline ${deadline}` : ''}
            pricingType={pricingType}
            onApply={(amount, hours) => {
              if (pricingType === 'hourly') setHourlyRate(String(amount));
              else setFixedPrice(String(amount));
              if (hours) setEstimatedHours(String(hours));
            }}
          />
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Deliverables</h2>
        <p className="mt-1 text-sm text-muted">
          What you are handing over. Writing these down now is what lets you say no to the sixth
          revision later.
        </p>

        <div className="mt-5 space-y-2">
          {deliverables.map((item, index) => (
            <div key={index} className="flex gap-2">
              <input
                value={item}
                onChange={(e) => updateDeliverable(index, e.target.value)}
                placeholder={index === 0 ? 'Five responsive pages' : 'Another deliverable'}
                className="field"
              />
              <button
                type="button"
                onClick={() => setDeliverables((prev) => prev.filter((_, i) => i !== index))}
                disabled={deliverables.length === 1}
                className="btn-secondary shrink-0 px-3 disabled:opacity-40"
                aria-label="Remove deliverable"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setDeliverables((prev) => [...prev, ''])}
          className="btn-ghost mt-3 px-0"
        >
          + Add another
        </button>
      </section>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? 'Saving...' : editing ? 'Save changes' : 'Create project'}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}
