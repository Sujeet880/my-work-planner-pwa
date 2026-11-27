import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, Plus } from 'lucide-react';
import type { ActiveTimerState, Profile, Project, Task, TimeEntry } from '../../../types/models';
import type { TodayTaskEntry } from '../../../services/dailyPlanning';
import { TaskRow } from '../../../components/tasks/TaskRow';
import { Button } from '../../../components/ui/Button';
import { ErrorState, LoadingSkeleton, StaleDataBanner } from '../../../components/ui/StateViews';

export type DashboardFilter = 'all' | 'todo' | 'in_progress' | 'completed';

export interface TodayTaskListProps {
  todayEntries: TodayTaskEntry[];
  filteredEntries: TodayTaskEntry[];
  overdueEntries: Task[];
  projects: Project[];
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimerState | null;
  nowMs: number;
  statusFilter: DashboardFilter;
  todoCount: number;
  inProgressCount: number;
  completedCount: number;
  timeFormat: Profile['timeFormat'];
  todayIso: string;
  isLoading: boolean;
  dataError: string | null;
  searchQuery?: string;
  onClearSearch?: () => void;
  onRetry: () => void;
  onStatusFilterChange: (filter: DashboardFilter) => void;
  onToggleComplete: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: () => void;
  onEditTask: (task: Task) => void;
  onQuickAdd: (title: string) => Promise<boolean>;
}

export function TodayTaskList({
  todayEntries,
  filteredEntries,
  overdueEntries,
  projects,
  timeEntries,
  activeTimer,
  nowMs,
  statusFilter,
  todoCount,
  inProgressCount,
  completedCount,
  timeFormat,
  todayIso,
  isLoading,
  dataError,
  searchQuery = '',
  onClearSearch,
  onRetry,
  onStatusFilterChange,
  onToggleComplete,
  onStartTimer,
  onPauseTimer,
  onEditTask,
  onQuickAdd,
}: TodayTaskListProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [isSavingQuickAdd, setIsSavingQuickAdd] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || isSavingQuickAdd) return;

    setIsSavingQuickAdd(true);
    setQuickError(null);
    setQuickFeedback(null);

    try {
      const ok = await onQuickAdd(trimmed);
      if (ok) {
        setQuickTitle('');
        setQuickFeedback('Added to Today');
        setTimeout(() => setQuickFeedback(null), 2500);
      } else {
        setQuickError('Could not save task. Your draft was kept — please try again.');
      }
    } finally {
      setIsSavingQuickAdd(false);
    }
  };

  const progressPct =
    todayEntries.length > 0 ? Math.round((completedCount / todayEntries.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Error / Stale Feedback */}
      {dataError &&
        (todayEntries.length > 0 ? (
          <StaleDataBanner message={dataError} onRetry={onRetry} />
        ) : (
          <ErrorState
            title="Could not load today's tasks"
            message={dataError}
            onRetry={onRetry}
          />
        ))}

      <section
        aria-label="Today's Tasks"
        className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)]"
      >
        {/* Header & Quick Capture */}
        <div className="border-b border-[#E2E8F0] p-4 sm:px-5 sm:py-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-[#0F172A]">Today&apos;s plan</h2>
              {todayEntries.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#64748B] tabular-nums-strict">
                    {completedCount} of {todayEntries.length} completed
                  </span>
                  <div
                    className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-[#F1F5F9]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/tasks"
              className="text-xs font-medium text-[#2563EB] hover:underline"
            >
              Open Tasks
            </Link>
          </div>

          {/* Quick Inline Capture */}
          <form onSubmit={handleSubmit}>
            <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
              <Plus className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  if (quickError) setQuickError(null);
                }}
                disabled={isSavingQuickAdd}
                placeholder="Add a task for today…"
                aria-label="Add a task for today"
                className="h-8 flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!quickTitle.trim() || isSavingQuickAdd}
                className="h-7 px-3 text-xs"
              >
                {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                <span>{isSavingQuickAdd ? 'Adding…' : 'Add'}</span>
              </Button>
            </div>
            {quickError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                {quickError}
              </p>
            )}
            {quickFeedback && !quickError && (
              <p role="status" className="mt-1.5 text-xs font-medium text-[#15803D]">
                {quickFeedback}
              </p>
            )}
          </form>

          {/* Compact Filter Tabs — hidden on genuinely empty day */}
          {todayEntries.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1 pt-0.5"
              role="tablist"
              aria-label="Filter today tasks by status"
            >
              {(
                [
                  { key: 'all', label: `All (${todayEntries.length})` },
                  { key: 'todo', label: `To Do (${todoCount})` },
                  { key: 'in_progress', label: `In Progress (${inProgressCount})` },
                  { key: 'completed', label: `Done (${completedCount})` },
                ] as { key: DashboardFilter; label: string }[]
              ).map((tab) => {
                const selected = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onStatusFilterChange(tab.key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                        : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Distinct Loading, Populated, or Empty Body */}
        {isLoading && todayEntries.length === 0 ? (
          <div className="p-4">
            <LoadingSkeleton rows={4} label="Loading today's tasks..." />
          </div>
        ) : filteredEntries.length > 0 ? (
          <div className="divide-y divide-[#F1F5F9]">
            {filteredEntries.map((entry) => (
              <TaskRow
                key={entry.task.id}
                task={entry.task}
                project={projects.find((p) => p.id === entry.task.projectId)}
                timeEntries={timeEntries}
                activeTimer={activeTimer}
                nowMs={nowMs}
                contextBlocks={entry.todayBlocks}
                contextDurationMinutes={entry.todayDurationMinutes}
                hasNoTimeSet={entry.hasNoTimeSet}
                hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                workspaceTodayIso={todayIso}
                timeFormat={timeFormat}
                compact
                divided
                onToggleComplete={onToggleComplete}
                onStartTimer={onStartTimer}
                onPauseTimer={onPauseTimer}
                onEditTask={onEditTask}
              />
            ))}
          </div>
        ) : dataError ? null : (
          <div className="px-6 py-8 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-[#15803D]" aria-hidden="true" />
            <h3 className="mt-2 text-sm font-semibold text-[#0F172A]">
              {searchQuery.trim()
                ? 'No results for this search'
                : todayEntries.length === 0
                  ? 'No tasks scheduled for today'
                  : 'No tasks in this status'}
            </h3>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {searchQuery.trim()
                ? 'Try a different keyword or clear your search filter.'
                : todayEntries.length === 0
                  ? 'Use the quick-add input above to plan work for today.'
                  : 'Choose another status filter or view all today tasks.'}
            </p>
            {(searchQuery.trim() && onClearSearch) || statusFilter !== 'all' ? (
              <div className="mt-3 flex items-center justify-center gap-2">
                {searchQuery.trim() && onClearSearch && (
                  <Button variant="secondary" size="sm" onClick={onClearSearch}>
                    Clear search
                  </Button>
                )}
                {statusFilter !== 'all' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onStatusFilterChange('all')}
                  >
                    Show all today
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        )}

        {/* Separated Overdue Section */}
        {overdueEntries.length > 0 && (
          <div className="border-t border-[#E2E8F0] bg-[#FEF2F2]/40 px-4 py-3 sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Overdue ({overdueEntries.length})</span>
              </div>
              <Link
                to="/tasks?tab=all"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                Review open tasks
              </Link>
            </div>
            <div className="mt-2 divide-y divide-[#FECACA]/50">
              {overdueEntries.slice(0, 4).map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1.5 py-2 text-xs"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 basis-[180px]">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={false}
                      aria-label={`Complete overdue task ${task.title}`}
                      onClick={() => onToggleComplete(task.id)}
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] border-[#CBD5E1] bg-white hover:border-[#2563EB] cursor-pointer"
                    />
                    <Link
                      to={`/tasks/${task.id}`}
                      className="min-w-0 flex-1 text-[13px] font-medium text-[#0F172A] hover:text-[#2563EB] break-words"
                    >
                      {task.title}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-6.5 sm:pl-0">
                    <span className="text-xs font-medium text-[#B91C1C] tabular-nums-strict">
                      {task.scheduledEndDate || task.scheduledDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Reschedule ${task.title}`}
                      className="rounded-md px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                    >
                      Reschedule
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
