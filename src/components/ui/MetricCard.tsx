import React from 'react';

export interface MetricCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  accentValue?: boolean;
  progressPercent?: number;
}

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  accentValue = false,
  progressPercent,
}: MetricCardProps) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#64748B]">{label}</span>
        {icon && (
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F1F5F9] text-[#475569] shrink-0">
            {icon}
          </div>
        )}
      </div>
      <div
        className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums-strict ${
          accentValue ? 'text-[#2563EB]' : 'text-[#0F172A]'
        }`}
      >
        {value}
      </div>
      {typeof progressPercent === 'number' && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
          <div
            className="h-full rounded-full bg-[#15803D] transition-all duration-300"
            style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
          />
        </div>
      )}
      {subtext && <p className="mt-2 text-xs text-[#64748B]">{subtext}</p>}
    </div>
  );
}
