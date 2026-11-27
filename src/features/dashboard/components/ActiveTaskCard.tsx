import { Link } from 'react-router-dom';
import { Folder, Pause, Play, Square, Timer } from 'lucide-react';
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
        aria-label="Active Focus Session"
        className={`rounded-xl border bg-white p-4 shadow-[var(--shadow-card)] ${
          isRunning ? 'border-[#93C5FD]' : 'border-[#E2E8F0]'
        }`}
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isRunning
                    ? 'bg-[#2563EB] animate-pulse'
                    : isPaused
                      ? 'bg-[#92400E]'
                      : 'bg-[#475569]'
                }`}
              />
              <span className={isPaused ? 'text-[#92400E]' : 'text-[#1D4ED8]'}>
                {isRunning
                  ? 'Running · active session (unsaved)'
                  : isPaused
                    ? 'Paused · prior segment saved'
                    : 'Recovering session'}
              </span>
            </div>

            <h2 className="mt-1 truncate text-base font-semibold text-[#0F172A]">
              <Link
                to={`/tasks/${activeTask.id}`}
                className="hover:text-[#2563EB] transition-colors"
              >
                {activeTask.title}
              </Link>
            </h2>

            {activeProject && (
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B]">
                <Folder className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeProject.name}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div
              data-testid="active-timer-clock"
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums-strict"
            >
              {formatClockHHMMSS(activeElapsedSeconds)}
            </div>

            <div className="flex items-center gap-2">
              {isRunning ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onPause}
                  aria-label="Pause active focus session"
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onResume}
                  aria-label="Resume active focus session"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </Button>
              )}

              <Button
                variant={isRunning ? 'primary' : 'secondary'}
                size="sm"
                onClick={onStop}
                aria-label="Stop and save focus session"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Stop &amp; save</span>
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Idle State: Grounded compact focus strip
  return (
    <section
      aria-label="Focus Session"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-[var(--shadow-card)]"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#475569]">
          <Timer className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-[#64748B]">
            {quickStartCandidate ? 'Suggested focus' : 'No active timer'}
          </div>
          <div className="truncate text-sm font-medium text-[#0F172A]">
            {quickStartCandidate
              ? `${quickStartCandidate.title}${quickStartProject ? ` · ${quickStartProject.name}` : ''}${
                  quickStartCandidate.plannedDurationMinutes
                    ? ` (${formatDuration(quickStartCandidate.plannedDurationMinutes * 60)})`
                    : ''
                }`
              : 'Pick an open task to start tracking time'}
          </div>
        </div>
      </div>

      {quickStartCandidate ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onStartFocus(quickStartCandidate.id)}
          aria-label={`Start focus session for ${quickStartCandidate.title}`}
        >
          <Play className="h-3 w-3 fill-current text-[#2563EB]" aria-hidden="true" />
          <span>Start focus</span>
        </Button>
      ) : (
        <Link
          to="/tasks?tab=all"
          className="text-xs font-medium text-[#2563EB] hover:underline"
        >
          Open Tasks
        </Link>
      )}
    </section>
  );
}
