import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronRight } from 'lucide-react';
import type { Profile, Project, TaskCalendarBlock } from '../../../types/models';
import { formatDuration } from '../../../lib/timeMath';
import {
  formatRelativeDateLabel,
  formatTimeDisplay,
  type TodayTaskEntry,
  type UpcomingTaskEntry,
} from '../../../services/dailyPlanning';

export interface TodayScheduleCardProps {
  todayEntries: TodayTaskEntry[];
  upcomingEntries: UpcomingTaskEntry[];
  projects: Project[];
  todayIso: string;
  dateFormat: Profile['dateFormat'];
  timeFormat: Profile['timeFormat'];
}

interface ScheduledTimelineBlock {
  block: TaskCalendarBlock;
  taskTitle: string;
  taskId: string;
  isCompleted: boolean;
  project?: Project;
}

const SOFT_SURFACE_TONES = [
  'bg-[#EFF4FF] border-[#DCE6FA]',
  'bg-[#F0EBFC] border-[#E3DAF9]',
  'bg-[#ECFDF5] border-[#CBEFE0]',
];

export function TodayScheduleCard({
  todayEntries,
  upcomingEntries,
  projects,
  todayIso,
  dateFormat,
  timeFormat,
}: TodayScheduleCardProps) {
  const [view, setView] = useState<'today' | 'upcoming'>('today');

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  // Strict C01 + Section 16: derive chronological blocks ONLY from actual calendar allocations today
  const scheduledBlocksToday = useMemo<ScheduledTimelineBlock[]>(() => {
    const items: ScheduledTimelineBlock[] = [];
    for (const entry of todayEntries) {
      for (const block of entry.todayBlocks) {
        if (block.status === 'cancelled') continue;
        items.push({
          block,
          taskTitle: entry.task.title,
          taskId: entry.task.id,
          isCompleted: entry.task.status === 'completed',
          project: entry.task.projectId ? projectById.get(entry.task.projectId) : undefined,
        });
      }
    }
    return items.sort(
      (a, b) =>
        a.block.startTime.localeCompare(b.block.startTime) ||
        a.block.endTime.localeCompare(b.block.endTime)
    );
  }, [todayEntries, projectById]);

  const upcomingPreview = useMemo(
    () => upcomingEntries.slice(0, 4),
    [upcomingEntries]
  );

  const showingUpcoming = view === 'upcoming';

  return (
    <section
      aria-label={showingUpcoming ? 'Upcoming Schedule' : "Today's Schedule"}
      className="rounded-[18px] border border-[#E6EBF3] bg-white p-5 shadow-[var(--shadow-card)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-semibold tracking-tight text-[#101632]">
          {showingUpcoming ? 'Upcoming' : "Today's Schedule"}
        </h2>

        <Link
          to={showingUpcoming ? '/tasks?tab=upcoming' : '/calendar'}
          className="text-xs font-semibold text-[#2563EB] hover:underline"
        >
          {showingUpcoming ? 'View all →' : 'View calendar →'}
        </Link>
      </div>

      {/* Compact contextual view switch whenever upcoming tasks exist */}
      {upcomingEntries.length > 0 && (
        <div
          role="tablist"
          aria-label="Schedule view"
          className="inline-flex w-full rounded-xl bg-[#F5F7FC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!showingUpcoming}
            onClick={() => setView('today')}
            className={`flex-1 rounded-[9px] py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              !showingUpcoming
                ? 'bg-white text-[#101632] font-semibold shadow-[var(--shadow-card)]'
                : 'text-[#52617D] hover:text-[#101632]'
            }`}
          >
            Today ({scheduledBlocksToday.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={showingUpcoming}
            onClick={() => setView('upcoming')}
            className={`flex-1 rounded-[9px] py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              showingUpcoming
                ? 'bg-white text-[#101632] font-semibold shadow-[var(--shadow-card)]'
                : 'text-[#52617D] hover:text-[#101632]'
            }`}
          >
            Upcoming ({upcomingEntries.length})
          </button>
        </div>
      )}

      {!showingUpcoming ? (
        scheduledBlocksToday.length > 0 ? (
          <ol className="space-y-2.5">
            {scheduledBlocksToday.slice(0, 5).map((item, idx) => {
              const startLabel = formatTimeDisplay(item.block.startTime, timeFormat);
              const toneClass = SOFT_SURFACE_TONES[idx % SOFT_SURFACE_TONES.length];
              const dotColor = item.project?.color || '#2563EB';
              const isLast = idx === Math.min(scheduledBlocksToday.length, 5) - 1;

              return (
                <li key={item.block.id} className="flex items-stretch gap-2.5">
                  <div className="w-[62px] shrink-0 pt-2.5 text-right text-xs font-medium text-[#52617D] tabular-nums-strict">
                    {startLabel}
                  </div>

                  <div className="relative flex flex-col items-center pt-3.5 shrink-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
                      style={{ backgroundColor: dotColor }}
                      aria-hidden="true"
                    />
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="mt-1 w-px flex-1 bg-[#E6EBF3]"
                      />
                    )}
                  </div>

                  <Link
                    to={`/tasks/${item.taskId}`}
                    className={`min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 transition-opacity hover:opacity-90 ${toneClass}`}
                  >
                    <div
                      className={`truncate text-[13px] font-semibold ${
                        item.isCompleted ? 'text-[#52617D] line-through' : 'text-[#101632]'
                      }`}
                    >
                      {item.taskTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-[#52617D] tabular-nums-strict">
                      {formatDuration(item.block.durationMinutes * 60)}
                    </div>
                  </Link>
                </li>
              );
            })}
            {scheduledBlocksToday.length > 5 && (
              <li className="pt-1 text-right">
                <Link
                  to="/calendar"
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  +{scheduledBlocksToday.length - 5} more blocks today
                </Link>
              </li>
            )}
          </ol>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6EBF3] bg-[#F8FAFE] px-3.5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Calendar className="h-4 w-4 shrink-0 text-[#52617D]" aria-hidden="true" />
              <span className="text-xs text-[#52617D]">
                No time blocks scheduled for today.
              </span>
            </div>
            <Link
              to="/calendar"
              className="shrink-0 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Schedule
            </Link>
          </div>
        )
      ) : (
        <ul className="divide-y divide-[#F1F5FA]">
          {upcomingPreview.map((entry) => {
            const firstBlock = entry.nextDateBlocks[0];
            const timeText = firstBlock
              ? formatTimeDisplay(firstBlock.startTime, timeFormat)
              : entry.task.scheduledStartTime
                ? formatTimeDisplay(entry.task.scheduledStartTime, timeFormat)
                : '';

            return (
              <li key={entry.task.id} className="py-2.5 first:pt-0.5 last:pb-0">
                <Link
                  to={`/tasks/${entry.task.id}`}
                  className="group flex items-center justify-between gap-2.5 rounded-lg py-0.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[#101632] group-hover:text-[#2563EB] transition-colors">
                      {entry.task.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#52617D] tabular-nums-strict">
                      {formatRelativeDateLabel(entry.nextDateIso, todayIso, dateFormat)}
                      {timeText ? ` · ${timeText}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-medium text-[#52617D] tabular-nums-strict">
                      {entry.nextDateDurationMinutes
                        ? formatDuration(entry.nextDateDurationMinutes * 60)
                        : '—'}
                    </span>
                    <ChevronRight
                      className="h-3.5 w-3.5 text-[#64748B] group-hover:text-[#2563EB]"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
