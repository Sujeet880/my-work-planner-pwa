import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

/**
 * Structural loading skeleton matching grounded 12px task-list rows.
 */
export function LoadingSkeleton({
  rows = 4,
  label = 'Loading workspace...',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[var(--shadow-card)] space-y-3"
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 py-2 border-b border-[#F1F5F9] last:border-b-0"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="h-4 w-4 rounded bg-[#E2E8F0] animate-pulse shrink-0" />
            <div className="space-y-1.5 flex-1 max-w-md">
              <div className="h-3.5 w-3/4 rounded bg-[#E2E8F0] animate-pulse" />
              <div className="h-2.5 w-1/3 rounded bg-[#F1F5F9] animate-pulse" />
            </div>
          </div>
          <div className="h-6 w-16 rounded-md bg-[#F1F5F9] animate-pulse shrink-0" />
        </div>
      ))}
    </div>
  );
}

/**
 * Grounded inline/section error state with clear recovery action.
 */
export function ErrorState({
  title = 'Unable to load this section',
  message,
  onRetry,
  action,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 text-[#991B1B]"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#B91C1C] mt-0.5" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-[#7F1D1D]">{title}</h3>
          <p className="mt-1 text-[13px] text-[#991B1B] leading-[18px]">{message}</p>
          {(onRetry || action) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onRetry && (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </Button>
              )}
              {action}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Non-destructive stale-data warning banner shown when background refresh fails
 * while keeping previously loaded records visible.
 */
export function StaleDataBanner({
  message = 'Could not refresh latest changes. Showing previously loaded data.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-2.5 text-xs text-[#92400E]"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#92400E]" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/40 bg-white px-2.5 py-1 text-xs font-medium text-[#92400E] hover:bg-[#FFFBEB] transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
