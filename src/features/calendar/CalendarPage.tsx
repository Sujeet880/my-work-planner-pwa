import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Folder,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  formatDuration,
  isFutureCalendarBlock,
} from '../../lib/timeMath';
import {
  addDaysISO,
  formatTimeDisplay,
  getWorkspaceTodayISO,
} from '../../services/dailyPlanning';
import {
  timeStringToMinutes,
  minutesToTimeString,
} from '../../services/schedulingEngine';
import type { Task, TaskCalendarBlock } from '../../types/models';
import { Button } from '../../components/ui/Button';

export type CalendarViewMode = 'week' | 'day' | 'month';

function isNarrowViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function CalendarPage() {
  const {
    profile,
    tasks,
    projects,
    calendarBlocks,
    isLoadingData,
    dataError,
    refreshData,
    openCreateTaskDrawer,
    openEditTaskDrawer,
  } = useWorkspace();

  const timezone = profile.timezone || 'Asia/Kolkata';
  const todayIso = getWorkspaceTodayISO(timezone);

  // Selected date stored cleanly as workspace YYYY-MM-DD
  const [selectedDateIso, setSelectedDateIso] = useState<string>(() => todayIso);
  // Default to Day view on narrow mobile screens (<768px), Week on desktop; preserve explicit choice
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() =>
    isNarrowViewport() ? 'day' : 'week'
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');

  const dayColumnRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Compute Monday-Sunday dates for the week containing selectedDateIso
  const weekDates = useMemo(() => {
    const [y, m, d] = selectedDateIso.split('-').map(Number);
    const utcAnchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const day = utcAnchor.getUTCDay();
    const diffToMon = (day + 6) % 7;
    const mondayIso = addDaysISO(selectedDateIso, -diffToMon);
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return dayNames.map((dayName, i) => {
      const iso = addDaysISO(mondayIso, i);
      const dayNum = Number(iso.slice(8, 10));
      return {
        dateIso: iso,
        isToday: iso === todayIso,
        isSelected: iso === selectedDateIso,
        dayName,
        dayNum,
      };
    });
  }, [selectedDateIso, todayIso]);

  // Keep active day column visible inside horizontally scrollable mobile Week grid
  useEffect(() => {
    if (viewMode !== 'week') return;
    const el = dayColumnRefs.current.get(selectedDateIso);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [selectedDateIso, viewMode]);

  const handlePrev = () => {
    setSelectedDateIso((prev) =>
      viewMode === 'day'
        ? addDaysISO(prev, -1)
        : viewMode === 'week'
          ? addDaysISO(prev, -7)
          : addDaysISO(prev, -30)
    );
  };

  const handleNext = () => {
    setSelectedDateIso((prev) =>
      viewMode === 'day'
        ? addDaysISO(prev, 1)
        : viewMode === 'week'
          ? addDaysISO(prev, 7)
          : addDaysISO(prev, 30)
    );
  };

  const handleToday = () => {
    setSelectedDateIso(todayIso);
  };

  const dateHeaderLabel = useMemo(() => {
    if (viewMode === 'day') {
      const [y, m, d] = selectedDateIso.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    const first = new Date(`${weekDates[0].dateIso}T12:00:00Z`);
    const last = new Date(`${weekDates[6].dateIso}T12:00:00Z`);
    const m1 = first.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' });
    const m2 = last.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' });
    const y1 = first.getUTCFullYear();
    const y2 = last.getUTCFullYear();
    if (m1 === m2) {
      return `${m1} ${first.getUTCDate()} – ${last.getUTCDate()}, ${y1}`;
    }
    return `${m1} ${first.getUTCDate()} – ${m2} ${last.getUTCDate()}, ${y1 === y2 ? y1 : `${y1}/${y2}`}`;
  }, [selectedDateIso, viewMode, weekDates]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.isArchived) return false;
      if (selectedProjectId !== 'all' && t.projectId !== selectedProjectId) return false;
      return true;
    });
  }, [tasks, selectedProjectId]);

  const taskMap = useMemo(() => {
    const map = new Map<string, Task>();
    for (const t of tasks) {
      map.set(t.id, t);
    }
    return map;
  }, [tasks]);

  const projectMap = useMemo(() => {
    const map = new Map<string, (typeof projects)[0]>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  // Timed calendar blocks grouped by date
  const blocksByDate = useMemo(() => {
    const map = new Map<string, TaskCalendarBlock[]>();
    for (const b of calendarBlocks) {
      const task = taskMap.get(b.taskId);
      if (!task) continue;
      if (task.isArchived && isFutureCalendarBlock(b, new Date(), timezone)) continue;
      if (selectedProjectId !== 'all' && task.projectId !== selectedProjectId) continue;

      const list = map.get(b.blockDate) || [];
      list.push(b);
      map.set(b.blockDate, list);
    }

    // Virtual timed blocks for single-day tasks with explicit startTime but no DB block row
    for (const t of filteredTasks) {
      if (t.scheduledDate && t.scheduledStartTime && !t.scheduledEndDate) {
        const existingForTask = (map.get(t.scheduledDate) || []).some((b) => b.taskId === t.id);
        if (!existingForTask) {
          const sm = t.scheduledStartTime;
          const duration = t.plannedDurationMinutes || 60;
          const em = minutesToTimeString(timeStringToMinutes(sm) + duration);
          const virtualBlock: TaskCalendarBlock = {
            id: `virtual-${t.id}`,
            userId: t.userId,
            taskId: t.id,
            blockDate: t.scheduledDate,
            startTime: sm,
            endTime: em,
            durationMinutes: duration,
            status: t.status === 'completed' ? 'completed' : 'scheduled',
            createdAt: t.createdAt,
            updatedAt: t.updatedAt,
          };
          const list = map.get(t.scheduledDate) || [];
          list.push(virtualBlock);
          map.set(t.scheduledDate, list);
        }
      }
    }

    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }

    return map;
  }, [calendarBlocks, filteredTasks, timezone, selectedProjectId, taskMap]);

  // Untimed single-day tasks grouped by scheduledDate (so dated tasks with "No time set" appear on Calendar)
  const untimedByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of filteredTasks) {
      if (!t.scheduledDate || t.scheduledEndDate || t.scheduledStartTime) continue;
      const hasAnyBlockOnDate = (blocksByDate.get(t.scheduledDate) || []).some((b) => b.taskId === t.id);
      if (hasAnyBlockOnDate) continue;
      const list = map.get(t.scheduledDate) || [];
      list.push(t);
      map.set(t.scheduledDate, list);
    }
    return map;
  }, [blocksByDate, filteredTasks]);

  // Compute grid hours dynamically to cover any early/late blocks safely (at least 08:00..20:00)
  const { startHour, gridHours } = useMemo(() => {
    const minH = 8;
    let maxH = 20;
    for (const dayCol of weekDates) {
      for (const b of blocksByDate.get(dayCol.dateIso) || []) {
        const endH = Math.ceil(timeStringToMinutes(b.endTime) / 60);
        if (endH > maxH) maxH = Math.min(23, endH);
      }
    }
    const hours: number[] = [];
    for (let h = minH; h <= maxH; h++) {
      hours.push(h);
    }
    return { startHour: minH, gridHours: hours };
  }, [blocksByDate, weekDates]);

  const selectedDayBlocks = blocksByDate.get(selectedDateIso) || [];
  const selectedDayUntimed = untimedByDate.get(selectedDateIso) || [];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header — single mobile New task button stays in AppShell */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1F2C] sm:text-3xl">
            Calendar
          </h1>
          <p className="mt-1 text-sm font-medium text-[#667085]">
            Scheduled time blocks and daily focus allocations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by project"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="h-10 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#1A1F2C] shadow-xs hover:border-[#D0D5DD] cursor-pointer"
          >
            <option value="all">All Projects</option>
            {projects
              .filter((p) => !p.isArchived)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>

          <button
            type="button"
            onClick={() => openCreateTaskDrawer(selectedDateIso)}
            className="hidden lg:inline-flex items-center gap-2 rounded-full bg-[#2F65F6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#2554DB] cursor-pointer active:scale-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span>New task</span>
          </button>
        </div>
      </div>

      {/* Retryable Error Banner */}
      {dataError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5C2C7] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C2414B]" aria-hidden="true" />
            <span>
              {tasks.length > 0
                ? 'Could not refresh calendar blocks. Showing previously loaded schedule.'
                : dataError}
            </span>
          </div>
          <button
            type="button"
            onClick={refreshData}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#F5C2C7] bg-white px-2.5 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Calendar Controls & View Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleToday}>
            Today
          </Button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous period"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F8FAFD] hover:text-[#1A1F2C] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next period"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E7EC] text-[#667085] hover:bg-[#F8FAFD] hover:text-[#1A1F2C] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="ml-1 text-sm sm:text-base font-bold text-[#1A1F2C] tabular-nums-strict">
            {dateHeaderLabel}
          </div>
        </div>

        {/* View Mode Selector */}
        <div className="flex items-center gap-1 rounded-xl bg-[#F4F7FD] p-1" role="group" aria-label="Calendar view mode">
          <button
            type="button"
            aria-pressed={viewMode === 'day'}
            onClick={() => setViewMode('day')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'day'
                ? 'bg-white text-[#2F65F6] shadow-xs'
                : 'text-[#667085] hover:text-[#1A1F2C]'
            }`}
          >
            Day
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'week'}
            onClick={() => setViewMode('week')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'week'
                ? 'bg-white text-[#2F65F6] shadow-xs'
                : 'text-[#667085] hover:text-[#1A1F2C]'
            }`}
          >
            Week
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoadingData && tasks.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-12 text-center shadow-xs" role="status">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2F65F6]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#1A1F2C]">Loading calendar...</p>
        </div>
      ) : null}

      {/* ======================= WEEK VIEW ======================= */}
      {viewMode === 'week' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-3">
          {/* Quick 7-Day Jump Bar (makes all 7 days immediately reachable on 390px mobile) */}
          <div
            className="grid grid-cols-7 gap-1 rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-xs md:hidden"
            aria-label="Week days quick selector"
          >
            {weekDates.map((col) => {
              const dayBlocks = blocksByDate.get(col.dateIso) || [];
              const untimed = untimedByDate.get(col.dateIso) || [];
              const hasWork = dayBlocks.length > 0 || untimed.length > 0;
              return (
                <button
                  key={col.dateIso}
                  type="button"
                  onClick={() => setSelectedDateIso(col.dateIso)}
                  aria-label={`Select ${col.dayName} ${col.dayNum}`}
                  aria-pressed={col.isSelected}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    col.isSelected
                      ? 'bg-[#2F65F6] text-white'
                      : col.isToday
                        ? 'bg-[#EDF2FE] text-[#2F65F6]'
                        : 'text-[#667085] hover:bg-[#F8FAFD]'
                  }`}
                >
                  <span className="text-[10px] uppercase">{col.dayName.slice(0, 2)}</span>
                  <span className="mt-0.5 text-xs font-bold tabular-nums-strict">{col.dayNum}</span>
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      hasWork
                        ? col.isSelected
                          ? 'bg-white'
                          : 'bg-[#2F65F6]'
                        : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-xs">
            <div className="min-w-[840px]">
              {/* Day Header Row */}
              <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-[#F0F3F9] bg-[#F8FAFD]">
                <div className="p-3 text-center text-xs font-semibold text-[#667085]">Time</div>
                {weekDates.map((col) => {
                  const dayBlocks = blocksByDate.get(col.dateIso) || [];
                  const untimed = untimedByDate.get(col.dateIso) || [];
                  const totalMins =
                    dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0) +
                    untimed.reduce((acc, t) => acc + (t.plannedDurationMinutes || 0), 0);

                  return (
                    <div
                      key={col.dateIso}
                      ref={(el) => {
                        if (el) dayColumnRefs.current.set(col.dateIso, el);
                      }}
                      onClick={() => {
                        setSelectedDateIso(col.dateIso);
                        setViewMode('day');
                      }}
                      className={`p-3 text-center border-l border-[#F0F3F9] transition-colors cursor-pointer hover:bg-[#EDF2FE]/50 ${
                        col.isSelected
                          ? 'bg-[#EDF2FE]/70'
                          : col.isToday
                            ? 'bg-[#2F65F6]/5'
                            : ''
                      }`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
                        {col.dayName}
                      </div>
                      <div className="mt-0.5 flex items-center justify-center">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums-strict ${
                            col.isToday
                              ? 'bg-[#2F65F6] text-white'
                              : col.isSelected
                                ? 'border border-[#2F65F6] text-[#2F65F6]'
                                : 'text-[#1A1F2C]'
                          }`}
                        >
                          {col.dayNum}
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] font-medium text-[#667085] tabular-nums-strict">
                        {totalMins > 0 ? (
                          <span className="font-semibold text-[#2F65F6]">
                            {formatDuration(totalMins * 60)}
                          </span>
                        ) : untimed.length > 0 ? (
                          <span className="text-[#2F65F6]">{untimed.length} untimed</span>
                        ) : (
                          <span className="text-[#98A2B3]">Free</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* All-day / No time set strip in Week view if any column has untimed dated tasks */}
              {weekDates.some((c) => (untimedByDate.get(c.dateIso) || []).length > 0) && (
                <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-[#E4E7EC] bg-[#F8FAFD]/60">
                  <div className="p-2 text-right text-[10px] font-semibold text-[#667085]">
                    All day
                  </div>
                  {weekDates.map((col) => {
                    const untimed = untimedByDate.get(col.dateIso) || [];
                    return (
                      <div key={col.dateIso} className="min-w-0 overflow-hidden border-l border-[#F0F3F9] p-1 space-y-1">
                        {untimed.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => openEditTaskDrawer(t)}
                            title={t.title}
                            className="block w-full truncate rounded-md border border-[#E4E7EC] bg-white px-2 py-1 text-left text-[11px] font-semibold text-[#1A1F2C] hover:border-[#2F65F6] cursor-pointer"
                          >
                            {t.title}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Time Grid Matrix */}
              <div className="relative">
                {gridHours.map((hour) => (
                  <div
                    key={hour}
                    className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-[#F0F3F9] min-h-[58px]"
                  >
                    <div className="p-2 text-right text-[11px] font-semibold text-[#667085] tabular-nums-strict select-none">
                      {formatTimeDisplay(`${String(hour).padStart(2, '0')}:00`, profile.timeFormat)}
                    </div>
                    {weekDates.map((col) => (
                      <div
                        key={col.dateIso}
                        className={`relative border-l border-[#F0F3F9] hover:bg-[#F8FAFD] transition-colors cursor-pointer ${
                          col.isSelected ? 'bg-[#EDF2FE]/30' : ''
                        }`}
                        onClick={() => openCreateTaskDrawer(col.dateIso)}
                        title={`Schedule task on ${col.dateIso}`}
                      />
                    ))}
                  </div>
                ))}

                {/* Overlay: Rendered Calendar Time Blocks */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-[60px_repeat(7,1fr)]">
                  <div className="w-[60px]" />
                  {weekDates.map((col) => {
                    const dayBlocks = blocksByDate.get(col.dateIso) || [];

                    return (
                      <div key={col.dateIso} className="relative h-full pointer-events-auto px-1">
                        {dayBlocks.map((block) => {
                          const task = taskMap.get(block.taskId);
                          const project = task?.projectId ? projectMap.get(task.projectId) : undefined;

                          const startMin = timeStringToMinutes(block.startTime);
                          const duration = block.durationMinutes;
                          const topPx = Math.max(0, ((startMin - startHour * 60) / 60) * 58);
                          const heightPx = Math.max(46, (duration / 60) * 58 - 3);
                          const isMultiDay = Boolean(
                            task?.scheduledEndDate && task.scheduledEndDate > (task.scheduledDate || '')
                          );

                          return (
                            <div
                              key={block.id}
                              style={{
                                top: `${topPx}px`,
                                height: `${heightPx}px`,
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (task) openEditTaskDrawer(task);
                              }}
                              className={`absolute inset-x-1 z-10 overflow-hidden rounded-xl p-1.5 sm:p-2 border transition-all cursor-pointer hover:shadow-sm ${
                                isMultiDay
                                  ? 'bg-[#EEF2FF] border-[#6366F1]/40 text-[#1E1B4B]'
                                  : 'bg-[#EDF2FE] border-[#2F65F6]/30 text-[#1E3A8A]'
                              }`}
                            >
                              <div className="truncate text-xs font-bold leading-tight">
                                {task?.title || 'Scheduled Block'}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 min-w-0 text-[10px] opacity-90 tabular-nums-strict">
                                <span className="min-w-0 truncate font-semibold">
                                  {formatTimeDisplay(block.startTime, profile.timeFormat)}–{formatTimeDisplay(block.endTime, profile.timeFormat)}
                                </span>
                                {project && (
                                  <span className="truncate font-medium">
                                    · {project.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= DAY VIEW ======================= */}
      {viewMode === 'day' && !(isLoadingData && tasks.length === 0) && (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F3F9] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#1A1F2C]">
                  {(() => {
                    const [y, m, d] = selectedDateIso.split('-').map(Number);
                    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-US', {
                      timeZone: 'UTC',
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    });
                  })()}
                </h2>
                <p className="text-xs text-[#667085] tabular-nums-strict">
                  {selectedDayBlocks.length} timed block{selectedDayBlocks.length === 1 ? '' : 's'}
                  {selectedDayUntimed.length > 0
                    ? ` · ${selectedDayUntimed.length} unscheduled time`
                    : ''}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => openCreateTaskDrawer(selectedDateIso)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add for this day</span>
              </Button>
            </div>

            {/* Untimed Single-Day Tasks */}
            {selectedDayUntimed.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#667085]">
                  No time set
                </div>
                {selectedDayUntimed.map((t) => {
                  const project = t.projectId ? projectMap.get(t.projectId) : undefined;
                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFD] p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/tasks/${t.id}`}
                          className="block truncate text-sm font-bold text-[#1A1F2C] hover:text-[#2F65F6]"
                        >
                          {t.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                          {project && <span>{project.name}</span>}
                          <span>· No time set</span>
                          {t.plannedDurationMinutes && (
                            <span className="tabular-nums-strict">
                              · {formatDuration(t.plannedDurationMinutes * 60)}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => openEditTaskDrawer(t)}>
                        Edit
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Day Timed Schedule List */}
            <div className="space-y-3 pt-1">
              {selectedDayBlocks.length === 0 && selectedDayUntimed.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E4E7EC] p-10 text-center">
                  <CalendarIcon className="mx-auto h-7 w-7 text-[#98A2B3]" aria-hidden="true" />
                  <h3 className="mt-2 text-sm font-bold text-[#1A1F2C]">No tasks scheduled</h3>
                  <p className="mt-1 text-xs text-[#667085]">
                    This day is clear. Schedule a task or multi-day block when needed.
                  </p>
                </div>
              ) : (
                selectedDayBlocks.map((block) => {
                  const task = taskMap.get(block.taskId);
                  const project = task?.projectId ? projectMap.get(task.projectId) : undefined;
                  const isMultiDay = Boolean(
                    task?.scheduledEndDate && task.scheduledEndDate > (task.scheduledDate || '')
                  );

                  return (
                    <div
                      key={block.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${
                        isMultiDay
                          ? 'border-[#6366F1]/30 bg-[#EEF2FF]/60'
                          : 'border-[#2F65F6]/30 bg-[#EDF2FE]/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              isMultiDay ? 'bg-[#6366F1] text-white' : 'bg-[#2F65F6] text-white'
                            }`}
                          >
                            {isMultiDay ? 'Multi-day block' : 'Scheduled'}
                          </span>
                          {project && (
                            <span className="flex items-center gap-1 text-xs font-semibold text-[#667085]">
                              <Folder className="h-3 w-3" aria-hidden="true" />
                              <span>{project.name}</span>
                            </span>
                          )}
                        </div>
                        <Link
                          to={task ? `/tasks/${task.id}` : '#'}
                          className="block truncate text-sm sm:text-base font-bold text-[#1A1F2C] hover:text-[#2F65F6] transition-colors"
                        >
                          {task?.title || 'Scheduled Block'}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums-strict">
                          <span className="flex items-center gap-1 font-semibold text-[#1A1F2C]">
                            <Clock className="h-3.5 w-3.5 text-[#2F65F6]" aria-hidden="true" />
                            <span>
                              {formatTimeDisplay(block.startTime, profile.timeFormat)} – {formatTimeDisplay(block.endTime, profile.timeFormat)}
                            </span>
                          </span>
                          <span>· {formatDuration(block.durationMinutes * 60)}</span>
                        </div>
                      </div>

                      {task && (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEditTaskDrawer(task)}
                          >
                            Edit
                          </Button>
                          <Link
                            to={`/tasks/${task.id}`}
                            aria-label={`Open ${task.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-[#667085] hover:text-[#1A1F2C]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
