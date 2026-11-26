import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  selectDailyPlanningSnapshot,
  formatTimeDisplay,
  getWorkspaceTodayISO,
} from './dailyPlanning';
import {
  calculateDailyTrackedSummary,
  calculateWorkOverviewMetrics,
  calculateDailyAggregations,
  splitSessionByDay,
} from './reportService';
import type { ActiveTimerState, Task, TaskCalendarBlock, TimeEntry } from '../types/models';

const baseTask = (overrides: Partial<Task>): Task => ({
  id: 'task-1',
  userId: 'user-1',
  projectId: null,
  title: 'Sample Task',
  priority: 'medium',
  status: 'todo',
  scheduledDate: null,
  scheduledEndDate: null,
  dailyPlannedMinutes: null,
  includeWeekends: false,
  scheduledStartTime: null,
  plannedDurationMinutes: null,
  reminderOffsetMinutes: null,
  syncToGoogleCalendar: false,
  calendarSyncStatus: 'not_synced',
  completedAt: null,
  isArchived: false,
  createdAt: '2026-11-24T00:00:00.000Z',
  updatedAt: '2026-11-24T00:00:00.000Z',
  ...overrides,
});

const baseBlock = (overrides: Partial<TaskCalendarBlock>): TaskCalendarBlock => ({
  id: 'blk-1',
  userId: 'user-1',
  taskId: 'task-1',
  blockDate: '2026-11-26',
  startTime: '09:00:00',
  endTime: '11:00:00',
  durationMinutes: 120,
  status: 'scheduled',
  createdAt: '2026-11-24T00:00:00.000Z',
  updatedAt: '2026-11-24T00:00:00.000Z',
  ...overrides,
});

describe('PR 1 — Daily Planning Single Selector & Scope Parity', () => {
  const timezone = 'Asia/Kolkata'; // UTC+05:30
  const now = new Date('2026-11-26T10:00:00.000Z'); // 2026-11-26 15:30 IST

  it('1. Multi-day task on day 2+ appears in Today with today block timing and stays visible even if earlier block was missed', () => {
    const multiDayTask = baseTask({
      id: 'multi-1',
      title: 'Work on User Flow',
      scheduledDate: '2026-11-25',
      scheduledEndDate: '2026-11-27',
      dailyPlannedMinutes: 240,
      plannedDurationMinutes: 720,
    });

    const blocks: TaskCalendarBlock[] = [
      baseBlock({ id: 'b1', taskId: 'multi-1', blockDate: '2026-11-25', startTime: '09:00', endTime: '13:00', durationMinutes: 240, status: 'scheduled' }),
      baseBlock({ id: 'b2', taskId: 'multi-1', blockDate: '2026-11-26', startTime: '10:00', endTime: '14:00', durationMinutes: 240, status: 'scheduled' }),
      baseBlock({ id: 'b3', taskId: 'multi-1', blockDate: '2026-11-27', startTime: '09:00', endTime: '13:00', durationMinutes: 240, status: 'scheduled' }),
    ];

    const snapshot = selectDailyPlanningSnapshot({ tasks: [multiDayTask], calendarBlocks: blocks, timezone, now });

    assert.strictEqual(snapshot.todayIso, '2026-11-26');
    assert.strictEqual(snapshot.todayEntries.length, 1);
    assert.strictEqual(snapshot.overdueEntries.length, 0, 'Valid block today must not move task out to overdue');
    assert.strictEqual(snapshot.todayEntries[0].todayDurationMinutes, 240);
    assert.strictEqual(snapshot.todayEntries[0].hasMissedEarlierBlock, true);
    assert.strictEqual(snapshot.todayEntries[0].todayBlocks[0].startTime, '10:00');

    // Also appears once in Upcoming under tomorrow (2026-11-27)
    assert.strictEqual(snapshot.upcomingEntries.length, 1);
    assert.strictEqual(snapshot.upcomingEntries[0].nextDateIso, '2026-11-27');

    // Parity with WorkOverview(today)
    const overview = calculateWorkOverviewMetrics({
      period: 'today',
      tasks: [multiDayTask],
      calendarBlocks: blocks,
      timeEntries: [],
      timezone,
      now,
    });
    assert.strictEqual(overview.remainingTasksCount, snapshot.counts.todayRemaining);
    assert.strictEqual(overview.totalTasksCount, snapshot.counts.todayTotal);
  });

  it('2. Task with two blocks on the same day counts ONCE in Today and preserves both block timings and summed duration', () => {
    const task = baseTask({
      id: 'split-day',
      title: 'Split Architecture Session',
      scheduledDate: '2026-11-26',
    });
    const blocks: TaskCalendarBlock[] = [
      baseBlock({ id: 'b-am', taskId: 'split-day', blockDate: '2026-11-26', startTime: '09:00', endTime: '10:30', durationMinutes: 90 }),
      baseBlock({ id: 'b-pm', taskId: 'split-day', blockDate: '2026-11-26', startTime: '15:00', endTime: '16:30', durationMinutes: 90 }),
    ];

    const snapshot = selectDailyPlanningSnapshot({ tasks: [task], calendarBlocks: blocks, timezone, now });
    assert.strictEqual(snapshot.todayEntries.length, 1);
    assert.strictEqual(snapshot.counts.todayTotal, 1);
    assert.strictEqual(snapshot.todayEntries[0].todayBlocks.length, 2);
    assert.strictEqual(snapshot.todayEntries[0].todayDurationMinutes, 180);
  });

  it('3. Distinguishes dated task with No time set, Overdue task, Unscheduled task, and Completed today', () => {
    const datedNoTime = baseTask({ id: 'no-time', title: 'Review specs', scheduledDate: '2026-11-26', scheduledStartTime: null });
    const overdue = baseTask({ id: 'overdue-1', title: 'Past due audit', scheduledDate: '2026-11-24' });
    const unscheduled = baseTask({ id: 'inbox-1', title: 'Title-only quick capture', scheduledDate: null });
    const doneToday = baseTask({
      id: 'done-1',
      title: 'Morning standup',
      status: 'completed',
      scheduledDate: '2026-11-26',
      completedAt: '2026-11-26T04:00:00.000Z', // 09:30 IST on 2026-11-26
    });
    const archived = baseTask({ id: 'arch-1', title: 'Old archived', scheduledDate: '2026-11-26', isArchived: true });

    const snapshot = selectDailyPlanningSnapshot({
      tasks: [datedNoTime, overdue, unscheduled, doneToday, archived],
      calendarBlocks: [],
      timezone,
      now,
    });

    assert.strictEqual(snapshot.counts.todayTotal, 2); // datedNoTime + doneToday
    assert.strictEqual(snapshot.counts.todayCompleted, 1);
    assert.strictEqual(snapshot.counts.todayRemaining, 1);
    assert.strictEqual(snapshot.counts.overdue, 1);
    assert.strictEqual(snapshot.counts.unscheduled, 1);
    assert.strictEqual(snapshot.counts.open, 3); // datedNoTime + overdue + unscheduled
    assert.strictEqual(snapshot.counts.archived, 1);

    const noTimeEntry = snapshot.todayEntries.find((e) => e.task.id === 'no-time')!;
    assert.strictEqual(noTimeEntry.hasNoTimeSet, true);

    const overview = calculateWorkOverviewMetrics({
      period: 'today',
      tasks: [datedNoTime, overdue, unscheduled, doneToday, archived],
      calendarBlocks: [],
      timeEntries: [],
      timezone,
      now,
    });
    assert.strictEqual(overview.completedTasksCount, snapshot.counts.todayCompleted);
    assert.strictEqual(overview.remainingTasksCount, snapshot.counts.todayRemaining);
    assert.strictEqual(overview.totalTasksCount, snapshot.counts.todayTotal);
  });

  it('4. Formats minute-precision display times without seconds', () => {
    assert.strictEqual(formatTimeDisplay('09:00:00', '12h'), '9:00 AM');
    assert.strictEqual(formatTimeDisplay('14:35:00', '24h'), '14:35');
  });
});

describe('PR 1 — Tracked Time Midnight Split & Workspace Timezone Consistency', () => {
  it('1. Splits a 23:50 to 00:20 session in workspace timezone into 10m and 20m even when UTC/device differs', () => {
    // Workspace timezone: Asia/Kolkata (UTC+05:30).
    // Nov 26 23:50 IST = 2026-11-26T18:20:00.000Z
    // Nov 27 00:20 IST = 2026-11-26T18:50:00.000Z (Notice BOTH UTC timestamps are on Nov 26 UTC!)
    const timezone = 'Asia/Kolkata';
    const session: TimeEntry = {
      id: 'te-midnight',
      userId: 'user-1',
      taskId: 't1',
      projectId: null,
      entryType: 'timer',
      status: 'completed',
      startedAt: '2026-11-26T18:20:00.000Z',
      endedAt: '2026-11-26T18:50:00.000Z',
      durationSeconds: 1800,
      createdAt: '2026-11-26T18:20:00.000Z',
      updatedAt: '2026-11-26T18:50:00.000Z',
    };

    const slices = splitSessionByDay(session, { start: '2026-11-26', end: '2026-11-27' }, timezone);
    assert.deepStrictEqual(slices, [
      { date: '2026-11-26', seconds: 600 },
      { date: '2026-11-27', seconds: 1200 },
    ]);

    const day1 = calculateDailyTrackedSummary({
      timeEntries: [session],
      dateIso: '2026-11-26',
      timezone,
      now: new Date('2026-11-27T04:00:00.000Z'),
    });
    const day2 = calculateDailyTrackedSummary({
      timeEntries: [session],
      dateIso: '2026-11-27',
      timezone,
      now: new Date('2026-11-27T04:00:00.000Z'),
    });
    const reportAgg = calculateDailyAggregations(
      [session],
      { start: '2026-11-26', end: '2026-11-27' },
      timezone
    );

    assert.strictEqual(day1.savedSeconds, 600);
    assert.strictEqual(day2.savedSeconds, 1200);
    assert.strictEqual(reportAgg[0].seconds, 600);
    assert.strictEqual(reportAgg[1].seconds, 1200);
  });

  it('2. Resolves workspace Today date in America/New_York independently of UTC/host timezone', () => {
    // 2026-11-27T03:00:00Z is Nov 26 22:00 EST in America/New_York and Nov 27 08:30 IST in Asia/Kolkata
    const instant = new Date('2026-11-27T03:00:00.000Z');
    assert.strictEqual(getWorkspaceTodayISO('America/New_York', instant), '2026-11-26');
    assert.strictEqual(getWorkspaceTodayISO('Asia/Kolkata', instant), '2026-11-27');
  });

  it('3. Live timer total avoids double counting after Stop & Save transitions active timer into completed entry', () => {
    const timezone = 'Asia/Kolkata';
    const now = new Date('2026-11-26T10:00:00.000Z');
    const runningTimer: ActiveTimerState = {
      taskId: 't1',
      status: 'running',
      startedAtMs: now.getTime() - 900 * 1000,
      accumulatedBeforeSegmentSeconds: 0,
      sessionStartedAtIso: '2026-11-26T09:45:00.000Z',
    };

    const whileRunning = calculateDailyTrackedSummary({
      timeEntries: [],
      activeTimer: runningTimer,
      activeElapsedSeconds: 900,
      dateIso: '2026-11-26',
      timezone,
      now,
    });
    assert.strictEqual(whileRunning.isLiveActive, true);
    assert.strictEqual(whileRunning.savedSeconds, 0);
    assert.strictEqual(whileRunning.liveSeconds, 900);
    assert.strictEqual(whileRunning.totalSeconds, 900);

    // Stop & Save clears activeTimer and records completed 900s TimeEntry
    const completedEntry: TimeEntry = {
      id: 'te-saved',
      userId: 'user-1',
      taskId: 't1',
      projectId: null,
      entryType: 'timer',
      status: 'completed',
      startedAt: '2026-11-26T09:45:00.000Z',
      endedAt: '2026-11-26T10:00:00.000Z',
      durationSeconds: 900,
      createdAt: '2026-11-26T10:00:00.000Z',
      updatedAt: '2026-11-26T10:00:00.000Z',
    };

    const afterStop = calculateDailyTrackedSummary({
      timeEntries: [completedEntry],
      activeTimer: null,
      activeElapsedSeconds: 0,
      dateIso: '2026-11-26',
      timezone,
      now,
    });
    assert.strictEqual(afterStop.isLiveActive, false);
    assert.strictEqual(afterStop.savedSeconds, 900);
    assert.strictEqual(afterStop.liveSeconds, 0);
    assert.strictEqual(afterStop.totalSeconds, 900);
  });
});
