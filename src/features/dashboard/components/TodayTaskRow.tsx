import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { calculateLiveActualSeconds, formatDuration } from '../../../lib/timeMath';
import type {
  ActiveTimerState,
  Profile,
  Project,
  Task,
  TaskCalendarBlock,
  TimeEntry,
} from '../../../types/models';
import { addDaysISO, formatTimeDisplay } from '../../../services/dailyPlanning';

export interface TodayTaskRowProps {
  task: Task;
  project?: Project;
  timeEntries: TimeEntry[];
  activeTimer: ActiveTimerState | null;
  nowMs: number;
  todayBlocks: TaskCalendarBlock[];
  hasNoTimeSet: boolean;
  hasMissedEarlierBlock: boolean;
  workspaceTodayIso: string;
  timeFormat: Profile['timeFormat'];
  onToggleComplete: (taskId: string) => void;
  onStartTimer: (taskId: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onEditTask: (task: Task) => void;
}

export function TodayTaskRow({
  task,
  project,
  timeEntries,
  activeTimer,
  nowMs,
  todayBlocks,
  hasNoTimeSet,
  hasMissedEarlierBlock,
  workspaceTodayIso,
  timeFormat,
  onToggleComplete,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onEditTask,
}: TodayTaskRowProps) {
  const { requestDeleteTask, scheduleTaskToDate } = useWorkspace();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
        requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const isCompleted = task.status === 'completed';
  const isThisTaskActive = activeTimer?.taskId === task.id;
  const isRunning = isThisTaskActive && activeTimer?.status === 'running';
  const isPaused = isThisTaskActive && activeTimer?.status === 'paused';

  const liveActualSeconds = calculateLiveActualSeconds(timeEntries, activeTimer, task.id, nowMs);
  const tomorrowIso = addDaysISO(workspaceTodayIso, 1);

  const timeDisplay =
    todayBlocks.length > 0
      ? todayBlocks
          .map((b) => `${formatTimeDisplay(b.startTime, timeFormat)} – ${formatTimeDisplay(b.endTime, timeFormat)}`)
          .join(' · ')
      : task.scheduledStartTime
        ? formatTimeDisplay(task.scheduledStartTime, timeFormat)
        : hasNoTimeSet && !isCompleted
          ? 'No time set'
          : isCompleted && liveActualSeconds > 0
            ? formatDuration(liveActualSeconds)
            : '';

  const showClockIcon = isCompleted && (todayBlocks.length > 0 || Boolean(task.scheduledStartTime));

  return (
    <div
      className={`group relative flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-3.5 transition-colors rounded-xl ${
        isThisTaskActive
          ? 'bg-[#EFF4FF]'
          : 'hover:bg-[#F8FAFE]'
      }`}
    >
      {/* Left: Circular completion check + Title + Subtle project/status metadata */}
      <div className="flex min-w-0 flex-1 items-start gap-3 basis-[210px]">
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
            task.priority === 'high' ||
            task.status === 'in_progress' ||
            isThisTaskActive ||
            hasMissedEarlierBlock ||
            (!isCompleted && liveActualSeconds > 0)) && (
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

              {task.priority === 'high' && !isCompleted && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FEE2E2] px-1.5 py-0.5 text-[11px] font-medium text-[#B91C1C]">
                  High
                </span>
              )}

              {isThisTaskActive && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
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

              {!isCompleted && liveActualSeconds > 0 && (
                <span className="text-[11px] text-[#64748B] tabular-nums-strict">
                  {formatDuration(liveActualSeconds)} logged
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Scheduled time range / No time set + Timer control + Overflow actions */}
      <div className="flex w-full sm:w-auto min-w-0 items-center justify-between sm:justify-end gap-2 sm:shrink-0 pl-8.5 sm:pl-0">
        {timeDisplay ? (
          <span
            className={`inline-flex min-w-0 items-start sm:items-center gap-1.5 text-xs tabular-nums-strict sm:whitespace-nowrap ${
              hasNoTimeSet && todayBlocks.length === 0 && !isCompleted
                ? 'text-[#64748B]'
                : 'font-medium text-[#52617D]'
            }`}
          >
            {showClockIcon ? (
              <Clock className="mt-0.5 sm:mt-0 h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
            ) : (
              <Calendar className="mt-0.5 sm:mt-0 h-3.5 w-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
            )}
            <span className="break-words">{timeDisplay}</span>
          </span>
        ) : (
          <span className="sm:hidden" />
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {!isCompleted && !task.isArchived && (
            <button
              type="button"
              onClick={() => {
                if (isRunning) {
                  onPauseTimer();
                } else if (isPaused) {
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
              className={`flex h-8.5 w-8.5 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isThisTaskActive
                  ? 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                  : 'border-[#E6EBF3] bg-white text-[#52617D] hover:border-[#CBD5E1] hover:bg-[#F5F7FC] hover:text-[#2563EB]'
              }`}
            >
              {isRunning ? (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current ml-0.5" aria-hidden="true" />
              )}
            </button>
          )}

          <div className="relative" ref={menuRef}>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={`Task actions for "${task.title}"`}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#52617D] hover:bg-[#E8EEFC]/60 hover:text-[#101632] transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label={`Actions for ${task.title}`}
                className="absolute right-0 top-full z-30 mt-1 w-48 rounded-xl border border-[#E6EBF3] bg-white py-1.5 shadow-[var(--shadow-elevated)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleComplete(task.id);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] cursor-pointer"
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
                    setMenuOpen(false);
                    navigate(`/tasks/${task.id}`);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                  <span>Open task details</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEditTask(task);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                  <span>Edit task</span>
                </button>

                {!isCompleted && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      scheduleTaskToDate(task.id, tomorrowIso);
                    }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#101632] hover:bg-[#F5F7FC] cursor-pointer"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-[#52617D]" aria-hidden="true" />
                    <span>Move to tomorrow</span>
                  </button>
                )}

                <div className="my-1 border-t border-[#E6EBF3]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    requestDeleteTask(task);
                  }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 cursor-pointer"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Move to archive</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
