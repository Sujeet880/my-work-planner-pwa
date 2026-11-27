import { useMemo, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  formatDateHeaderInTimezone,
  selectDailyPlanningSnapshot,
} from '../../services/dailyPlanning';
import { DashboardHeader } from './components/DashboardHeader';
import { ActiveTaskCard } from './components/ActiveTaskCard';
import { TodayTaskList, type DashboardFilter } from './components/TodayTaskList';
import { UpcomingTasks } from './components/UpcomingTasks';
import { WorkOverview } from './components/WorkOverview';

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
    nowMs,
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
  const formattedDate = useMemo(
    () => formatDateHeaderInTimezone(timezone),
    [timezone]
  );

  const filteredTodayEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.todayEntries.filter((entry) => {
      if (statusFilter !== 'all' && entry.task.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.task.title.toLowerCase().includes(q) ||
        entry.task.description?.toLowerCase().includes(q)
      );
    });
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

  const focusPanel = (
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
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <DashboardHeader
        formattedDate={formattedDate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewTask={() => openCreateTaskDrawer(todayIso)}
        unreadNotificationCount={unreadClientActivityCount}
      />

      {/* When timer is active (running/paused), elevate focus bar cleanly at top */}
      {activeTimer && focusPanel}

      {/* Content-first 67% / 33% grid at xl (>= 1280px); stacked cleanly at intermediate widths */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
        <div className="space-y-4 xl:col-span-8">
          <TodayTaskList
            todayEntries={snapshot.todayEntries}
            filteredEntries={filteredTodayEntries}
            overdueEntries={filteredOverdueEntries}
            projects={projects}
            timeEntries={timeEntries}
            activeTimer={activeTimer}
            nowMs={nowMs}
            statusFilter={statusFilter}
            todoCount={snapshot.counts.todayTodo}
            inProgressCount={snapshot.counts.todayInProgress}
            completedCount={snapshot.counts.todayCompleted}
            timeFormat={profile.timeFormat}
            todayIso={todayIso}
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

          {/* Quiet idle focus prompt lives below Today's tasks so Today remains primary */}
          {!activeTimer && focusPanel}
        </div>

        <div className="space-y-4 xl:col-span-4">
          <UpcomingTasks
            upcomingEntries={upcomingPreview}
            todayIso={todayIso}
            dateFormat={profile.dateFormat}
            timeFormat={profile.timeFormat}
          />

          <WorkOverview />
        </div>
      </div>
    </div>
  );
}
