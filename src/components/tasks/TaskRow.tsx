import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  Inbox,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  calculateLiveActualSeconds,
  formatDuration,
  getLocalDateISO,
  isTaskOverdue,
} from '../../lib/timeMath';
import type {
  ActiveTimerState,
  DateFormatPreference,
  Profile,
  Project,
  Task,
  TaskCalendarBlock,
  TimeEntry,
} from '../../types/models';
import {
  addDaysISO,
  formatRelativeDateLabel,
  formatTimeDisplay,
} from '../../services/dailyPlanning';

export interface TaskRowProps {
  task: Task;
  project: Project | undefined;
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimerState | null;
  nowMs: number;
  onToggleComplete: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: () => void;
  onResumeTimer?: () => void;
  onEditTask: (task: Task) => void;
  /** Blocks specifically on the current context date (e.g. Today or Upcoming next date) */
  contextBlocks?: TaskCalendarBlock[];
  contextDurationMinutes?: number | null;
  hasNoTimeSet?: boolean;
  hasMissedEarlierBlock?: boolean;
  workspaceTodayIso?: string;
  dateFormat?: DateFormatPreference;
  timeFormat?: Profile['timeFormat'];
  showPriorityBadge?: boolean;
  divided?: boolean;
}

function TaskRowInner({
  task,
  project,
  timeEntries,
  activeTimer,
  nowMs,
  onToggleComplete,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onEditTask,
  contextBlocks,
  contextDurationMinutes,
  hasNoTimeSet,
  hasMissedEarlierBlock,
  workspaceTodayIso,
  dateFormat = 'DD/MM/YYYY',
  timeFormat = '12h',
  showPriorityBadge = false,
  divided = true,
}: TaskRowProps) {
  const { requestDeleteTask, archiveTask, deleteTask, scheduleTaskToDate } = useWorkspace();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmPermanentDelete, setConfirmPermanentDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const closeMenu = (restoreFocus = false) => {
    setMenuOpen(false);
    setConfirmPermanentDelete(false);
    if (restoreFocus) {
      requestAnimationFrame(() => menuButtonRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(
          menuContainerRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const currentIdx = items.findIndex((el) => el === document.activeElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          currentIdx === -1
            ? delta > 0
              ? 0
              : items.length - 1
            : (currentIdx + delta + items.length) % items.length;
        items[nextIdx]?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const todayIso = workspaceTodayIso || getLocalDateISO();
  const tomorrowIso = addDaysISO(todayIso, 1);
  const isCompleted = task.status === 'completed';

  const overdue =
    !isCompleted &&
    !task.isArchived &&
    !(contextBlocks && contextBlocks.length > 0) &&
    isTaskOverdue(
      {
        ...task,
        scheduledDate: task.scheduledEndDate || task.scheduledDate,
      },
      todayIso
    );

  const isThisTaskActive = activeTimer?.taskId === task.id;
  const isRunning = isThisTaskActive && activeTimer?.status === 'running';
  const isPaused = isThisTaskActive && activeTimer?.status === 'paused';

  const liveActualSeconds = calculateLiveActualSeconds(timeEntries, activeTimer, task.id, nowMs);
  const effectivePlannedMinutes =
    contextDurationMinutes !== undefined ? contextDurationMinutes : task.plannedDurationMinutes;

  const isMultiDay = Boolean(
    task.scheduledEndDate && task.scheduledDate && task.scheduledEndDate > task.scheduledDate
  );

  // Schedule display honoring workspace date & time preferences
  let scheduleLabel = 'Unscheduled';
  if (contextBlocks && contextBlocks.length > 0) {
    scheduleLabel = contextBlocks
      .map((b) => `${formatTimeDisplay(b.startTime, timeFormat)} – ${formatTimeDisplay(b.endTime, timeFormat)}`)
      .join(' · ');
  } else if (isMultiDay && task.scheduledDate && task.scheduledEndDate) {
    const startNice = formatRelativeDateLabel(task.scheduledDate, todayIso, dateFormat);
    const endNice = formatRelativeDateLabel(task.scheduledEndDate, todayIso, dateFormat);
    const daily = task.dailyPlannedMinutes ? ` · ${formatDuration(task.dailyPlannedMinutes * 60)}/day` : '';
    scheduleLabel = `${startNice} – ${endNice}${daily}`;
  } else if (task.scheduledDate) {
    const dateLabel = formatRelativeDateLabel(task.scheduledDate, todayIso, dateFormat);
    if (task.scheduledStartTime) {
      const timeLabel = formatTimeDisplay(task.scheduledStartTime, timeFormat);
      scheduleLabel = task.scheduledDate === todayIso ? `Today, ${timeLabel}` : `${dateLabel}, ${timeLabel}`;
    } else if (task.scheduledDate === todayIso) {
      scheduleLabel = hasNoTimeSet || !isCompleted ? 'No time set' : 'Today';
    } else {
      scheduleLabel = dateLabel;
    }
  }

  const estimateLabel =
    effectivePlannedMinutes && !(contextBlocks && contextBlocks.length > 0)
      ? `Est. ${formatDuration(effectivePlannedMinutes * 60)}`
      : null;

  const priorityPill =
    task.priority === 'high'
      ? { label: 'High', classes: 'bg-[#FEE2E2] text-[#B91C1C]' }
      : task.priority === 'medium' && (showPriorityBadge || task.status === 'in_progress')
        ? { label: 'Medium', classes: 'bg-[#FEF3C7] text-[#92400E]' }
        : task.priority === 'low' && showPriorityBadge
          ? { label: 'Low', classes: 'bg-[#F1F5FA] text-[#52617D]' }
          : null;

  const containerClasses = divided
    ? `group relative px-4 py-3.5 sm:px-5 transition-colors ${
        isThisTaskActive ? 'bg-[#EFF4FF]' : 'bg-white hover:bg-[#F8FAFE]'
      }`
    : `group relative rounded-2xl border px-4 py-3.5 sm:px-5 transition-colors ${
        isThisTaskActive
          ? 'border-[#DCE6FA] bg-[#EFF4FF]'
          : 'border-[#E6EBF3] bg-white hover:bg-[#F8FAFE]'
      }`;

  const canMoveToToday = !isCompleted && !task.isArchived && task.scheduledDate !== todayIso;
  const canMoveToTomorrow = !isCompleted && !task.isArchived && task.scheduledDate !== tomorrowIso;
  const canMoveToUnscheduled = !isCompleted && !task.isArchived && task.scheduledDate !== null;

  return (
    <div className={containerClasses}>
      <div className="flex flex-wrap items-start justify-between gap-x-2.5 gap-y-2 md:flex-nowrap md:items-center md:gap-4">
        {/* 1. Completion Control + Title + Project/Status Metadata */}
        <div className="order-1 flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={isCompleted}
            aria-label={isCompleted ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
            onClick={() => onToggleComplete(task.id)}
            className={`mt-0.5 flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              isCompleted
                ? 'bg-[#16A879] text-white hover:bg-[#138E66]'
                : 'border-[1.75px] border-[#CBD5E1] bg-white hover:border-[#2563EB]'
            }`}
          >
            {isCompleted && <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />}
          </button>

          <div className="min-w-0 flex-1">
            <Link
              to={`/tasks/${task.id}`}
              className={`block text-[14px] sm:text-[15px] font-medium leading-snug break-words transition-colors ${
                isCompleted
                  ? 'text-[#52617D] line-through'
                  : isThisTaskActive
                    ? 'text-[#1D4ED8]'
                    : 'text-[#101632] hover:text-[#2563EB]'
              }`}
            >
              {task.title}
            </Link>

            {(project ||
              isThisTaskActive ||
              task.status === 'in_progress' ||
              hasMissedEarlierBlock ||
              liveActualSeconds > 0) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#52617D]">
                {project && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[160px]">{project.name}</span>
                  </span>
                )}

                {isThisTaskActive && (
                  <span
                    className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                      isRunning
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {isRunning ? 'Active timer' : 'Paused timer'}
                  </span>
                )}

                {!isThisTaskActive && task.status === 'in_progress' && (
                  <span className="inline-flex items-center rounded-md bg-[#DBEAFE] px-1.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                    In progress
                  </span>
                )}

                {hasMissedEarlierBlock && !isCompleted && (
                  <span className="inline-flex items-center rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-medium text-[#92400E]">
                    Carryover
                  </span>
                )}

                {liveActualSeconds > 0 && (
                  <span className="text-[11px] text-[#64748B] tabular-nums-strict">
                    {formatDuration(liveActualSeconds)} logged
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2. Schedule Metadata & Priority/Overdue Pills (Line 2 on mobile, middle on md+) */}
        <div className="order-3 md:order-2 flex w-full md:w-auto min-w-0 flex-wrap items-center justify-between md:justify-end gap-x-3 gap-y-1.5 pl-8.5 md:pl-0 shrink-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums-strict md:min-w-[165px] lg:min-w-[195px]">
            <span
              className={`inline-flex items-center gap-1.5 ${
                overdue ? 'font-medium text-[#B91C1C]' : 'text-[#52617D]'
              }`}
            >
              {isCompleted && (contextBlocks?.length || task.scheduledStartTime) ? (
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
              ) : (
                <Calendar
                  className={`h-3.5 w-3.5 shrink-0 ${overdue ? 'text-[#B91C1C]' : 'text-[#64748B]'}`}
                  aria-hidden="true"
                />
              )}
              <span className="break-words">{scheduleLabel}</span>
            </span>

            {estimateLabel && (
              <span className="text-[11px] text-[#64748B] whitespace-nowrap">
                · {estimateLabel}
              </span>
            )}
          </div>

          {(overdue || priorityPill) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {overdue && (
                <span className="inline-flex items-center rounded-md bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-medium text-[#B91C1C]">
                  Overdue
                </span>
              )}
              {priorityPill && (
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${priorityPill.classes}`}
                >
                  {priorityPill.label}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 3. Timer Action + Overflow Menu (stays paired on Line 1 mobile, far right on md+) */}
        <div className="order-2 md:order-3 flex items-center gap-1 shrink-0">
          {!isCompleted && !task.isArchived && (
            <button
              type="button"
              onClick={() => {
                if (isRunning) {
                  onPauseTimer();
                } else if (isPaused && onResumeTimer) {
                  onResumeTimer();
                } else {
                  onStartTimer(task.id);
                }
              }}
              aria-label={
                isRunning
                  ? `Pause timer for "${task.title}"`
                  : isPaused
                    ? `Resume timer for "${task.title}"`
                    : `Start timer for "${task.title}"`
              }
              title={isRunning ? 'Pause timer' : isPaused ? 'Resume timer' : 'Start timer'}
              className={`flex h-9 w-9 md:h-8.5 md:w-8.5 items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
                isThisTaskActive
                  ? 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                  : 'border-[#DCE6FA] bg-[#EFF4FF] text-[#2563EB] hover:bg-[#E8EEFC]'
              }`}
            >
              {isRunning ? (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
              )}
            </button>
          )}

          {/* Overflow Menu */}
          <div className="relative" ref={menuRef}>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => {
                setConfirmPermanentDelete(false);
                setMenuOpen((prev) => !prev);
              }}
              aria-label={`Task actions for "${task.title}"`}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex h-9 w-9 md:h-8.5 md:w-8.5 items-center justify-center rounded-[10px] text-[#52617D] hover:bg-[#E8EEFC]/60 hover:text-[#101632] transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                ref={menuContainerRef}
                role="menu"
                aria-label={`Actions for ${task.title}`}
                className="absolute right-0 top-full z-40 mt-1 w-52 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6EBF3] bg-white py-1.5 shadow-[var(--shadow-elevated)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu(false);
                    onToggleComplete(task.id);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                >
                  {isCompleted ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                      <span>Reopen task</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#16A879]" aria-hidden="true" />
                      <span>Complete task</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu(false);
                    navigate(`/tasks/${task.id}`);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                  <span>Open task details</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu(false);
                    onEditTask(task);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                  <span>Edit task</span>
                </button>

                {(canMoveToToday || canMoveToTomorrow || canMoveToUnscheduled) && (
                  <div className="my-1 border-t border-[#E6EBF3]" />
                )}

                {canMoveToToday && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      scheduleTaskToDate(task.id, todayIso);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    <span>Move to Today</span>
                  </button>
                )}

                {canMoveToTomorrow && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      scheduleTaskToDate(task.id, tomorrowIso);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                    <span>Move to Tomorrow</span>
                  </button>
                )}

                {canMoveToUnscheduled && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      scheduleTaskToDate(task.id, null);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
                  >
                    <Inbox className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                    <span>Move to Unscheduled</span>
                  </button>
                )}

                <div className="my-1 border-t border-[#E6EBF3]" />

                {task.isArchived ? (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu(false);
                        archiveTask(task.id, false);
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#2563EB] hover:bg-[#EFF4FF] focus:bg-[#EFF4FF] focus:outline-none cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore task</span>
                    </button>

                    {!confirmPermanentDelete ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setConfirmPermanentDelete(true)}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 focus:bg-[#FEE2E2]/50 focus:outline-none cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete permanently</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          closeMenu(false);
                          deleteTask(task.id);
                        }}
                        className="flex w-full items-center gap-2.5 bg-[#FEE2E2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FECACA] focus:outline-none cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Confirm permanent delete</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      requestDeleteTask(task);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 focus:bg-[#FEE2E2]/50 focus:outline-none cursor-pointer"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Move to archive</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const TaskRow = React.memo(TaskRowInner, (prev, next) => {
  const prevWasActive = prev.activeTimer?.taskId === prev.task.id;
  const nextIsActive = next.activeTimer?.taskId === next.task.id;

  if (prevWasActive || nextIsActive) {
    if (prev.nowMs !== next.nowMs) return false;
    if (prev.activeTimer?.status !== next.activeTimer?.status) return false;
    if (prev.activeTimer?.taskId !== next.activeTimer?.taskId) return false;
  }

  return (
    prev.task === next.task &&
    prev.project === next.project &&
    prev.timeEntries === next.timeEntries &&
    prev.contextBlocks === next.contextBlocks &&
    prev.contextDurationMinutes === next.contextDurationMinutes &&
    prev.hasNoTimeSet === next.hasNoTimeSet &&
    prev.hasMissedEarlierBlock === next.hasMissedEarlierBlock &&
    prev.workspaceTodayIso === next.workspaceTodayIso &&
    prev.dateFormat === next.dateFormat &&
    prev.timeFormat === next.timeFormat &&
    prev.showPriorityBadge === next.showPriorityBadge &&
    prev.divided === next.divided
  );
});
