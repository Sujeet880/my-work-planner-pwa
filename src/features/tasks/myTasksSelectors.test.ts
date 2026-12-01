import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Project, Task, TaskCalendarBlock } from '../../types/models';
import { selectDailyPlanningSnapshot } from '../../services/dailyPlanning';
import {
  calculateProjectBreakdown,
  filterTaskByToolbar,
  groupCompletedTasksByDate,
  groupOpenTasksFromSnapshot,
  groupTodayEntries,
} from './myTasksSelectors';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: overrides.id ?? 't-1',
    userId: overrides.userId ?? 'u-1',
    projectId: overrides.projectId !== undefined ? overrides.projectId : null,
    title: overrides.title ?? 'Sample Task',
    description: overrides.description,
    priority: overrides.priority ?? 'medium',
    status: overrides.status ?? 'todo',
    scheduledDate: overrides.scheduledDate !== undefined ? overrides.scheduledDate : null,
    scheduledEndDate: overrides.scheduledEndDate ?? null,
    dailyPlannedMinutes: overrides.dailyPlannedMinutes ?? null,
    includeWeekends: overrides.includeWeekends ?? false,
    scheduledStartTime: overrides.scheduledStartTime ?? null,
    plannedDurationMinutes: overrides.plannedDurationMinutes ?? null,
    remainingEstimateMinutes: overrides.remainingEstimateMinutes ?? null,
    reminderOffsetMinutes: overrides.reminderOffsetMinutes ?? null,
    syncToGoogleCalendar: overrides.syncToGoogleCalendar ?? false,
    calendarSyncStatus: overrides.calendarSyncStatus ?? 'not_synced',
    completedAt: overrides.completedAt ?? null,
    isArchived: overrides.isArchived ?? false,
    createdAt: overrides.createdAt ?? '2026-11-27T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-11-27T00:00:00.000Z',
  };
}

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: overrides.id ?? 'p-1',
    userId: overrides.userId ?? 'u-1',
    name: overrides.name ?? 'Website Redesign',
    color: overrides.color ?? '#2563EB',
    isArchived: overrides.isArchived ?? false,
    createdAt: overrides.createdAt ?? '2026-11-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-11-01T00:00:00.000Z',
  };
}

function makeBlock(overrides: Partial<TaskCalendarBlock> = {}): TaskCalendarBlock {
  return {
    id: overrides.id ?? 'b-1',
    userId: overrides.userId ?? 'u-1',
    taskId: overrides.taskId ?? 't-1',
    blockDate: overrides.blockDate ?? '2026-11-27',
    startTime: overrides.startTime ?? '10:00',
    endTime: overrides.endTime ?? '11:00',
    durationMinutes: overrides.durationMinutes ?? 60,
    status: overrides.status ?? 'scheduled',
    createdAt: overrides.createdAt ?? '2026-11-27T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-11-27T00:00:00.000Z',
  };
}

describe('My Tasks Selectors & Grouping Suite', () => {
  const fixedNow = new Date('2026-11-27T08:00:00.000Z'); // 13:30 IST on 2026-11-27
  const timezone = 'Asia/Kolkata';
  const todayIso = '2026-11-27';

  const projects: Project[] = [
    makeProject({ id: 'p-1', name: 'Website Redesign', color: '#2563EB' }),
    makeProject({ id: 'p-2', name: 'Mobile QA', color: '#16A879' }),
    makeProject({ id: 'p-arch', name: 'Old Archived Project', isArchived: true }),
  ];
  const projectNameById = new Map(projects.map((p) => [p.id, p.name]));

  const tasks: Task[] = [
    makeTask({
      id: 't-timed',
      title: 'Architecture Review',
      projectId: 'p-1',
      priority: 'high',
      status: 'in_progress',
      scheduledDate: todayIso,
      scheduledStartTime: '08:30',
      plannedDurationMinutes: 120,
    }),
    makeTask({
      id: 't-untimed',
      title: 'Prepare Weekly Notes',
      projectId: null,
      priority: 'medium',
      status: 'todo',
      scheduledDate: todayIso,
      scheduledStartTime: null,
    }),
    makeTask({
      id: 't-done-today',
      title: 'Morning QA Signoff',
      projectId: 'p-2',
      priority: 'low',
      status: 'completed',
      scheduledDate: todayIso,
      completedAt: '2026-11-27T04:00:00.000Z',
    }),
    makeTask({
      id: 't-overdue',
      title: 'Submit Staging Checklist',
      projectId: 'p-2',
      priority: 'high',
      status: 'todo',
      scheduledDate: '2026-11-25',
    }),
    makeTask({
      id: 't-upcoming',
      title: 'Client Handoff Prep',
      projectId: 'p-1',
      priority: 'medium',
      status: 'todo',
      scheduledDate: '2026-11-29',
      scheduledStartTime: '11:00',
    }),
    makeTask({
      id: 't-unscheduled',
      title: 'Explore Accessibility Checklist',
      projectId: null,
      priority: 'low',
      status: 'todo',
      scheduledDate: null,
    }),
  ];

  const blocks: TaskCalendarBlock[] = [
    makeBlock({ id: 'b-1', taskId: 't-timed', blockDate: todayIso, startTime: '08:30', endTime: '09:30', durationMinutes: 60 }),
    makeBlock({ id: 'b-2', taskId: 't-timed', blockDate: todayIso, startTime: '15:30', endTime: '16:30', durationMinutes: 60 }),
  ];

  const snapshot = selectDailyPlanningSnapshot({
    tasks,
    calendarBlocks: blocks,
    timezone,
    now: fixedNow,
  });

  it('separates Today entries into scheduled, untimed, and completed groups without double counting multi-block tasks', () => {
    const grouped = groupTodayEntries(snapshot.todayEntries);
    assert.equal(grouped.scheduledEntries.length, 1);
    assert.equal(grouped.scheduledEntries[0].task.id, 't-timed');
    assert.equal(grouped.untimedEntries.length, 1);
    assert.equal(grouped.untimedEntries[0].task.id, 't-untimed');
    assert.equal(grouped.completedEntries.length, 1);
    assert.equal(grouped.completedEntries[0].task.id, 't-done-today');
  });

  it('filters tasks accurately across project, unassigned, priority, status, overdue, and search query', () => {
    const unassignedMatch = tasks.filter((t) =>
      filterTaskByToolbar(
        t,
        {
          searchQuery: '',
          projectFilter: 'unassigned',
          priorityFilter: 'all',
          statusFilter: 'all',
          todayIso,
        },
        projectNameById
      )
    );
    assert.deepEqual(
      unassignedMatch.map((t) => t.id),
      ['t-untimed', 't-unscheduled']
    );

    const overdueHighMatch = tasks.filter((t) =>
      filterTaskByToolbar(
        t,
        {
          searchQuery: 'staging',
          projectFilter: 'p-2',
          priorityFilter: 'high',
          statusFilter: 'overdue',
          todayIso,
        },
        projectNameById
      )
    );
    assert.deepEqual(
      overdueHighMatch.map((t) => t.id),
      ['t-overdue']
    );

    // Project name search match
    const projSearch = tasks.filter((t) =>
      filterTaskByToolbar(
        t,
        {
          searchQuery: 'redesign',
          projectFilter: 'all',
          priorityFilter: 'all',
          statusFilter: 'all',
          todayIso,
        },
        projectNameById
      )
    );
    assert.deepEqual(
      projSearch.map((t) => t.id),
      ['t-timed', 't-upcoming']
    );
  });

  it('groups Open Tasks cleanly into Overdue, Today, Upcoming, and Unscheduled excluding completed tasks', () => {
    const open = groupOpenTasksFromSnapshot(
      snapshot,
      {
        searchQuery: '',
        projectFilter: 'all',
        priorityFilter: 'all',
        statusFilter: 'all',
        todayIso,
      },
      projectNameById
    );

    assert.deepEqual(open.overdue.map((t) => t.id), ['t-overdue']);
    assert.deepEqual(open.today.map((e) => e.task.id), ['t-timed', 't-untimed']);
    assert.equal(open.upcoming.length, 1);
    assert.deepEqual(open.upcoming[0].entries.map((e) => e.task.id), ['t-upcoming']);
    assert.deepEqual(open.unscheduled.map((t) => t.id), ['t-unscheduled']);
  });

  it('groups Completed tasks newest-first by completion date in configured timezone', () => {
    const completed = [
      makeTask({
        id: 'c-yesterday',
        title: 'Yesterday Done',
        status: 'completed',
        completedAt: '2026-11-26T18:00:00.000Z', // 23:30 IST Nov 26
      }),
      makeTask({
        id: 'c-today',
        title: 'Today Done',
        status: 'completed',
        completedAt: '2026-11-27T06:00:00.000Z', // 11:30 IST Nov 27
      }),
    ];

    const groups = groupCompletedTasksByDate(completed, timezone, todayIso, 'DD/MM/YYYY');
    assert.equal(groups.length, 2);
    assert.equal(groups[0].label, 'Completed today');
    assert.equal(groups[0].tasks[0].id, 'c-today');
    assert.equal(groups[1].label, 'Completed yesterday');
    assert.equal(groups[1].tasks[0].id, 'c-yesterday');
  });

  it('calculates real project breakdown counts per tab scope without archived or zero-count projects', () => {
    const allOpenBreakdown = calculateProjectBreakdown({
      tasks,
      projects,
      activeTab: 'all',
      snapshot,
    });

    assert.deepEqual(
      allOpenBreakdown.map((b) => ({ id: b.id, count: b.count })),
      [
        { id: 'unassigned', count: 2 },
        { id: 'p-1', count: 2 },
        { id: 'p-2', count: 1 },
      ]
    );
    assert.equal(allOpenBreakdown.some((b) => b.id === 'p-arch'), false);
  });
});
