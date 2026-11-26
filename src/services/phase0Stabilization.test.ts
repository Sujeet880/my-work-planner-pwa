import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTaskCalendarBlockPlan,
  shouldAllocateCalendarBlocks,
} from './schedulingEngine';
import { formatCalendarEvent } from './calendarService';
import { selectDailyPlanningSnapshot } from './dailyPlanning';
import type { Task } from '../types/models';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: overrides.id ?? 't-1',
    userId: overrides.userId ?? 'u-1',
    projectId: overrides.projectId ?? null,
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

describe('Phase 0 Stabilization — C01 Scheduling & C02 Calendar Sync Invariants', () => {
  it('never allocates a synthetic 09:00–10:00 block for unscheduled or date-only tasks', () => {
    assert.equal(shouldAllocateCalendarBlocks({ scheduledDate: null, scheduledStartTime: null }), false);
    assert.equal(shouldAllocateCalendarBlocks({ scheduledDate: '2026-11-27', scheduledStartTime: '' }), false);

    const quickAddPlan = buildTaskCalendarBlockPlan({
      startDate: '2026-11-27',
      endDate: null,
      scheduledStartTime: null,
      plannedDurationMinutes: null,
    });
    assert.equal(quickAddPlan.blocks.length, 0);

    const estimatedDateOnlyPlan = buildTaskCalendarBlockPlan({
      startDate: '2026-11-27',
      endDate: null,
      scheduledStartTime: null,
      plannedDurationMinutes: 45,
    });
    assert.equal(estimatedDateOnlyPlan.blocks.length, 0);
  });

  it('allocates exact calendar block for explicitly timed single-day task', () => {
    assert.equal(
      shouldAllocateCalendarBlocks({ scheduledDate: '2026-11-27', scheduledStartTime: '14:30' }),
      true
    );

    const timedPlan = buildTaskCalendarBlockPlan({
      startDate: '2026-11-27',
      endDate: null,
      scheduledStartTime: '14:30',
      plannedDurationMinutes: 45,
    });
    assert.equal(timedPlan.blocks.length, 1);
    assert.deepEqual(timedPlan.blocks[0], {
      date: '2026-11-27',
      startTime: '14:30',
      endTime: '15:15',
      durationMinutes: 45,
    });
  });

  it('allocates working-day blocks for multi-day tasks cleanly', () => {
    const multiPlan = buildTaskCalendarBlockPlan({
      startDate: '2026-11-25',
      endDate: '2026-11-27',
      scheduledStartTime: null,
      dailyPlannedMinutes: 180,
      includeWeekends: false,
    });
    assert.equal(multiPlan.blocks.length, 3);
    assert.equal(multiPlan.blocks[0].durationMinutes, 180);
  });

  it('distinguishes date-only All-day vs timed Google Calendar event payloads cleanly', () => {
    const dateOnlyEvent = formatCalendarEvent(
      {
        title: 'Date-only Today Task',
        scheduledDate: '2026-11-27',
        scheduledStartTime: null,
        plannedDurationMinutes: null,
      },
      'Asia/Kolkata'
    );
    assert.ok(dateOnlyEvent);
    assert.equal(dateOnlyEvent.start.date, '2026-11-27');
    assert.equal(dateOnlyEvent.end.date, '2026-11-28');
    assert.equal(dateOnlyEvent.start.dateTime, undefined);

    const timedEvent = formatCalendarEvent(
      {
        title: 'Timed Review',
        scheduledDate: '2026-11-27',
        scheduledStartTime: '10:30',
        plannedDurationMinutes: 45,
      },
      'Asia/Kolkata'
    );
    assert.ok(timedEvent);
    assert.equal(timedEvent.start.dateTime, '2026-11-27T10:30:00');
    assert.equal(timedEvent.end.dateTime, '2026-11-27T11:15:00');
  });

  it('keeps date-only Today quick-add untimed in daily snapshot while preserving Start Focus discoverability', () => {
    const now = new Date('2026-11-27T08:00:00.000Z'); // 13:30 IST
    const quickTask = makeTask({
      id: 'quick-1',
      title: 'Quick captured item',
      scheduledDate: '2026-11-27',
      scheduledStartTime: null,
      plannedDurationMinutes: null,
      syncToGoogleCalendar: false,
    });

    const snapshot = selectDailyPlanningSnapshot({
      tasks: [quickTask],
      calendarBlocks: [],
      timezone: 'Asia/Kolkata',
      now,
    });

    assert.equal(snapshot.todayEntries.length, 1);
    assert.equal(snapshot.todayEntries[0].hasNoTimeSet, true);
    assert.equal(snapshot.todayEntries[0].todayBlocks.length, 0);
    assert.equal(snapshot.todayEntries[0].todayDurationMinutes, null);
    const quickStartCandidate =
      snapshot.todayEntries.find((e) => e.task.status !== 'completed')?.task ?? null;
    assert.equal(quickStartCandidate?.id, 'quick-1');
  });
});
