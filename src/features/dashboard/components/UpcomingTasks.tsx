import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Profile } from '../../../types/models';
import { formatDuration } from '../../../lib/timeMath';
import {
  formatRelativeDateLabel,
  formatTimeDisplay,
  type UpcomingTaskEntry,
} from '../../../services/dailyPlanning';

export interface UpcomingTasksProps {
  upcomingEntries: UpcomingTaskEntry[];
  todayIso: string;
  dateFormat: Profile['dateFormat'];
  timeFormat: Profile['timeFormat'];
}

export function UpcomingTasks({
  upcomingEntries,
  todayIso,
  dateFormat,
  timeFormat,
}: UpcomingTasksProps) {
  return (
    <section
      aria-label="Upcoming"
      className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#0F172A]">Upcoming</h2>
        <Link
          to="/tasks?tab=upcoming"
          className="text-xs font-medium text-[#2563EB] hover:underline"
        >
          View all
        </Link>
      </div>

      {upcomingEntries.length > 0 ? (
        <ul className="mt-3 divide-y divide-[#F1F5F9]">
          {upcomingEntries.map((entry) => {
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
                  className="group flex items-center justify-between gap-3 rounded-md py-0.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="shrink-0 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569] tabular-nums-strict">
                      {formatRelativeDateLabel(entry.nextDateIso, todayIso, dateFormat)}
                      {timeText ? ` · ${timeText}` : ''}
                    </span>
                    <span className="truncate text-[13px] font-medium text-[#0F172A] transition-colors group-hover:text-[#2563EB]">
                      {entry.task.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-[#64748B] tabular-nums-strict">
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
      ) : (
        <p className="mt-2.5 text-[13px] text-[#64748B]">
          No upcoming commitments scheduled.
        </p>
      )}
    </section>
  );
}
