export function StatCard({
  label,
  value,
  sub,
  tone = 'default',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'positive' | 'pending' | 'danger';
}) {
  const valueTone = {
    default: 'text-ink',
    positive: 'text-green-600',
    pending: 'text-amber-600',
    danger: 'text-red-600',
  }[tone];

  return (
    <div className="card p-5">
      <p className="stat-label">{label}</p>
      <p className={`stat-value mt-2 ${valueTone}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}
