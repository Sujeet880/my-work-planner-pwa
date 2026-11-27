import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Calendar, Loader2 } from 'lucide-react';
import { formatDuration } from '../../../lib/timeMath';
import {
  calculateWorkOverviewMetrics,
  getDateISOInTimezone,
  getReportDateRange,
  type WorkOverviewMetrics,
  type WorkOverviewPeriod,
} from '../../../services/reportService';
import { addDaysISO } from '../../../services/dailyPlanning';
import { calculateDailyTrackedSummary } from '../../../services/reportService';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { Task, TimeEntry, ActiveTimerState } from '../../../types/models';

export interface WorkOverviewProps {
  tasks?: readonly Task[];
  timeEntries?: readonly TimeEntry[];
  activeTimer?: ActiveTimerState | null;
  activeElapsedSeconds?: number;
  timezone?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  initialPeriod?: WorkOverviewPeriod;
}

/**
 * Consolidated Activity & Progress panel merging Work Overview period metrics
 * with compact weekly tracked-time bars (eliminating duplicate summary charts).
 */
export function WorkOverview({
  tasks: propTasks,
  timeEntries: propTimeEntries,
  activeTimer: propActiveTimer,
  activeElapsedSeconds: propActiveElapsedSeconds,
  timezone: propTimezone,
  isLoading: propIsLoading,
  error: propError,
  onRetry,
  initialPeriod = 'today',
}: WorkOverviewProps) {
  const workspace = useWorkspace();

  const tasks = propTasks ?? workspace.tasks;
  const calendarBlocks = workspace.calendarBlocks;
  const timeEntries = propTimeEntries ?? workspace.timeEntries;
  const activeTimer = propActiveTimer !== undefined ? propActiveTimer : workspace.activeTimer;
  const activeElapsedSeconds = propActiveElapsedSeconds ?? workspace.activeElapsedSeconds;
  const timezone = propTimezone || workspace.profile?.timezone || 'Asia/Kolkata';
  const isLoading = propIsLoading ?? workspace.isLoadingData;
  const effectiveError = propError !== undefined ? propError : workspace.dataError;
  const effectiveRetry = onRetry ?? workspace.refreshData;

  const [period, setPeriod] = useState<WorkOverviewPeriod>(initialPeriod);

  const todayIso = useMemo(() => getDateISOInTimezone(new Date(), timezone), [timezone]);

  const defaultCustomDates = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const sevenDaysAgo = new Date(Date.UTC(y, m - 1, d - 6, 12, 0, 0))
      .toISOString()
      .slice(0, 10);
    return { start: sevenDaysAgo, end: todayIso };
  }, [todayIso]);

  const [customStart, setCustomStart] = useState<string>(defaultCustomDates.start);
  const [customEnd, setCustomEnd] = useState<string>(defaultCustomDates.end);

  const metrics: WorkOverviewMetrics = useMemo(() => {
    return calculateWorkOverviewMetrics({
      period,
      tasks,
      calendarBlocks,
      timeEntries,
      activeTimer,
      activeElapsedSeconds,
      customRange: { start: customStart, end: customEnd },
      timezone,
    });
  }, [
    period,
    tasks,
    calendarBlocks,
    timeEntries,
    activeTimer,
    activeElapsedSeconds,
    customStart,
    customEnd,
    timezone,
  ]);

  const { weekDays, maxDaySeconds } = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const anchorUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const weekRange = getReportDateRange('weekly', anchorUtc);
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const days = dayNames.map((name, idx) => {
      const iso = addDaysISO(weekRange.start, idx);
      const summary = calculateDailyTrackedSummary({
        timeEntries,
        activeTimer,
        activeElapsedSeconds,
        dateIso: iso,
        timezone,
      });
      return {
        name,
        iso,
        seconds: summary.totalSeconds,
        isToday: iso === todayIso,
      };
    });
    const maxSec = Math.max(...days.map((day) => day.seconds), 3600);
    return { weekDays: days, maxDaySeconds: maxSec };
  }, [todayIso, timeEntries, activeTimer, activeElapsedSeconds, timezone]);

  const handleStartChange = (val: string) => {
    setCustomStart(val);
    if (val > customEnd) setCustomEnd(val);
  };

  const handleEndChange = (val: string) => {
    setCustomEnd(val);
    if (val < customStart) setCustomStart(val);
  };

  const completionPct =
    metrics.totalTasksCount > 0 ? Math.round(metrics.completionRatio * 100) : 0;

  return (
    <section
      aria-label="Work Overview"
      className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-[#0F172A]">Activity &amp; progress</h2>
          {isLoading && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" aria-hidden="true" />
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as WorkOverviewPeriod)}
            aria-label="Filter work overview period"
            className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:border-[#94A3B8] focus:border-[#2563EB] focus:outline-none cursor-pointer"
          >
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="this_month">This Month</option>
            <option value="all_time">All Time</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>
      </div>

      {period === 'custom' && (
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
            <div className="flex flex-1 items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => handleStartChange(e.target.value)}
                aria-label="Custom start date"
                className="w-full min-w-0 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
              <span className="text-xs text-[#64748B]">to</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={(e) => handleEndChange(e.target.value)}
                aria-label="Custom end date"
                className="w-full min-w-0 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {effectiveError && (
        <div
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <span>
              {tasks.length > 0 || timeEntries.length > 0
                ? 'Could not refresh overview. Existing totals may be out of date.'
                : effectiveError}
            </span>
          </div>
          {effectiveRetry && (
            <button
              type="button"
              onClick={effectiveRetry}
              className="font-medium underline hover:text-[#7F1D1D] cursor-pointer shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {(!effectiveError || tasks.length > 0 || timeEntries.length > 0) && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-xs text-[#64748B]">Tracked time</div>
              <div className="mt-1 flex items-center gap-1.5 text-lg font-semibold text-[#0F172A] tabular-nums-strict whitespace-nowrap">
                <span>{formatDuration(metrics.trackedSeconds)}</span>
                {metrics.isTimerRunningInPeriod && (
                  <span
                    title="Active timer is included in this total"
                    className="inline-flex items-center rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-medium text-[#15803D]"
                  >
                    Live
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-xs text-[#64748B]">Tasks completed</div>
              <div className="mt-1 text-lg font-semibold text-[#0F172A] tabular-nums-strict">
                {metrics.completedTasksCount}
                <span className="text-xs font-normal text-[#64748B]">
                  {' '}/ {metrics.totalTasksCount}
                </span>
              </div>
            </div>
          </div>

          {metrics.totalTasksCount > 0 && (
            <div className="space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                <div
                  className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums-strict">
                <span>{completionPct}% completed</span>
                <span>{metrics.remainingTasksCount} remaining</span>
              </div>
            </div>
          )}

          {/* Compact 7-day trend bar strip */}
          <div className="border-t border-[#E2E8F0] pt-3.5">
            <div className="flex items-center justify-between text-xs mb-2.5">
              <span className="font-medium text-[#475569]">This week</span>
              <Link to="/reports" className="font-medium text-[#2563EB] hover:underline">
                Full reports
              </Link>
            </div>
            <div className="grid grid-cols-7 gap-1.5 items-end h-14">
              {weekDays.map((day) => {
                const heightPercent =
                  maxDaySeconds > 0
                    ? Math.max(12, Math.round((day.seconds / maxDaySeconds) * 100))
                    : 12;
                return (
                  <div
                    key={day.iso}
                    className="flex flex-col items-center gap-1 h-full justify-end"
                    title={`${day.name}: ${formatDuration(day.seconds)}`}
                  >
                    <div
                      className={`w-full max-w-[20px] rounded-sm transition-colors ${
                        day.isToday
                          ? 'bg-[#2563EB]'
                          : day.seconds > 0
                            ? 'bg-[#93C5FD]'
                            : 'bg-[#E2E8F0]'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span
                      className={`text-[11px] leading-none ${
                        day.isToday ? 'font-semibold text-[#2563EB]' : 'text-[#64748B]'
                      }`}
                    >
                      {day.name.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
