import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

export function WeeklyVolumeChart({
  data,
  title,
  primaryLabel = 'Appointments',
  secondaryLabel = 'Completed',
}: {
  data: BarDatum[];
  title: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(10, ...data.map((d) => d.value));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            {primaryLabel} vs {secondaryLabel}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" />
            {primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9488]" />
            {secondaryLabel}
          </span>
        </div>
      </div>

      <div className="relative h-52 flex items-end justify-between gap-2 pt-4 border-b border-slate-200">
        {data.map((d, idx) => {
          const hPrimary = Math.round((d.value / maxVal) * 100);
          const hSecondary =
            d.secondaryValue !== undefined
              ? Math.round((d.secondaryValue / maxVal) * 100)
              : 0;
          return (
            <div
              key={d.label}
              className="flex-1 flex flex-col items-center h-full justify-end group relative cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {hoveredIdx === idx && (
                <div className="absolute -top-2 z-10 bg-[#0F172A] text-white text-[11px] rounded-md px-2 py-1 whitespace-nowrap pointer-events-none tabular-nums shadow-sm">
                  {d.label}: {d.value} total
                  {d.secondaryValue !== undefined ? ` · ${d.secondaryValue} done` : ''}
                </div>
              )}
              <div className="w-full max-w-[44px] flex items-end justify-center gap-1 h-40">
                <div
                  className="flex-1 bg-[#2563EB]/90 group-hover:bg-[#2563EB] rounded-t transition-all duration-150"
                  style={{ height: `${Math.max(4, hPrimary)}%` }}
                />
                {d.secondaryValue !== undefined && (
                  <div
                    className="flex-1 bg-[#0D9488]/90 group-hover:bg-[#0D9488] rounded-t transition-all duration-150"
                    style={{ height: `${Math.max(4, hSecondary)}%` }}
                  />
                )}
              </div>
              <span className="text-[11px] text-[#64748B] mt-2 font-mono tabular-nums">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DepartmentDistributionChart({
  items,
}: {
  items: Array<{ name: string; count: number; revenue: number }>;
}) {
  const total = Math.max(
    1,
    items.reduce((sum, i) => sum + i.count, 0)
  );
  const colors = ['#2563EB', '#0D9488', '#4F46E5', '#0284C7', '#16A34A', '#64748B'];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <h3 className="text-sm font-semibold text-[#0F172A]">Department Utilization</h3>
      <p className="text-xs text-[#64748B] mt-0.5 mb-5">
        Share of scheduled consultations across specialties
      </p>

      <div className="space-y-3.5">
        {items.map((item, i) => {
          const pct = Math.round((item.count / total) * 100);
          return (
            <div key={item.name}>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#0F172A]">{item.name}</span>
                <span className="text-[#64748B] font-mono tabular-nums">
                  {item.count} visits ({pct}%) · ${item.revenue.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(4, pct)}%`,
                    backgroundColor: colors[i % colors.length],
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
