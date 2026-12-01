import type {
  DateFormatPreference,
  Project,
  Task,
  TaskPriority,
  TaskViewTab,
} from '../../types/models';
import { isTaskOverdue } from '../../lib/timeMath';
import { getDateISOInTimezone } from '../../services/reportService';
import {
  addDaysISO,
  type DailyPlanningSnapshot,
  type TodayTaskEntry,
  type UpcomingDayGroup,
} from '../../services/dailyPlanning';

export type TaskStatusFilter = 'all' | 'todo' | 'in_progress' | 'completed' | 'overdue';

export interface MyTasksFilterCriteria {
  searchQuery: string;
  projectFilter: string; // 'all' | 'unassigned' | projectId
  priorityFilter: 'all' | TaskPriority;
  statusFilter: TaskStatusFilter;
  todayIso: string;
}

export interface ProjectBreakdownItem {
  id: string; // projectId or 'unassigned'
  name: string;
  color: string;
  count: number;
}

export interface CompletedDateGroup {
  key: string; // YYYY-MM-DD or 'undated'
  label: string;
  tasks: Task[];
}

export interface OpenTasksGroupedResult {
  overdue: Task[];
  today: TodayTaskEntry[];
  upcoming: UpcomingDayGroup[];
  unscheduled: Task[];
}

export function filterTaskByToolbar(
  task: Task,
  criteria: MyTasksFilterCriteria,
  projectNameById?: ReadonlyMap<string, string>
): boolean {
  const { searchQuery, projectFilter, priorityFilter, statusFilter, todayIso } = criteria;

  if (projectFilter === 'unassigned') {
    if (task.projectId !== null) return false;
  } else if (projectFilter !== 'all') {
    if (task.projectId !== projectFilter) return false;
  }

  if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
    return false;
  }

  if (statusFilter === 'todo' && task.status !== 'todo') {
    return false;
  } else if (statusFilter === 'in_progress' && task.status !== 'in_progress') {
    return false;
  } else if (statusFilter === 'completed' && task.status !== 'completed') {
    return false;
  } else if (statusFilter === 'overdue') {
    const overdue =
      task.status !== 'completed' &&
      !task.isArchived &&
      isTaskOverdue(
        {
          ...task,
          scheduledDate: task.scheduledEndDate || task.scheduledDate,
        },
        todayIso
      );
    if (!overdue) return false;
  }

  const q = searchQuery.trim().toLowerCase();
  if (q) {
    const projName = task.projectId ? (projectNameById?.get(task.projectId) ?? '').toLowerCase() : '';
    const hit =
      task.title.toLowerCase().includes(q) ||
      (task.description?.toLowerCase().includes(q) ?? false) ||
      projName.includes(q);
    if (!hit) return false;
  }

  return true;
}

export function groupTodayEntries(entries: readonly TodayTaskEntry[]): {
  scheduledEntries: TodayTaskEntry[];
  untimedEntries: TodayTaskEntry[];
  completedEntries: TodayTaskEntry[];
} {
  const scheduledEntries: TodayTaskEntry[] = [];
  const untimedEntries: TodayTaskEntry[] = [];
  const completedEntries: TodayTaskEntry[] = [];

  for (const entry of entries) {
    if (entry.task.status === 'completed') {
      completedEntries.push(entry);
    } else if (!entry.hasNoTimeSet || entry.todayBlocks.length > 0) {
      scheduledEntries.push(entry);
    } else {
      untimedEntries.push(entry);
    }
  }

  return { scheduledEntries, untimedEntries, completedEntries };
}

export function groupOpenTasksFromSnapshot(
  snapshot: DailyPlanningSnapshot,
  criteria: MyTasksFilterCriteria,
  projectNameById?: ReadonlyMap<string, string>
): OpenTasksGroupedResult {
  const overdue = snapshot.overdueEntries.filter((t) =>
    filterTaskByToolbar(t, criteria, projectNameById)
  );

  // Open Tasks excludes already-completed items from the Today section
  const today = snapshot.todayEntries.filter(
    (e) =>
      e.task.status !== 'completed' &&
      filterTaskByToolbar(e.task, criteria, projectNameById)
  );

  const upcoming = snapshot.upcomingGroups
    .map((group) => ({
      ...group,
      entries: group.entries.filter((e) =>
        filterTaskByToolbar(e.task, criteria, projectNameById)
      ),
    }))
    .filter((group) => group.entries.length > 0)
    .map((group) => ({
      ...group,
      totalPlannedMinutes: group.entries.reduce(
        (sum, e) => sum + (e.nextDateDurationMinutes || 0),
        0
      ),
    }));

  const unscheduled = snapshot.unscheduledTasks.filter((t) =>
    filterTaskByToolbar(t, criteria, projectNameById)
  );

  return { overdue, today, upcoming, unscheduled };
}

function formatCompletedGroupLabel(
  dateIso: string,
  todayIso: string,
  dateFormat: DateFormatPreference
): string {
  if (dateIso === todayIso) return 'Completed today';
  if (dateIso === addDaysISO(todayIso, -1)) return 'Completed yesterday';
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  if (dateFormat === 'YYYY-MM-DD') return dateIso;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function groupCompletedTasksByDate(
  tasks: readonly Task[],
  timezone: string,
  todayIso: string,
  dateFormat: DateFormatPreference = 'DD/MM/YYYY'
): CompletedDateGroup[] {
  const sorted = [...tasks].sort((a, b) => {
    const aStamp = a.completedAt || a.updatedAt || '';
    const bStamp = b.completedAt || b.updatedAt || '';
    return bStamp.localeCompare(aStamp);
  });

  const groupsMap = new Map<string, Task[]>();
  for (const t of sorted) {
    let key = 'undated';
    if (t.completedAt) {
      key = getDateISOInTimezone(new Date(t.completedAt), timezone);
    } else if (t.scheduledDate) {
      key = t.scheduledDate;
    }
    const bucket = groupsMap.get(key) ?? [];
    bucket.push(t);
    groupsMap.set(key, bucket);
  }

  return Array.from(groupsMap.entries())
    .sort(([a], [b]) => {
      if (a === 'undated') return 1;
      if (b === 'undated') return -1;
      return b.localeCompare(a);
    })
    .map(([key, list]) => ({
      key,
      label:
        key === 'undated'
          ? 'Earlier completed'
          : formatCompletedGroupLabel(key, todayIso, dateFormat),
      tasks: list,
    }));
}

export function calculateProjectBreakdown(options: {
  tasks: readonly Task[];
  projects: readonly Project[];
  activeTab: TaskViewTab;
  snapshot: DailyPlanningSnapshot;
}): ProjectBreakdownItem[] {
  const { tasks, projects, activeTab, snapshot } = options;

  let scopedTasks: Task[];
  if (activeTab === 'today') {
    scopedTasks = snapshot.todayEntries.map((e) => e.task);
  } else if (activeTab === 'upcoming') {
    scopedTasks = snapshot.upcomingEntries.map((e) => e.task);
  } else if (activeTab === 'inbox') {
    scopedTasks = snapshot.unscheduledTasks;
  } else if (activeTab === 'completed') {
    scopedTasks = tasks.filter((t) => !t.isArchived && t.status === 'completed');
  } else if (activeTab === 'archived') {
    scopedTasks = tasks.filter((t) => t.isArchived);
  } else {
    scopedTasks = tasks.filter((t) => !t.isArchived && t.status !== 'completed');
  }

  const activeProjects = projects.filter((p) => !p.isArchived);
  const projectMap = new Map(activeProjects.map((p) => [p.id, p]));
  const counts = new Map<string, number>();

  for (const task of scopedTasks) {
    const key = task.projectId && projectMap.has(task.projectId) ? task.projectId : 'unassigned';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const items: ProjectBreakdownItem[] = [];
  for (const project of activeProjects) {
    const count = counts.get(project.id) ?? 0;
    if (count > 0) {
      items.push({
        id: project.id,
        name: project.name,
        color: project.color,
        count,
      });
    }
  }

  const unassignedCount = counts.get('unassigned') ?? 0;
  if (unassignedCount > 0) {
    items.push({
      id: 'unassigned',
      name: 'No project',
      color: '#94A3B8',
      count: unassignedCount,
    });
  }

  return items.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
