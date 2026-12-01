import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Calendar, ChevronDown, Loader2 } from 'lucide-react';
import { formatDuration } from '../../../lib/timeMath';
import {
  calculateDailyTrackedSummary,
  calculateWorkOverviewMetrics,
  getDateISOInTimezone,
  getReportDateRange,
  type WorkOverviewMetrics,
  type WorkOverviewPeriod,
} from '../../../services/reportService';
import { addDaysISO } from '../../../services/dailyPlanning';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { ActiveTimerState, Task, TimeEntry } from '../../../types/models';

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

export function WorkOverview({
  tasks: propTasks,
  timeEntries: propTimeEntries,
  activeTimer: propActiveTimer,
  activeElapsedSeconds: propActiveElapsedSeconds,
  timezone: propTimezone,
  isLoading: propIsLoading,
  error: propError,
  onRetry,
  initialPeriod = 'this_week',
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
        savedSeconds: summary.savedSeconds,
        totalSeconds: summary.totalSeconds,
        isToday: iso === todayIso,
      };
    });
    const maxSec = Math.max(...days.map((day) => day.totalSeconds), 3600);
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
      aria-label="Activity summary"
      className="rounded-[18px] border border-[#E6EBF3] bg-white p-5 shadow-[var(--shadow-card)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="relative inline-flex items-center">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as WorkOverviewPeriod)}
              aria-label="Filter activity summary period"
              className="appearance-none rounded-lg bg-transparent py-1 pr-6 text-[18px] font-semibold tracking-tight text-[#101632] hover:text-[#2563EB] focus:outline-none cursor-pointer"
            >
              <option value="this_week">This Week</option>
              <option value="today">Today</option>
              <option value="this_month">This Month</option>
              <option value="all_time">All Time</option>
              <option value="custom">Custom Range</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-0.5 h-4 w-4 text-[#52617D]"
              aria-hidden="true"
            />
          </div>

          {isLoading && (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" aria-hidden="true" />
          )}
        </div>

        <Link
          to="/reports"
          className="text-xs font-semibold text-[#2563EB] hover:underline"
        >
          View report →
        </Link>
      </div>

      {period === 'custom' && (
        <div className="rounded-xl border border-[#E6EBF3] bg-[#F8FAFE] p-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#52617D]" aria-hidden="true" />
            <div className="flex flex-1 items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(e) => handleStartChange(e.target.value)}
                aria-label="Custom start date"
                className="w-full min-w-0 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#101632] focus:border-[#2563EB] focus:outline-none"
              />
              <span className="text-xs text-[#52617D]">to</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={(e) => handleEndChange(e.target.value)}
                aria-label="Custom end date"
                className="w-full min-w-0 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#101632] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {effectiveError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <span>
              {tasks.length > 0 || timeEntries.length > 0
                ? 'Could not refresh summary. Existing totals may be out of date.'
                : effectiveError}
            </span>
          </div>
          {effectiveRetry && (
            <button
              type="button"
              onClick={effectiveRetry}
              className="shrink-0 font-semibold underline hover:text-[#7F1D1D] cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {(!effectiveError || tasks.length > 0 || timeEntries.length > 0) && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#101632] tabular-nums-strict leading-tight">
                {formatDuration(metrics.savedSeconds)}
              </div>
              <div className="mt-0.5 text-xs text-[#52617D]">Tracked time</div>
              {metrics.isTimerRunningInPeriod && metrics.liveSeconds > 0 && (
                <div className="mt-1 inline-flex items-center rounded-md bg-[#EFF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#2563EB] tabular-nums-strict">
                  +{formatDuration(metrics.liveSeconds)} live
                </div>
              )}
            </div>

            <div>
              <div className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#101632] tabular-nums-strict leading-tight">
                {metrics.totalTasksCount > 0 ? `${completionPct}%` : '—'}
              </div>
              <div className="mt-0.5 text-xs text-[#52617D]">Tasks completed</div>
              {metrics.totalTasksCount > 0 && (
                <div className="mt-0.5 text-[11px] text-[#64748B] tabular-nums-strict">
                  {metrics.completedTasksCount} of {metrics.totalTasksCount}
                </div>
              )}
            </div>
          </div>

          {/* Restrained 7-day blue bar chart */}
          <div className="pt-1">
            <div className="grid h-16 grid-cols-7 items-end gap-2">
              {weekDays.map((day) => {
                const heightPercent =
                  day.totalSeconds > 0 && maxDaySeconds > 0
                    ? Math.max(18, Math.round((day.totalSeconds / maxDaySeconds) * 100))
                    : 10;

                return (
                  <div
                    key={day.iso}
                    className="flex h-full flex-col items-center justify-end gap-1.5"
                    title={`${day.name}: ${formatDuration(day.totalSeconds)}`}
                    aria-label={`${day.name}: ${formatDuration(day.totalSeconds)}`}
                  >
                    <div
                      className={`w-full max-w-[26px] rounded-md transition-all duration-200 ${
                        day.isToday
                          ? 'bg-[#2563EB]'
                          : day.totalSeconds > 0
                            ? 'bg-[#A9C5F8]'
                            : 'bg-[#EFF4FF]'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                    <span
                      className={`text-[11px] leading-none ${
                        day.isToday ? 'font-semibold text-[#101632]' : 'text-[#52617D]'
                      }`}
                    >
                      {day.name}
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
