import { useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  formatDateHeaderInTimezone,
  selectDailyPlanningSnapshot,
} from '../../services/dailyPlanning';
import { DashboardHeader } from './components/DashboardHeader';
import { ActiveTaskCard } from './components/ActiveTaskCard';
import { TodayTaskList } from './components/TodayTaskList';
import { TodayScheduleCard } from './components/TodayScheduleCard';
import { WorkOverview } from './components/WorkOverview';

function getTimezoneGreeting(timezone: string, firstName?: string): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    const hour = Number(hourStr);
    const salutation =
      hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return firstName ? `${salutation}, ${firstName}` : salutation;
  } catch {
    return firstName ? `Welcome, ${firstName}` : '';
  }
}

export function DashboardPage() {
  const { user, profile: authProfile } = useAuth();
  const {
    profile,
    calendarConnection,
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

  const timezone = profile.timezone || 'Asia/Kolkata';

  const firstName = useMemo(() => {
    const raw =
      profile?.fullName?.trim() ||
      authProfile?.fullName?.trim() ||
      (typeof user?.user_metadata?.full_name === 'string'
        ? user.user_metadata.full_name.trim()
        : '');
    return raw ? raw.split(/\s+/)[0] : '';
  }, [profile?.fullName, authProfile?.fullName, user?.user_metadata?.full_name]);

  const greeting = useMemo(
    () => getTimezoneGreeting(timezone, firstName),
    [timezone, firstName]
  );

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
    <div className="space-y-6">
      <DashboardHeader
        greeting={greeting}
        formattedDate={formattedDate}
        onNewTask={() => openCreateTaskDrawer(todayIso)}
      />

      {/* Mobile & Tablet Active Timer (< 1280px): elevated above Today's tasks */}
      {activeTimer && <div className="xl:hidden">{focusPanel}</div>}

      {/* Desktop 62% / 38% asymmetric layout at >= 1280px; stacked cleanly below */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)] xl:items-start">
        {/* Primary Task Workspace */}
        <div className="space-y-5 min-w-0">
          <TodayTaskList
            todayEntries={snapshot.todayEntries}
            overdueEntries={snapshot.overdueEntries}
            projects={projects}
            timeEntries={timeEntries}
            activeTimer={activeTimer}
            nowMs={nowMs}
            completedCount={snapshot.counts.todayCompleted}
            timeFormat={profile.timeFormat}
            todayIso={todayIso}
            isLoading={isLoadingData}
            dataError={dataError}
            onRetry={refreshData}
            onToggleComplete={toggleTaskCompletion}
            onStartTimer={startTaskTimer}
            onPauseTimer={pauseActiveTimer}
            onResumeTimer={resumeActiveTimer}
            onEditTask={openEditTaskDrawer}
            onQuickAdd={handleQuickAdd}
          />

          {/* Mobile & Tablet Idle Focus Prompt (< 1280px): placed cleanly below Today's tasks */}
          {!activeTimer && <div className="xl:hidden">{focusPanel}</div>}
        </div>

        {/* Supporting Right Column */}
        <div className="space-y-5 min-w-0">
          {/* Desktop Focus Session Card always sits at the top of the supporting column */}
          <div className="hidden xl:block">{focusPanel}</div>

          <TodayScheduleCard
            todayEntries={snapshot.todayEntries}
            upcomingEntries={snapshot.upcomingEntries}
            projects={projects}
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
