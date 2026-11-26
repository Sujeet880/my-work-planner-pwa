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
      className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-[#1A1F2C]">Upcoming</h2>
        <Link
          to="/tasks?tab=upcoming"
          className="text-xs font-semibold text-[#2F65F6] hover:underline cursor-pointer"
        >
          View all
        </Link>
      </div>

      {upcomingEntries.length > 0 ? (
        <ul className="mt-3.5 divide-y divide-[#F0F3F9]">
          {upcomingEntries.map((entry) => {
            const firstBlock = entry.nextDateBlocks[0];
            const timeText = firstBlock
              ? formatTimeDisplay(firstBlock.startTime, timeFormat)
              : entry.task.scheduledStartTime
                ? formatTimeDisplay(entry.task.scheduledStartTime, timeFormat)
                : '';

            return (
              <li key={entry.task.id} className="py-3 first:pt-1 last:pb-0">
                <Link
                  to={`/tasks/${entry.task.id}`}
                  className="group flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="shrink-0 rounded-lg bg-[#EDF2FE] px-2.5 py-1 text-[11px] font-semibold text-[#2F65F6] tabular-nums-strict">
                      {formatRelativeDateLabel(entry.nextDateIso, todayIso, dateFormat)}
                      {timeText ? ` · ${timeText}` : ''}
                    </span>
                    <span className="truncate text-xs font-semibold text-[#1A1F2C] transition-colors group-hover:text-[#2F65F6]">
                      {entry.task.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-[#667085] tabular-nums-strict">
                      {entry.nextDateDurationMinutes
                        ? formatDuration(entry.nextDateDurationMinutes * 60)
                        : '—'}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-[#98A2B3] transition-all group-hover:translate-x-0.5 group-hover:text-[#2F65F6]" aria-hidden="true" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-[#667085]">No upcoming tasks scheduled.</p>
      )}
    </section>
  );
}
