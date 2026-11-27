import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Calendar,
  CalendarRange,
  Check,
  ExternalLink,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  RotateCcw,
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
  Profile,
  Project,
  Task,
  TaskCalendarBlock,
  TimeEntry,
} from '../../types/models';
import { formatTimeDisplay } from '../../services/dailyPlanning';
import { PriorityBadge, StatusBadge } from '../ui/Badges';

export interface TaskRowProps {
  task: Task;
  project: Project | undefined;
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimerState | null;
  nowMs: number;
  onToggleComplete: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: () => void;
  onEditTask: (task: Task) => void;
  compact?: boolean;
  /** Render inside a shared bordered list container (divided rows) instead of an isolated card */
  divided?: boolean;
  /** Blocks specifically on the current context date (e.g. Today or Upcoming next date) */
  contextBlocks?: TaskCalendarBlock[];
  contextDurationMinutes?: number | null;
  hasNoTimeSet?: boolean;
  hasMissedEarlierBlock?: boolean;
  workspaceTodayIso?: string;
  timeFormat?: Profile['timeFormat'];
}

export function TaskRow({
  task,
  project,
  timeEntries,
  activeTimer,
  nowMs,
  onToggleComplete,
  onStartTimer,
  onPauseTimer,
  onEditTask,
  compact = false,
  divided = false,
  contextBlocks,
  contextDurationMinutes,
  hasNoTimeSet,
  hasMissedEarlierBlock,
  workspaceTodayIso,
  timeFormat = '12h',
}: TaskRowProps) {
  const { requestDeleteTask, archiveTask } = useWorkspace();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const todayIso = workspaceTodayIso || getLocalDateISO();
  const isCompleted = task.status === 'completed';
  const overdue =
    task.status !== 'completed' &&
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

  const liveActualSeconds = calculateLiveActualSeconds(timeEntries, activeTimer, task.id, nowMs);
  const effectivePlannedMinutes =
    contextDurationMinutes !== undefined ? contextDurationMinutes : task.plannedDurationMinutes;
  const plannedLabel = effectivePlannedMinutes ? formatDuration(effectivePlannedMinutes * 60) : null;
  const actualLabel = formatDuration(liveActualSeconds);

  const isMultiDay = Boolean(
    task.scheduledEndDate && task.scheduledDate && task.scheduledEndDate > task.scheduledDate
  );
  const dailyHours = task.dailyPlannedMinutes ? `${task.dailyPlannedMinutes / 60}h/day` : '';

  const scheduleText =
    contextBlocks && contextBlocks.length > 0
      ? contextBlocks
          .map((b) => `${formatTimeDisplay(b.startTime, timeFormat)}–${formatTimeDisplay(b.endTime, timeFormat)}`)
          .join(' · ')
      : task.scheduledDate
        ? task.scheduledDate === todayIso
          ? task.scheduledStartTime
            ? `Today · ${formatTimeDisplay(task.scheduledStartTime, timeFormat)}`
            : hasNoTimeSet
              ? 'No time set'
              : 'Today'
          : task.scheduledStartTime
            ? `${task.scheduledDate} · ${formatTimeDisplay(task.scheduledStartTime, timeFormat)}`
            : `${task.scheduledDate} · No time set`
        : 'Unscheduled';

  const containerClass = divided
    ? `group relative flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
        isThisTaskActive ? 'bg-[#EFF6FF]' : 'bg-white hover:bg-[#F8FAFC]'
      }`
    : `group relative flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
        isThisTaskActive
          ? 'border-[#93C5FD] bg-[#EFF6FF]'
          : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
      }`;

  return (
    <div className={containerClass}>
      {/* Left: Completion checkbox + Title + Focused Metadata */}
      <div className="flex min-w-0 flex-1 items-start sm:items-center gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={isCompleted}
          aria-label={isCompleted ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
          onClick={() => onToggleComplete(task.id)}
          className={`mt-0.5 sm:mt-0 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors cursor-pointer ${
            isCompleted
              ? 'bg-[#2563EB] text-white'
              : 'border-[1.5px] border-[#CBD5E1] bg-white hover:border-[#2563EB]'
          }`}
        >
          {isCompleted && <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}
        </button>

        <div className="min-w-0 flex-1">
          <Link
            to={`/tasks/${task.id}`}
            className={`block text-sm font-medium leading-snug break-words transition-colors ${
              isCompleted
                ? 'text-[#64748B] line-through'
                : isThisTaskActive
                  ? 'text-[#1D4ED8]'
                  : 'text-[#0F172A] hover:text-[#2563EB]'
            }`}
          >
            {task.title}
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
            {project && (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: project.color }}
                  aria-hidden="true"
                />
                <span className="truncate max-w-[140px]">{project.name}</span>
              </span>
            )}

            {contextBlocks && contextBlocks.length > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] tabular-nums-strict">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{scheduleText}</span>
                {isMultiDay && <span className="text-[#475569] font-normal">· Multi-day</span>}
              </span>
            ) : isMultiDay ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] tabular-nums-strict">
                <CalendarRange className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {task.scheduledDate} – {task.scheduledEndDate}
                  {dailyHours ? ` · ${dailyHours}` : ''}
                </span>
              </span>
            ) : (
              <span className={`inline-flex items-center gap-1 tabular-nums-strict ${overdue ? 'font-medium text-[#B91C1C]' : ''}`}>
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                <span>{scheduleText}</span>
              </span>
            )}

            {hasMissedEarlierBlock && (
              <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-medium text-[#92400E]">
                Carryover
              </span>
            )}

            {(task.priority === 'high' || (!compact && task.priority !== 'low')) && (
              <PriorityBadge priority={task.priority} />
            )}

            {!compact && (overdue || task.status === 'in_progress' || isThisTaskActive) && (
              <StatusBadge
                status={task.status}
                isOverdue={overdue}
                timerState={isThisTaskActive ? activeTimer?.status : null}
              />
            )}
          </div>
        </div>
      </div>

      {/* Right: Tracked/Planned Duration + Timer Action + Menu */}
      <div className="flex items-center gap-2 shrink-0">
        {(liveActualSeconds > 0 || plannedLabel) && (
          <div className="hidden sm:block text-right tabular-nums-strict">
            <div className="text-xs font-medium text-[#0F172A] whitespace-nowrap">
              {liveActualSeconds > 0 ? (
                <>
                  <span className={isThisTaskActive ? 'text-[#2563EB] font-semibold' : ''}>
                    {actualLabel}
                  </span>
                  {plannedLabel && (
                    <span className="text-[#64748B]"> / {plannedLabel}</span>
                  )}
                </>
              ) : (
                <span className="text-[#475569]">{plannedLabel}</span>
              )}
            </div>
          </div>
        )}

        {!isCompleted && !task.isArchived && (
          <button
            type="button"
            onClick={() => (isRunning ? onPauseTimer() : onStartTimer(task.id))}
            aria-label={
              isRunning
                ? `Pause timer for "${task.title}"`
                : `Start timer for "${task.title}"`
            }
            title={isRunning ? 'Pause timer' : 'Start timer'}
            className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              isThisTaskActive
                ? 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:bg-[#F1F5F9] hover:text-[#2563EB]'
            }`}
          >
            {isRunning ? (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>
        )}

        {/* Contextual Action Menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Task actions for "${task.title}"`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1 w-44 rounded-lg border border-[#E2E8F0] bg-white py-1 shadow-[var(--shadow-elevated)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onEditTask(task);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <span>Edit task</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(`/tasks/${task.id}`);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
                <span>View details</span>
              </button>

              <div className="my-1 border-t border-[#E2E8F0]" />

              {task.isArchived ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    archiveTask(task.id, false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore task</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    requestDeleteTask(task);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 cursor-pointer"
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
  );
}
