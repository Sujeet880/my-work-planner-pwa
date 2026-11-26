import { useMemo, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  calculateDailyTrackedSummary,
  getReportDateRange,
} from '../../services/reportService';
import {
  addDaysISO,
  formatDateHeaderInTimezone,
  selectDailyPlanningSnapshot,
} from '../../services/dailyPlanning';
import { DashboardHeader } from './components/DashboardHeader';
import { ActiveTaskCard } from './components/ActiveTaskCard';
import { WorkOverview } from './components/WorkOverview';
import { TodayTaskList, type DashboardFilter } from './components/TodayTaskList';
import { UpcomingTasks } from './components/UpcomingTasks';
import { WeeklyTimeOverview } from './components/WeeklyTimeOverview';

export function DashboardPage() {
  const {
    profile,
    calendarConnection,
    unreadClientActivityCount,
    tasks,
    calendarBlocks,
    projects,
    timeEntries,
    activeTimer,
    activeTask,
    activeElapsedSeconds,
    isLoadingData,
    dataError,
    refreshData,
    openCreateTaskDrawer,
    openEditTaskDrawer,
    toggleTaskCompletion,
    startTaskTimer,
    pauseActiveTimer,
    resumeActiveTimer,
    stopAndSaveActiveTimer,
    saveTask,
  } = useWorkspace();

  const [statusFilter, setStatusFilter] = useState<DashboardFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const timezone = profile.timezone || 'Asia/Kolkata';

  const snapshot = useMemo(
    () =>
      selectDailyPlanningSnapshot({
        tasks,
        calendarBlocks,
        timezone,
      }),
    [tasks, calendarBlocks, timezone]
  );

  const todayIso = snapshot.todayIso;

  // Workspace-timezone greeting & date
  const greeting = useMemo(() => {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        hour12: false,
      }).format(new Date());
      const hour = Number(hourStr);
      if (hour < 12) return 'Good morning';
      if (hour < 18) return 'Good afternoon';
      return 'Good evening';
    } catch {
      const hour = new Date().getHours();
      if (hour < 12) return 'Good morning';
      if (hour < 18) return 'Good afternoon';
      return 'Good evening';
    }
  }, [timezone]);

  const formattedDate = useMemo(
    () => formatDateHeaderInTimezone(timezone),
    [timezone]
  );

  const filteredTodayEntries = useMemo(() => {
    let list = snapshot.todayEntries;
    if (statusFilter !== 'all') {
      list = list.filter((e) => e.task.status === statusFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (e) =>
          e.task.title.toLowerCase().includes(q) ||
          e.task.description?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [snapshot.todayEntries, statusFilter, searchQuery]);

  const filteredOverdueEntries = useMemo(() => {
    if (!searchQuery.trim()) return snapshot.overdueEntries;
    const q = searchQuery.trim().toLowerCase();
    return snapshot.overdueEntries.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q)
    );
  }, [snapshot.overdueEntries, searchQuery]);

  const upcomingPreview = useMemo(
    () => snapshot.upcomingEntries.slice(0, 4),
    [snapshot.upcomingEntries]
  );

  // Candidate task to quick-start when idle
  const quickStartCandidate = useMemo(
    () =>
      snapshot.todayEntries.find((e) => e.task.status !== 'completed')?.task ||
      snapshot.overdueEntries[0] ||
      tasks.find((t) => !t.isArchived && t.status !== 'completed') ||
      null,
    [snapshot.todayEntries, snapshot.overdueEntries, tasks]
  );

  const quickStartProject = projects.find(
    (p) => p.id === quickStartCandidate?.projectId
  );
  const activeProject = projects.find((p) => p.id === activeTask?.projectId);

  // Weekly Tracked Time & 7-Day Mini Bar Chart (Mon - Sun in workspace timezone, matching Reports)
  const { weekDays, weekTotalSeconds, weekDateRange, maxDaySeconds } = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const anchorUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const weekRange = getReportDateRange('weekly', anchorUtc);
    const monDate = new Date(`${weekRange.start}T12:00:00Z`);
    const sunDate = new Date(`${weekRange.end}T12:00:00Z`);
    const startMonth = monDate.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' });
    const endMonth = sunDate.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' });
    const rangeText =
      startMonth === endMonth
        ? `${startMonth} ${monDate.getUTCDate()} – ${sunDate.getUTCDate()}`
        : `${startMonth} ${monDate.getUTCDate()} – ${endMonth} ${sunDate.getUTCDate()}`;

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const days = dayNames.map((name, idx) => {
      const iso = addDaysISO(weekRange.start, idx);
      const summary = calculateDailyTrackedSummary({
        timeEntries,
        activeTimer,
        activeElapsedSeconds,
        dateIso: iso,
        timezone,
      });

      return {
        name,
        iso,
        seconds: summary.totalSeconds,
        isToday: iso === todayIso,
      };
    });

    const totalSec = days.reduce((sum, day) => sum + day.seconds, 0);
    const maxSec = Math.max(...days.map((day) => day.seconds), 3600);

    return {
      weekDays: days,
      weekTotalSeconds: totalSec,
      weekDateRange: rangeText,
      maxDaySeconds: maxSec,
    };
  }, [todayIso, timeEntries, activeTimer, activeElapsedSeconds, timezone]);

  // Awaited quick-add preserving draft on error; respects calendar connection + user preference
  const handleQuickAdd = async (title: string): Promise<boolean> => {
    const created = await saveTask({
      title,
      description: '',
      projectId: null,
      priority: 'medium',
      scheduledDate: todayIso,
      scheduledStartTime: '',
      plannedDurationMinutes: '',
      reminderOffsetMinutes: '',
      syncToGoogleCalendar: Boolean(
        calendarConnection.isConnected && profile.defaultCalendarSyncEnabled
      ),
    });
    return created !== null;
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <DashboardHeader
        greeting={greeting}
        formattedDate={formattedDate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewTask={() => openCreateTaskDrawer(todayIso)}
        unreadNotificationCount={unreadClientActivityCount}
      />

      {/* Reading order: Today's work, Active/Idle session, Upcoming work, Compact progress summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
        <div className="space-y-5 xl:col-span-7">
          <TodayTaskList
            todayEntries={snapshot.todayEntries}
            filteredEntries={filteredTodayEntries}
            overdueEntries={filteredOverdueEntries}
            projects={projects}
            activeTimer={activeTimer}
            statusFilter={statusFilter}
            todoCount={snapshot.counts.todayTodo}
            inProgressCount={snapshot.counts.todayInProgress}
            completedCount={snapshot.counts.todayCompleted}
            timeFormat={profile.timeFormat}
            isLoading={isLoadingData}
            dataError={dataError}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            onRetry={refreshData}
            onStatusFilterChange={setStatusFilter}
            onToggleComplete={toggleTaskCompletion}
            onStartTimer={startTaskTimer}
            onPauseTimer={pauseActiveTimer}
            onEditTask={openEditTaskDrawer}
            onQuickAdd={handleQuickAdd}
          />

          <ActiveTaskCard
            activeTimer={activeTimer}
            activeTask={activeTask}
            activeProject={activeProject}
            activeElapsedSeconds={activeElapsedSeconds}
            quickStartCandidate={quickStartCandidate}
            quickStartProject={quickStartProject}
            onPause={pauseActiveTimer}
            onResume={resumeActiveTimer}
            onStop={stopAndSaveActiveTimer}
            onStartFocus={startTaskTimer}
          />
        </div>

        <div className="space-y-5 xl:col-span-5">
          <UpcomingTasks
            upcomingEntries={upcomingPreview}
            todayIso={todayIso}
            dateFormat={profile.dateFormat}
            timeFormat={profile.timeFormat}
          />

          <WorkOverview />

          <WeeklyTimeOverview
            weekDays={weekDays}
            weekTotalSeconds={weekTotalSeconds}
            weekDateRange={weekDateRange}
            maxDaySeconds={maxDaySeconds}
          />
        </div>
      </div>
    </div>
  );
}
