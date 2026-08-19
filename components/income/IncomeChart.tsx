'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney, formatMoneyShort, monthLabel } from '@/lib/format';

export interface MonthPoint {
  month: string;
  label: string;
  paid: number;
  invoiced: number;
}

/**
 * Twelve months of income. Paid is the solid bar because that is the number
 * that is actually true; invoiced is shown in the tooltip so the gap between
 * "billed" and "banked" is visible without cluttering the chart.
 */
export function IncomeChart({ data }: { data: MonthPoint[] }) {
  const best = Math.max(...data.map((point) => point.paid), 0);

  return (
    <div className="card p-5 sm:p-6">
      <h2 className="text-[15px] font-semibold tracking-tight">Paid by month</h2>
      <p className="mt-1 text-sm text-muted">Money that actually landed, not what you billed.</p>

      <div className="mt-6 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#6B7280' }}
              tickLine={false}
              axisLine={{ stroke: '#E5E7EB' }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#6B7280' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => formatMoneyShort(value).replace('SGD', '').trim()}
            />
            <Tooltip cursor={{ fill: '#F3F4F6' }} content={<MonthTooltip />} />
            <Bar dataKey="paid" radius={[6, 6, 0, 0]} maxBarSize={44}>
              {data.map((point) => (
                <Cell
                  key={point.month}
                  fill={point.paid > 0 && point.paid === best ? '#059669' : '#A7F3D0'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/**
 * Custom tooltip so one hover shows both numbers: what landed, and what was
 * billed that month. The gap between them is the whole story of a slow payer.
 */
function MonthTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: MonthPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="rounded-xl border border-hairline bg-white px-3.5 py-2.5 text-sm shadow-lg">
      <p className="font-semibold">{monthLabel(point.month)}</p>
      <p className="mt-1.5 flex justify-between gap-6 text-brand">
        <span>Paid</span>
        <span className="tabular font-medium">{formatMoney(point.paid)}</span>
      </p>
      <p className="flex justify-between gap-6 text-muted">
        <span>Invoiced</span>
        <span className="tabular font-medium">{formatMoney(point.invoiced)}</span>
      </p>
    </div>
  );
}
