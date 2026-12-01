import { Link } from 'react-router-dom';
import { ExternalLink, Focus, Pause, Play, Square, Timer } from 'lucide-react';
import type { ActiveTimerState, Project, Task } from '../../../types/models';
import { formatClockHHMMSS, formatDuration } from '../../../lib/timeMath';
import { Button } from '../../../components/ui/Button';

export interface ActiveTaskCardProps {
  activeTimer: ActiveTimerState | null;
  activeTask: Task | null;
  activeProject?: Project;
  activeElapsedSeconds: number;
  quickStartCandidate: Task | null;
  quickStartProject?: Project;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onStartFocus: (taskId: string) => void;
}

export function ActiveTaskCard({
  activeTimer,
  activeTask,
  activeProject,
  activeElapsedSeconds,
  quickStartCandidate,
  quickStartProject,
  onPause,
  onResume,
  onStop,
  onStartFocus,
}: ActiveTaskCardProps) {
  const isRunning = activeTimer?.status === 'running';
  const isPaused = activeTimer?.status === 'paused';

  if (activeTimer && activeTask) {
    return (
      <section
        aria-label="Focus Session"
        className="rounded-[18px] border border-[#DCE6FA] bg-gradient-to-br from-[#F8FAFF] via-[#FFFFFF] to-[#EFF4FF] p-5 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-[#52617D]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#E8EEFC] text-[#2563EB]">
              <Focus className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className={isPaused ? 'font-semibold text-[#92400E]' : 'text-[#52617D]'}>
              {isRunning
                ? 'Focus session'
                : isPaused
                  ? 'Paused · prior segment saved'
                  : 'Recovering session'}
            </span>
          </div>

          <Link
            to={`/tasks/${activeTask.id}`}
            aria-label={`View task details for ${activeTask.title}`}
            title="View task details"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#52617D] hover:bg-white/80 hover:text-[#101632] transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <h2 className="mt-2.5 truncate text-[16px] font-semibold leading-snug text-[#101632]">
          <Link
            to={`/tasks/${activeTask.id}`}
            className="hover:text-[#2563EB] transition-colors"
          >
            {activeTask.title}
          </Link>
        </h2>

        {activeProject && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-[#52617D]">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: activeProject.color }}
              aria-hidden="true"
            />
            <span className="truncate">{activeProject.name}</span>
          </div>
        )}

        <div
          data-testid="active-timer-clock"
          className="mt-3 text-[34px] sm:text-[38px] font-semibold leading-none tracking-tight text-[#101632] tabular-nums-strict"
        >
          {formatClockHHMMSS(activeElapsedSeconds)}
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          {isRunning ? (
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause active focus session"
              title="Pause"
              className="flex h-10.5 w-13 shrink-0 items-center justify-center rounded-full border border-[#DCE6FA] bg-white text-[#2563EB] shadow-[var(--shadow-card)] hover:bg-[#EFF4FF] active:bg-[#E8EEFC] transition-colors cursor-pointer"
            >
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={onResume}
              aria-label="Resume active focus session"
              className="flex-1 rounded-full h-10.5 font-semibold"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Resume</span>
            </Button>
          )}

          <Button
            variant={isRunning ? 'primary' : 'secondary'}
            size="md"
            onClick={onStop}
            aria-label="Stop and save focus session"
            className="flex-1 rounded-full h-10.5 font-semibold"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>Stop &amp; save</span>
          </Button>
        </div>
      </section>
    );
  }

  // Adaptive compact Idle State (no giant empty 00:00:00 timer)
  return (
    <section
      aria-label="Focus Session"
      className="rounded-[18px] border border-[#DCE6FA] bg-gradient-to-br from-[#F8FAFF] via-[#FFFFFF] to-[#EFF4FF] p-4 sm:p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E8EEFC] text-[#2563EB]">
            <Timer className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-[#52617D]">
              {quickStartCandidate ? 'Suggested focus' : 'No active timer'}
            </div>
            <div className="mt-0.5 truncate text-sm font-semibold text-[#101632]">
              {quickStartCandidate
                ? quickStartCandidate.title
                : 'Pick an open task to start tracking'}
            </div>
            {quickStartCandidate && (quickStartProject || quickStartCandidate.plannedDurationMinutes) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52617D]">
                {quickStartProject && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: quickStartProject.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[140px]">{quickStartProject.name}</span>
                  </span>
                )}
                {quickStartCandidate.plannedDurationMinutes && (
                  <span className="tabular-nums-strict">
                    {formatDuration(quickStartCandidate.plannedDurationMinutes * 60)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3.5 flex items-center justify-end">
        {quickStartCandidate ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => onStartFocus(quickStartCandidate.id)}
            aria-label={`Start focus session for ${quickStartCandidate.title}`}
            className="w-full sm:w-auto rounded-xl h-9 px-4 font-semibold"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Start focus</span>
          </Button>
        ) : (
          <Link
            to="/tasks"
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            Browse tasks →
          </Link>
        )}
      </div>
    </section>
  );
}
