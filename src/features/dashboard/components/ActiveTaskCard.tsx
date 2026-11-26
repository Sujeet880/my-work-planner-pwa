import { Link } from 'react-router-dom';
import { Folder, Pause, Play, Square, Timer } from 'lucide-react';
import type { ActiveTimerState, Project, Task } from '../../../types/models';
import { formatClockHHMMSS } from '../../../lib/timeMath';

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
        className="rounded-2xl border border-[#2F65F6]/30 bg-white p-5 shadow-xs transition-all"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F65F6]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isRunning
                    ? 'bg-[#2F65F6] animate-pulse'
                    : isPaused
                      ? 'bg-[#B7791F]'
                      : 'bg-[#4968D6]'
                }`}
              />
              <span>
                {isRunning
                  ? 'Live focus session (unsaved)'
                  : isPaused
                    ? 'Focus paused (prior segment saved)'
                    : 'Recovering session'}
              </span>
            </div>

            <h2 className="mt-1.5 truncate text-lg font-bold tracking-tight text-[#1A1F2C]">
              <Link
                to={`/tasks/${activeTask.id}`}
                className="hover:text-[#2F65F6] transition-colors"
              >
                {activeTask.title}
              </Link>
            </h2>

            <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#667085]">
              <Folder className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{activeProject ? activeProject.name : 'Personal Workspace'}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div
              data-testid="active-timer-clock"
              className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1A1F2C] tabular-nums-strict"
            >
              {formatClockHHMMSS(activeElapsedSeconds)}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F8FAFD] p-1">
              {isRunning ? (
                <button
                  type="button"
                  onClick={onPause}
                  aria-label="Pause active focus session"
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#1A1F2C] hover:bg-white transition-colors cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResume}
                  aria-label="Resume active focus session"
                  className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[#2F65F6] hover:bg-white transition-colors cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </button>
              )}

              <button
                type="button"
                onClick={onStop}
                aria-label="Stop and save focus session"
                className="flex items-center gap-1.5 rounded-full bg-[#2F65F6] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2554DB] cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Stop & Save</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Idle State: Compressed quiet focus bar (avoids large 00:00:00 display when idle)
  return (
    <section
      aria-label="Focus Session"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-3 shadow-xs"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF2FE] text-[#2F65F6]">
          <Timer className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#667085]">
            {quickStartCandidate ? 'Ready to focus' : 'No active timer'}
          </div>
          <div className="truncate text-sm font-semibold text-[#1A1F2C]">
            {quickStartCandidate
              ? `${quickStartCandidate.title}${quickStartProject ? ` · ${quickStartProject.name}` : ''}`
              : 'Pick any open task to start a session'}
          </div>
        </div>
      </div>

      {quickStartCandidate && (
        <button
          type="button"
          onClick={() => onStartFocus(quickStartCandidate.id)}
          aria-label={`Start focus session for ${quickStartCandidate.title}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF2FE] px-3.5 py-1.5 text-xs font-semibold text-[#2F65F6] hover:bg-[#DDE7FD] transition-colors cursor-pointer active:scale-95"
        >
          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          <span>Start focus</span>
        </button>
      )}
    </section>
  );
}
