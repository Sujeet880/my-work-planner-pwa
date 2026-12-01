import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface TaskGroupSectionProps {
  title: string;
  count: number;
  summaryText?: string;
  tone?: 'default' | 'danger' | 'muted';
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
}

export function TaskGroupSection({
  title,
  count,
  summaryText,
  tone = 'default',
  collapsed = false,
  onToggleCollapse,
  rightAction,
  children,
}: TaskGroupSectionProps) {
  const headerToneClasses =
    tone === 'danger'
      ? 'border-[#FECACA]/80 bg-[#FEF2F2]/75 text-[#B91C1C]'
      : tone === 'muted'
        ? 'border-[#E6EBF3] bg-[#F8FAFE]/70 text-[#52617D]'
        : 'border-[#E6EBF3] bg-[#F8FAFE] text-[#101632]';

  const cardBorderClasses =
    tone === 'danger' ? 'border-[#FECACA]' : 'border-[#E6EBF3]';

  return (
    <section
      className={`rounded-[18px] border bg-white shadow-[var(--shadow-card)] ${cardBorderClasses}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5 rounded-t-[18px] ${
          collapsed ? 'rounded-b-[18px] border-b-0' : ''
        } ${headerToneClasses}`}
      >
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-2 text-left text-[15px] font-semibold tracking-tight hover:opacity-80 focus:outline-none cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0 text-[#52617D]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#52617D]" aria-hidden="true" />
            )}
            <span>{title}</span>
            <span className="text-[13px] font-medium text-[#52617D] tabular-nums-strict">
              ({count})
            </span>
          </button>
        ) : (
          <h2 className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <span>{title}</span>
            <span className="text-[13px] font-medium text-[#52617D] tabular-nums-strict">
              ({count})
            </span>
          </h2>
        )}

        {(summaryText || rightAction) && (
          <div className="flex items-center gap-3 text-xs text-[#52617D] tabular-nums-strict">
            {summaryText && <span>{summaryText}</span>}
            {rightAction}
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="divide-y divide-[#F1F5FA]">{children}</div>
      )}
    </section>
  );
}
