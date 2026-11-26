import type {
  Profile,
  Task,
  TaskCalendarBlock,
} from '../types/models';
import { getDateISOInTimezone } from './reportService';

export interface TodayTaskEntry {
  task: Task;
  /** Calendar blocks scheduled/completed for this task specifically on `todayIso`, sorted by startTime */
  todayBlocks: TaskCalendarBlock[];
  /** Planned minutes attributed specifically to Today (sum of todayBlocks if present, else task plannedDurationMinutes) */
  todayDurationMinutes: number | null;
  /** True when the task has no block start time and no scheduledStartTime for Today */
  hasNoTimeSet: boolean;
  /** True when this task also has uncompleted blocks on earlier dates */
  hasMissedEarlierBlock: boolean;
  isCompletedToday: boolean;
}

export interface UpcomingTaskEntry {
  task: Task;
  /** Earliest future date > todayIso where this task has scheduled work */
  nextDateIso: string;
  /** Blocks on `nextDateIso` sorted by startTime */
  nextDateBlocks: TaskCalendarBlock[];
  /** Planned duration in minutes for `nextDateIso` */
  nextDateDurationMinutes: number | null;
  hasNoTimeSet: boolean;
}

export interface UpcomingDayGroup {
  dateIso: string;
  entries: UpcomingTaskEntry[];
  totalPlannedMinutes: number;
}

export interface DailyPlanningCounts {
  todayTotal: number;
  todayCompleted: number;
  todayRemaining: number;
  todayTodo: number;
  todayInProgress: number;
  overdue: number;
  upcoming: number;
  unscheduled: number;
  open: number;
  completedAll: number;
  archived: number;
}

export interface DailyPlanningSnapshot {
  todayIso: string;
  tomorrowIso: string;
  todayEntries: TodayTaskEntry[];
  overdueEntries: Task[];
  upcomingEntries: UpcomingTaskEntry[];
  upcomingGroups: UpcomingDayGroup[];
  unscheduledTasks: Task[];
  counts: DailyPlanningCounts;
}

/**
 * Resolves YYYY-MM-DD for `now` using the configured workspace IANA timezone.
 */
export function getWorkspaceTodayISO(
  timezone: string = 'Asia/Kolkata',
  now: Date = new Date()
): string {
  return getDateISOInTimezone(now, timezone);
}

/**
 * Pure calendar date arithmetic on YYYY-MM-DD strings (immune to device timezone/DST drift).
 */
export function addDaysISO(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return utc.toISOString().slice(0, 10);
}

/**
 * Formats an HH:mm or HH:mm:ss string to minute precision according to user preference.
 */
export function formatTimeDisplay(
  rawTime: string | null | undefined,
  timeFormat: Profile['timeFormat'] = '12h'
): string {
  if (!rawTime) return '';
  const hhmm = rawTime.trim().slice(0, 5);
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;

  if (timeFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * Formats a YYYY-MM-DD date string cleanly without local-timezone off-by-one shifts.
 */
export function formatDateHeaderInTimezone(
  timezone: string = 'Asia/Kolkata',
  now: Date = new Date()
): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(now);
  }
}

/**
 * Formats a YYYY-MM-DD date relative to `todayIso` (e.g. Today, Tomorrow, or Fri, Nov 27).
 */
export function formatRelativeDateLabel(
  dateIso: string,
  todayIso: string,
  dateFormat: Profile['dateFormat'] = 'DD/MM/YYYY'
): string {
  if (!dateIso) return '';
  if (dateIso === todayIso) return 'Today';
  if (dateIso === addDaysISO(todayIso, 1)) return 'Tomorrow';

  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  if (dateFormat === 'YYYY-MM-DD') {
    return dateIso;
  }

  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(utcDate);
}

/**
 * Single source-of-truth domain selector used by Dashboard, My Tasks, and Calendar summaries.
 *
 * Rules:
 * - Resolves "today" in the configured workspace `timezone`.
 * - A task with one or more `calendarBlocks` on `todayIso` belongs in Today (even if `task.scheduledDate` is earlier).
 * - Multiple blocks for the same task on `todayIso` count the task ONCE and preserve all block timings.
 * - Single-day tasks with `scheduledDate === todayIso` appear in Today even with no start time (`hasNoTimeSet: true`).
 * - Overdue incomplete tasks without a valid block today are kept distinct in `overdueEntries`.
 * - Missed earlier blocks never hide or duplicate a valid block scheduled today.
 */
export function selectDailyPlanningSnapshot(options: {
  tasks: readonly Task[];
  calendarBlocks: readonly TaskCalendarBlock[];
  timezone?: string;
  now?: Date;
}): DailyPlanningSnapshot {
  const {
    tasks,
    calendarBlocks,
    timezone = 'Asia/Kolkata',
    now = new Date(),
  } = options;

  const todayIso = getWorkspaceTodayISO(timezone, now);
  const tomorrowIso = addDaysISO(todayIso, 1);

  const nonArchivedTasks = tasks.filter((t) => !t.isArchived);
  const archivedCount = tasks.length - nonArchivedTasks.length;

  // Group blocks by taskId, sorted chronologically by blockDate and startTime
  const blocksByTask = new Map<string, TaskCalendarBlock[]>();
  for (const block of calendarBlocks) {
    const existing = blocksByTask.get(block.taskId) ?? [];
    existing.push(block);
    blocksByTask.set(block.taskId, existing);
  }
  for (const list of blocksByTask.values()) {
    list.sort(
      (a, b) =>
        a.blockDate.localeCompare(b.blockDate) ||
        a.startTime.localeCompare(b.startTime)
    );
  }

  const todayEntries: TodayTaskEntry[] = [];
  const overdueEntries: Task[] = [];
  const upcomingEntries: UpcomingTaskEntry[] = [];
  const unscheduledTasks: Task[] = [];

  for (const task of nonArchivedTasks) {
    const taskBlocks = blocksByTask.get(task.id) ?? [];
    const todayBlocks = taskBlocks.filter((b) => b.blockDate === todayIso);
    const futureBlocks = taskBlocks.filter((b) => b.blockDate > todayIso);
    const pastScheduledBlocks = taskBlocks.filter(
      (b) => b.blockDate < todayIso && b.status === 'scheduled'
    );

    const hasTodayBlock = todayBlocks.length > 0;
    const isSingleDayToday = !task.scheduledEndDate && task.scheduledDate === todayIso;
    const isFallbackMultiDayStartToday =
      Boolean(task.scheduledEndDate) && taskBlocks.length === 0 && task.scheduledDate === todayIso;

    const isCompletedToday =
      task.status === 'completed' &&
      (task.completedAt
        ? getDateISOInTimezone(new Date(task.completedAt), timezone) === todayIso
        : task.scheduledDate === todayIso);

    const isPlannedToday = hasTodayBlock || isSingleDayToday || isFallbackMultiDayStartToday;

    if (isPlannedToday || isCompletedToday) {
      const todayDurationMinutes =
        todayBlocks.length > 0
          ? todayBlocks.reduce((sum, b) => sum + b.durationMinutes, 0)
          : task.plannedDurationMinutes ?? null;

      const hasNoTimeSet =
        todayBlocks.length === 0 &&
        !task.scheduledStartTime &&
        !isCompletedToday;

      todayEntries.push({
        task,
        todayBlocks,
        todayDurationMinutes,
        hasNoTimeSet,
        hasMissedEarlierBlock: task.status !== 'completed' && pastScheduledBlocks.length > 0,
        isCompletedToday,
      });
    } else if (task.status !== 'completed') {
      const endsBeforeToday = Boolean(
        task.scheduledEndDate
          ? task.scheduledEndDate < todayIso
          : task.scheduledDate !== null && task.scheduledDate < todayIso
      );
      if (pastScheduledBlocks.length > 0 || endsBeforeToday) {
        overdueEntries.push(task);
      }
    }

    // Upcoming work (only active incomplete tasks with valid future blocks or future single-day date)
    if (task.status !== 'completed') {
      let nextDateIso: string | null = null;
      let nextDateBlocks: TaskCalendarBlock[] = [];

      if (futureBlocks.length > 0) {
        nextDateIso = futureBlocks[0].blockDate;
        nextDateBlocks = futureBlocks.filter((b) => b.blockDate === nextDateIso);
      } else if (!task.scheduledEndDate && task.scheduledDate !== null && task.scheduledDate > todayIso) {
        nextDateIso = task.scheduledDate;
      }

      if (nextDateIso) {
        const nextDateDurationMinutes =
          nextDateBlocks.length > 0
            ? nextDateBlocks.reduce((sum, b) => sum + b.durationMinutes, 0)
            : task.plannedDurationMinutes ?? null;

        upcomingEntries.push({
          task,
          nextDateIso,
          nextDateBlocks,
          nextDateDurationMinutes,
          hasNoTimeSet: nextDateBlocks.length === 0 && !task.scheduledStartTime,
        });
      } else if (task.scheduledDate === null && taskBlocks.length === 0) {
        unscheduledTasks.push(task);
      }
    }
  }

  // Sort Upcoming chronologically by nextDateIso, then earliest block start time, then priority
  const priorityRank: Record<Task['priority'], number> = { high: 0, medium: 1, low: 2 };
  upcomingEntries.sort((a, b) => {
    const dCmp = a.nextDateIso.localeCompare(b.nextDateIso);
    if (dCmp !== 0) return dCmp;
    const tA = a.nextDateBlocks[0]?.startTime || a.task.scheduledStartTime || '99:99';
    const tB = b.nextDateBlocks[0]?.startTime || b.task.scheduledStartTime || '99:99';
    const tCmp = tA.localeCompare(tB);
    if (tCmp !== 0) return tCmp;
    return priorityRank[a.task.priority] - priorityRank[b.task.priority];
  });

  // Sort Today entries: active timed blocks chronologically first, untimed active next, completed last
  todayEntries.sort((a, b) => {
    const aDone = a.task.status === 'completed' ? 1 : 0;
    const bDone = b.task.status === 'completed' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aTime = a.todayBlocks[0]?.startTime || a.task.scheduledStartTime || '99:99';
    const bTime = b.todayBlocks[0]?.startTime || b.task.scheduledStartTime || '99:99';
    const tCmp = aTime.localeCompare(bTime);
    if (tCmp !== 0) return tCmp;
    return priorityRank[a.task.priority] - priorityRank[b.task.priority];
  });

  // Sort Overdue oldest-due first, then priority
  overdueEntries.sort((a, b) => {
    const dCmp = (a.scheduledDate || '').localeCompare(b.scheduledDate || '');
    if (dCmp !== 0) return dCmp;
    return priorityRank[a.priority] - priorityRank[b.priority];
  });

  // Build Upcoming grouped by date
  const groupMap = new Map<string, UpcomingTaskEntry[]>();
  for (const entry of upcomingEntries) {
    const list = groupMap.get(entry.nextDateIso) ?? [];
    list.push(entry);
    groupMap.set(entry.nextDateIso, list);
  }
  const upcomingGroups: UpcomingDayGroup[] = Array.from(groupMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateIso, entries]) => ({
      dateIso,
      entries,
      totalPlannedMinutes: entries.reduce(
        (sum, e) => sum + (e.nextDateDurationMinutes || 0),
        0
      ),
    }));

  const todayCompleted = todayEntries.filter((e) => e.task.status === 'completed').length;
  const todayTodo = todayEntries.filter((e) => e.task.status === 'todo').length;
  const todayInProgress = todayEntries.filter((e) => e.task.status === 'in_progress').length;
  const todayRemaining = todayEntries.length - todayCompleted;

  return {
    todayIso,
    tomorrowIso,
    todayEntries,
    overdueEntries,
    upcomingEntries,
    upcomingGroups,
    unscheduledTasks,
    counts: {
      todayTotal: todayEntries.length,
      todayCompleted,
      todayRemaining,
      todayTodo,
      todayInProgress,
      overdue: overdueEntries.length,
      upcoming: upcomingEntries.length,
      unscheduled: unscheduledTasks.length,
      open: nonArchivedTasks.filter((t) => t.status !== 'completed').length,
      completedAll: nonArchivedTasks.filter((t) => t.status === 'completed').length,
      archived: archivedCount,
    },
  };
}
