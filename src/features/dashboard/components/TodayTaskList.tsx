import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Loader2, Plus } from 'lucide-react';
import type { ActiveTimerState, Profile, Project, Task, TimeEntry } from '../../../types/models';
import type { TodayTaskEntry } from '../../../services/dailyPlanning';
import { TodayTaskRow } from './TodayTaskRow';
import { Button } from '../../../components/ui/Button';
import { ErrorState, LoadingSkeleton, StaleDataBanner } from '../../../components/ui/StateViews';

export interface TodayTaskListProps {
  todayEntries: TodayTaskEntry[];
  overdueEntries: Task[];
  projects: Project[];
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimerState | null;
  nowMs: number;
  completedCount: number;
  timeFormat: Profile['timeFormat'];
  todayIso: string;
  isLoading: boolean;
  dataError: string | null;
  onRetry: () => void;
  onToggleComplete: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onEditTask: (task: Task) => void;
  onQuickAdd: (title: string) => Promise<boolean>;
}

export function TodayTaskList({
  todayEntries,
  overdueEntries,
  projects,
  timeEntries,
  activeTimer,
  nowMs,
  completedCount,
  timeFormat,
  todayIso,
  isLoading,
  dataError,
  onRetry,
  onToggleComplete,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onEditTask,
  onQuickAdd,
}: TodayTaskListProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [isSavingQuickAdd, setIsSavingQuickAdd] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);

  // Genuine `/` keyboard shortcut focuses Quick-add when no input is focused
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      quickInputRef.current?.focus();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  const openEntries = todayEntries.filter((e) => e.task.status !== 'completed');
  const completedEntries = todayEntries.filter((e) => e.task.status === 'completed');

  const progressPct =
    todayEntries.length > 0 ? Math.round((completedCount / todayEntries.length) * 100) : 0;

  return (
    <div className="space-y-4">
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
        className="rounded-[20px] border border-[#E6EBF3] bg-white p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-5"
      >
        {/* 1. Single Meaningful Completion Progress Bar (hidden on genuinely empty day) */}
        {todayEntries.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-[#101632] tabular-nums-strict">
                {completedCount} of {todayEntries.length}{' '}
                {todayEntries.length === 1 ? 'task' : 'tasks'} completed
              </span>
              <span className="text-[13px] font-semibold text-[#52617D] tabular-nums-strict">
                {progressPct}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Today's task completion progress"
              className="h-2 w-full overflow-hidden rounded-full bg-[#E8EEFC]"
            >
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* 2. Quick Inline Capture */}
        <form onSubmit={handleSubmit}>
          <div className="flex h-11.5 items-center gap-2.5 rounded-xl border border-[#E6EBF3] bg-[#F8FAFE] px-3.5 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
            <Plus className="h-4.5 w-4.5 shrink-0 text-[#52617D]" aria-hidden="true" />
            <input
              ref={quickInputRef}
              type="text"
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                if (quickError) setQuickError(null);
              }}
              disabled={isSavingQuickAdd}
              placeholder="Add a task for today…"
              aria-label="Add a task for today"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#101632] placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
            />
            {quickTitle.trim() ? (
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isSavingQuickAdd}
                className="h-8 px-3 text-xs"
              >
                {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                <span>{isSavingQuickAdd ? 'Adding…' : 'Add'}</span>
              </Button>
            ) : (
              <kbd className="hidden sm:inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#E6EBF3] bg-white text-[11px] font-medium text-[#64748B]">
                /
              </kbd>
            )}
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

        {/* 3. Loading Skeleton, Populated Open + Completed Lists, or Genuine Empty State */}
        {isLoading && todayEntries.length === 0 ? (
          <LoadingSkeleton rows={4} label="Loading today's tasks..." />
        ) : todayEntries.length > 0 ? (
          <div className="space-y-5">
            {/* Open / Scheduled Tasks */}
            {openEntries.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[13px] font-semibold text-[#52617D]">
                    Scheduled ({openEntries.length})
                  </h2>
                  <Link
                    to="/tasks"
                    className="text-xs font-medium text-[#2563EB] hover:underline"
                  >
                    Open Tasks →
                  </Link>
                </div>

                <div className="divide-y divide-[#F1F5FA] border-t border-[#F1F5FA]">
                  {openEntries.map((entry) => (
                    <TodayTaskRow
                      key={entry.task.id}
                      task={entry.task}
                      project={projects.find((p) => p.id === entry.task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      todayBlocks={entry.todayBlocks}
                      hasNoTimeSet={entry.hasNoTimeSet}
                      hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                      workspaceTodayIso={todayIso}
                      timeFormat={timeFormat}
                      onToggleComplete={onToggleComplete}
                      onStartTimer={onStartTimer}
                      onPauseTimer={onPauseTimer}
                      onResumeTimer={onResumeTimer}
                      onEditTask={onEditTask}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Completed Tasks */}
            {completedEntries.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[13px] font-semibold text-[#52617D]">
                    Completed ({completedEntries.length})
                  </h2>
                  {openEntries.length === 0 && (
                    <Link
                      to="/tasks"
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Open Tasks →
                    </Link>
                  )}
                </div>

                <div className="divide-y divide-[#F1F5FA] border-t border-[#F1F5FA]">
                  {completedEntries.map((entry) => (
                    <TodayTaskRow
                      key={entry.task.id}
                      task={entry.task}
                      project={projects.find((p) => p.id === entry.task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      todayBlocks={entry.todayBlocks}
                      hasNoTimeSet={entry.hasNoTimeSet}
                      hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                      workspaceTodayIso={todayIso}
                      timeFormat={timeFormat}
                      onToggleComplete={onToggleComplete}
                      onStartTimer={onStartTimer}
                      onPauseTimer={onPauseTimer}
                      onResumeTimer={onResumeTimer}
                      onEditTask={onEditTask}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : dataError ? null : (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-[#16A879]" aria-hidden="true" />
            <h2 className="mt-2.5 text-sm font-semibold text-[#101632]">
              No tasks scheduled for today
            </h2>
            <p className="mt-1 text-[13px] text-[#52617D]">
              Use the quick-add input above or press New task to plan your day.
            </p>
            <div className="mt-3">
              <Link
                to="/tasks"
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Open Tasks →
              </Link>
            </div>
          </div>
        )}

        {/* 4. Separated Overdue Section when present */}
        {overdueEntries.length > 0 && (
          <div className="rounded-xl border border-[#FECACA]/70 bg-[#FEF2F2]/60 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                      aria-label={`Complete overdue task "${task.title}"`}
                      onClick={() => onToggleComplete(task.id)}
                      className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#CBD5E1] bg-white hover:border-[#2563EB] cursor-pointer"
                    />
                    <Link
                      to={`/tasks/${task.id}`}
                      className="min-w-0 flex-1 text-[13px] font-medium text-[#101632] hover:text-[#2563EB] break-words"
                    >
                      {task.title}
                    </Link>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                    <span className="text-xs font-medium text-[#B91C1C] tabular-nums-strict">
                      {task.scheduledEndDate || task.scheduledDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Reschedule ${task.title}`}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-white cursor-pointer"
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
