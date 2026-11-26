import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Folder,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { ActiveTimerState, Profile, Project, Task } from '../../../types/models';
import { formatDuration } from '../../../lib/timeMath';
import { formatTimeDisplay, type TodayTaskEntry } from '../../../services/dailyPlanning';

export type DashboardFilter = 'all' | 'todo' | 'in_progress' | 'completed';

export interface TodayTaskListProps {
  todayEntries: TodayTaskEntry[];
  filteredEntries: TodayTaskEntry[];
  overdueEntries: Task[];
  projects: Project[];
  activeTimer: ActiveTimerState | null;
  statusFilter: DashboardFilter;
  todoCount: number;
  inProgressCount: number;
  completedCount: number;
  timeFormat: Profile['timeFormat'];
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
  activeTimer,
  statusFilter,
  todoCount,
  inProgressCount,
  completedCount,
  timeFormat,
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

  return (
    <section
      aria-label="Today's Tasks"
      className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs"
    >
      {/* Header: Title, Count Badge & View All Link */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold text-[#1A1F2C]">Today</h2>
          <span className="rounded-full bg-[#EDF2FE] px-3 py-0.5 text-xs font-semibold text-[#2F65F6] tabular-nums-strict">
            {todayEntries.length} {todayEntries.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        <Link
          to="/tasks?tab=today"
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#2F65F6] hover:underline cursor-pointer"
        >
          <span>View all</span>
          <ChevronRight className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
        </Link>
      </div>

      {/* Retryable Error Banner (keeps existing data visible if available) */}
      {dataError && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#F5C2C7] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C2414B]" aria-hidden="true" />
            <span>
              {todayEntries.length > 0
                ? 'Could not refresh latest tasks. Showing previously loaded items.'
                : dataError}
            </span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#F5C2C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Quick Inline Task Capture Form */}
      <form onSubmit={handleSubmit} className="mt-4">
        <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFD] p-1.5 transition-all focus-within:border-[#2F65F6] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2F65F6]/15">
          <Plus className="ml-2 h-4 w-4 text-[#667085] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => {
              setQuickTitle(e.target.value);
              if (quickError) setQuickError(null);
            }}
            disabled={isSavingQuickAdd}
            placeholder="Quick-add task to Today..."
            aria-label="Quick add task for today"
            className="h-9 flex-1 bg-transparent px-1.5 text-sm text-[#1A1F2C] placeholder:text-[#98A2B3] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim() || isSavingQuickAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F65F6] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity disabled:opacity-40 cursor-pointer active:scale-95"
          >
            {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
            <span>{isSavingQuickAdd ? 'Adding...' : 'Add'}</span>
          </button>
        </div>
        {quickError && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[#C2414B]">
            {quickError}
          </p>
        )}
        {quickFeedback && !quickError && (
          <p role="status" className="mt-1.5 text-xs font-medium text-[#16845B]">
            {quickFeedback}
          </p>
        )}
      </form>

      {/* Filter Tabs Bar — hidden on genuinely empty day to avoid noise */}
      {todayEntries.length > 0 && (
        <div
          className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-[#F0F3F9] pb-3"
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
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.key}
              onClick={() => onStatusFilterChange(tab.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#EDF2FE] text-[#2F65F6]'
                  : 'text-[#667085] hover:text-[#1A1F2C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Distinct Loading, Empty, and Populated States */}
      {isLoading && todayEntries.length === 0 ? (
        <div className="py-10 text-center" role="status" aria-live="polite">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2F65F6]" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-semibold text-[#1A1F2C]">Loading today&apos;s plan...</p>
          <p className="mt-1 text-xs text-[#667085]">Fetching your scheduled tasks and time blocks.</p>
        </div>
      ) : filteredEntries.length > 0 ? (
        <div className="mt-2 divide-y divide-[#F0F3F9]">
          {filteredEntries.map((entry) => {
            const { task, todayBlocks, todayDurationMinutes, hasNoTimeSet, hasMissedEarlierBlock } = entry;
            const project = projects.find((p) => p.id === task.projectId);
            const isDone = task.status === 'completed';
            const isThisTaskActive = activeTimer?.taskId === task.id;

            return (
              <div
                key={task.id}
                className="group -mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#F9FAFD]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isDone}
                    aria-label={isDone ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
                    onClick={() => onToggleComplete(task.id)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-all cursor-pointer ${
                      isDone
                        ? 'bg-[#2F65F6] text-white'
                        : 'border-2 border-[#D0D5DD] bg-white hover:border-[#2F65F6]'
                    }`}
                  >
                    {isDone && <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/tasks/${task.id}`}
                        className={`truncate text-sm font-semibold transition-colors ${
                          isDone
                            ? 'text-[#98A2B3] line-through'
                            : isThisTaskActive
                              ? 'text-[#2F65F6]'
                              : 'text-[#1A1F2C] hover:text-[#2F65F6]'
                        }`}
                      >
                        {task.title}
                      </Link>
                      {hasMissedEarlierBlock && (
                        <span className="shrink-0 rounded-full bg-[#FEF3E2] px-2 py-0.5 text-[10px] font-semibold text-[#B7791F]">
                          Carryover
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#667085]">
                      <span className="inline-flex items-center gap-1">
                        <Folder className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate max-w-[140px]">
                          {project ? project.name : 'Personal Workspace'}
                        </span>
                      </span>

                      {todayBlocks.length > 0 ? (
                        <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#2F65F6] tabular-nums-strict">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {todayBlocks.map((b, idx) => (
                            <span key={b.id}>
                              {idx > 0 ? ' · ' : ''}
                              {formatTimeDisplay(b.startTime, timeFormat)}–{formatTimeDisplay(b.endTime, timeFormat)}
                            </span>
                          ))}
                        </span>
                      ) : task.scheduledStartTime ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F65F6] tabular-nums-strict">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {formatTimeDisplay(task.scheduledStartTime, timeFormat)}
                        </span>
                      ) : hasNoTimeSet ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#667085]">
                          <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>No time set</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Right: Duration + Play Timer Button + Options */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="whitespace-nowrap text-xs font-semibold text-[#1A1F2C] tabular-nums-strict">
                    {todayDurationMinutes
                      ? formatDuration(todayDurationMinutes * 60)
                      : '—'}
                  </span>

                  {!isDone && (
                    <button
                      type="button"
                      onClick={() =>
                        isThisTaskActive && activeTimer?.status === 'running'
                          ? onPauseTimer()
                          : onStartTimer(task.id)
                      }
                      aria-label={
                        isThisTaskActive && activeTimer?.status === 'running'
                          ? `Pause timer for ${task.title}`
                          : `Start timer for ${task.title}`
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-all cursor-pointer active:scale-95 ${
                        isThisTaskActive
                          ? 'bg-[#2F65F6] text-white'
                          : 'bg-[#EDF2FE] text-[#2F65F6] hover:bg-[#DDE7FD]'
                      }`}
                    >
                      {isThisTaskActive && activeTimer?.status === 'running' ? (
                        <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    aria-label={`Edit task ${task.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#667085] hover:bg-[#F0F2F5] hover:text-[#1A1F2C] transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : dataError ? null : (
        <div className="py-8 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#16845B]" aria-hidden="true" />
          <h3 className="mt-2 text-sm font-bold text-[#1A1F2C]">
            {searchQuery.trim()
              ? 'No results for this search'
              : todayEntries.length === 0
              ? 'No tasks scheduled for today'
              : 'No tasks in this status'}
          </h3>
          <p className="mt-1 text-xs text-[#667085]">
            {searchQuery.trim()
              ? 'Try another keyword or clear your search filter.'
              : todayEntries.length === 0
              ? 'Use the quick-add field above to capture work for today.'
              : 'Choose another status filter or view all today tasks.'}
          </p>
          {(searchQuery.trim() && onClearSearch) || statusFilter !== 'all' ? (
            <div className="mt-3 flex items-center justify-center gap-2">
              {searchQuery.trim() && onClearSearch && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A1F2C] hover:bg-[#F8FAFD] cursor-pointer"
                >
                  Clear search
                </button>
              )}
              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => onStatusFilterChange('all')}
                  className="rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A1F2C] hover:bg-[#F8FAFD] cursor-pointer"
                >
                  Show all today
                </button>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Clearly Separated Overdue Work */}
      {overdueEntries.length > 0 && (
        <div className="mt-5 border-t border-[#F0F3F9] pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#C2414B]" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#C2414B]">
                Overdue ({overdueEntries.length})
              </h3>
            </div>
            <Link
              to="/tasks?tab=all"
              className="text-xs font-semibold text-[#2F65F6] hover:underline"
            >
              Review open tasks
            </Link>
          </div>
          <div className="mt-2.5 divide-y divide-[#F0F3F9]">
            {overdueEntries.slice(0, 4).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 py-2 text-xs"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={false}
                    aria-label={`Complete overdue task ${task.title}`}
                    onClick={() => onToggleComplete(task.id)}
                    className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border-2 border-[#D0D5DD] bg-white hover:border-[#2F65F6] cursor-pointer"
                  />
                  <Link
                    to={`/tasks/${task.id}`}
                    className="truncate font-semibold text-[#1A1F2C] hover:text-[#2F65F6]"
                  >
                    {task.title}
                  </Link>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-medium text-[#C2414B] tabular-nums-strict">
                    {task.scheduledEndDate || task.scheduledDate}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    aria-label={`Reschedule ${task.title}`}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#2F65F6] hover:bg-[#EDF2FE] cursor-pointer"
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
  );
}
