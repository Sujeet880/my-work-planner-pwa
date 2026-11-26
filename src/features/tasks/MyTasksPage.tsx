import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatDuration } from '../../lib/timeMath';
import { calculateDailyTrackedSummary } from '../../services/reportService';
import {
  formatDateHeaderInTimezone,
  formatRelativeDateLabel,
  selectDailyPlanningSnapshot,
} from '../../services/dailyPlanning';
import type { TaskPriority, TaskViewTab } from '../../types/models';
import { TaskRow } from '../../components/tasks/TaskRow';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Select } from '../../components/ui/Field';

const VALID_TABS: TaskViewTab[] = ['today', 'upcoming', 'inbox', 'all', 'completed', 'archived'];

export function MyTasksPage() {
  const {
    profile,
    calendarConnection,
    tasks,
    calendarBlocks,
    projects,
    timeEntries,
    activeTimer,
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
    scheduleTaskToDate,
    saveTask,
  } = useWorkspace();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TaskViewTab) || 'today';
  const [activeTab, setActiveTab] = useState<TaskViewTab>(
    VALID_TABS.includes(initialTab) ? initialTab : 'today'
  );

  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [isSavingQuickAdd, setIsSavingQuickAdd] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [todaySubFilter, setTodaySubFilter] = useState<'all' | 'todo' | 'in_progress' | 'completed'>('all');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const timezone = profile.timezone || 'Asia/Kolkata';

  useEffect(() => {
    const paramTab = searchParams.get('tab') as TaskViewTab | null;
    if (paramTab && VALID_TABS.includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const selectTab = (tab: TaskViewTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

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
  const tomorrowIso = snapshot.tomorrowIso;
  const formattedDate = useMemo(() => formatDateHeaderInTimezone(timezone), [timezone]);

  const dailyTracked = useMemo(
    () =>
      calculateDailyTrackedSummary({
        timeEntries,
        activeTimer,
        activeElapsedSeconds,
        dateIso: todayIso,
        timezone,
      }),
    [timeEntries, activeTimer, activeElapsedSeconds, todayIso, timezone]
  );

  const matchesFilters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (t: (typeof tasks)[number]) => {
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q) {
        const hit =
          t.title.toLowerCase().includes(q) ||
          (t.description?.toLowerCase().includes(q) ?? false);
        if (!hit) return false;
      }
      return true;
    };
  }, [projectFilter, priorityFilter, searchQuery]);

  const filteredTodayEntries = useMemo(() => {
    return snapshot.todayEntries.filter((entry) => {
      if (!matchesFilters(entry.task)) return false;
      if (todaySubFilter === 'completed') return entry.task.status === 'completed';
      if (todaySubFilter === 'todo') return entry.task.status === 'todo';
      if (todaySubFilter === 'in_progress') return entry.task.status === 'in_progress';
      return true;
    });
  }, [snapshot.todayEntries, matchesFilters, todaySubFilter]);

  const filteredOverdueEntries = useMemo(
    () => snapshot.overdueEntries.filter(matchesFilters),
    [snapshot.overdueEntries, matchesFilters]
  );

  const filteredUpcomingGroups = useMemo(() => {
    return snapshot.upcomingGroups
      .map((group) => ({
        ...group,
        entries: group.entries.filter((e) => matchesFilters(e.task)),
      }))
      .filter((group) => group.entries.length > 0)
      .map((group) => ({
        ...group,
        totalPlannedMinutes: group.entries.reduce(
          (sum, e) => sum + (e.nextDateDurationMinutes || 0),
          0
        ),
      }));
  }, [snapshot.upcomingGroups, matchesFilters]);

  const filteredUnscheduledTasks = useMemo(
    () => snapshot.unscheduledTasks.filter(matchesFilters),
    [snapshot.unscheduledTasks, matchesFilters]
  );

  const filteredFlatTasks = useMemo(() => {
    const nonArchived = tasks.filter((t) => !t.isArchived);
    if (activeTab === 'archived') {
      return tasks.filter((t) => t.isArchived).filter(matchesFilters);
    }
    if (activeTab === 'completed') {
      return nonArchived.filter((t) => t.status === 'completed').filter(matchesFilters);
    }
    if (activeTab === 'all') {
      const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
      return nonArchived
        .filter((t) => t.status !== 'completed')
        .filter(matchesFilters)
        .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
    }
    return [];
  }, [activeTab, matchesFilters, tasks]);

  const allTasksByPriority = useMemo(() => {
    if (activeTab !== 'all') return { high: [], medium: [], low: [] };
    return {
      high: filteredFlatTasks.filter((t) => t.priority === 'high'),
      medium: filteredFlatTasks.filter((t) => t.priority === 'medium'),
      low: filteredFlatTasks.filter((t) => t.priority === 'low'),
    };
  }, [activeTab, filteredFlatTasks]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || isSavingQuickAdd) return;

    const toUnscheduled = activeTab === 'inbox';
    setIsSavingQuickAdd(true);
    setQuickError(null);
    setQuickFeedback(null);

    try {
      const created = await saveTask({
        title,
        description: '',
        projectId: null,
        priority: 'medium',
        scheduledDate: toUnscheduled ? '' : todayIso,
        scheduledStartTime: '',
        plannedDurationMinutes: '',
        reminderOffsetMinutes: '',
        syncToGoogleCalendar: Boolean(
          !toUnscheduled &&
            calendarConnection.isConnected &&
            profile.defaultCalendarSyncEnabled
        ),
      });

      if (created) {
        setQuickTitle('');
        setQuickFeedback(toUnscheduled ? 'Added to Unscheduled' : 'Added to Today');
        setTimeout(() => setQuickFeedback(null), 2500);
      } else {
        setQuickError('Could not save task. Your draft was kept — please try again.');
      }
    } finally {
      setIsSavingQuickAdd(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() || projectFilter !== 'all' || priorityFilter !== 'all'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setProjectFilter('all');
    setPriorityFilter('all');
  };

  const tabs: { key: TaskViewTab; label: string; count: number }[] = [
    { key: 'today', label: 'Today', count: snapshot.counts.todayTotal },
    { key: 'upcoming', label: 'Upcoming', count: snapshot.counts.upcoming },
    { key: 'inbox', label: 'Unscheduled', count: snapshot.counts.unscheduled },
    { key: 'all', label: 'Open Tasks', count: snapshot.counts.open },
    { key: 'completed', label: 'Completed', count: snapshot.counts.completedAll },
    { key: 'archived', label: 'Archived', count: snapshot.counts.archived },
  ];

  const { todayTotal, todayCompleted, todayRemaining } = snapshot.counts;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Page Header — desktop-only New Task (mobile uses AppShell global button) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1F2C] sm:text-3xl">
            {activeTab === 'today'
              ? 'Today'
              : activeTab === 'upcoming'
                ? 'Upcoming'
                : activeTab === 'inbox'
                  ? 'Unscheduled'
                  : activeTab === 'completed'
                    ? 'Completed'
                    : activeTab === 'archived'
                      ? 'Archived'
                      : 'Open Tasks'}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#667085]">
            {activeTab === 'today'
              ? formattedDate
              : activeTab === 'upcoming'
                ? `${snapshot.counts.upcoming} scheduled commitment${snapshot.counts.upcoming === 1 ? '' : 's'} ahead`
                : activeTab === 'inbox'
                  ? `${snapshot.counts.unscheduled} unscheduled task${snapshot.counts.unscheduled === 1 ? '' : 's'} awaiting scheduling`
                  : activeTab === 'completed'
                    ? `${snapshot.counts.completedAll} completed task${snapshot.counts.completedAll === 1 ? '' : 's'}`
                    : activeTab === 'archived'
                      ? `${snapshot.counts.archived} archived task${snapshot.counts.archived === 1 ? '' : 's'} with preserved work history`
                      : `${snapshot.counts.open} active task${snapshot.counts.open === 1 ? '' : 's'} across workspace`}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openCreateTaskDrawer(activeTab === 'inbox' ? null : todayIso)
          }
          className="hidden lg:inline-flex items-center gap-2 rounded-full bg-[#2F65F6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#2554DB] cursor-pointer active:scale-95"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          <span>{activeTab === 'inbox' ? 'Add Unscheduled' : 'New task'}</span>
        </button>
      </div>

      {/* Retryable Data Error Banner */}
      {dataError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5C2C7] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C2414B]" aria-hidden="true" />
            <span>
              {tasks.length > 0
                ? 'Could not refresh tasks from server. Showing previously loaded tasks, which may be out of date.'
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

      {/* 2. Tab Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Task views">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => selectTab(tab.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#2F65F6] text-white shadow-xs'
                  : 'bg-white text-[#667085] border border-[#E4E7EC] hover:text-[#1A1F2C]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums-strict font-bold ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-[#EDF2FE] text-[#2F65F6]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Single Discoverable Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                setSearchQuery('');
              }
            }}
            placeholder="Search tasks by title or notes..."
            aria-label="Search tasks"
            className="h-9.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFD] pl-9 pr-8 text-xs font-medium text-[#1A1F2C] placeholder:text-[#98A2B3] focus:bg-white focus:border-[#2F65F6] focus:outline-none focus:ring-2 focus:ring-[#2F65F6]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#667085] hover:text-[#1A1F2C] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-9.5 rounded-xl border-[#E4E7EC] bg-[#F8FAFD] text-xs font-semibold w-auto min-w-[130px]"
          >
            <option value="all">All Projects</option>
            {projects
              .filter((p) => !p.isArchived)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </Select>

          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="h-9.5 rounded-xl border-[#E4E7EC] bg-[#F8FAFD] text-xs font-semibold w-auto min-w-[125px]"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </Select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="h-9.5 rounded-xl border border-[#E4E7EC] bg-white px-3 text-xs font-semibold text-[#2F65F6] hover:bg-[#EDF2FE] cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Initial Loading State */}
      {isLoadingData && tasks.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-12 text-center shadow-xs" role="status">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#2F65F6]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#1A1F2C]">Loading tasks...</p>
        </div>
      ) : null}

      {/* ======================= TAB: TODAY ======================= */}
      {activeTab === 'today' && !(isLoadingData && tasks.length === 0) && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
          <div className="space-y-5 xl:col-span-8">
            <section className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#F0F3F9] pb-4">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold text-[#1A1F2C]">Today</h2>
                  <span className="rounded-full bg-[#EDF2FE] px-2.5 py-0.5 text-xs font-bold text-[#2F65F6] tabular-nums-strict">
                    {todayTotal} {todayTotal === 1 ? 'task' : 'tasks'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F8FAFD] p-1">
                  {(['all', 'todo', 'in_progress', 'completed'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTodaySubFilter(mode)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                        todaySubFilter === mode
                          ? 'bg-white text-[#2F65F6] shadow-xs'
                          : 'text-[#667085] hover:text-[#1A1F2C]'
                      }`}
                    >
                      {mode === 'all'
                        ? 'All'
                        : mode === 'todo'
                          ? 'To Do'
                          : mode === 'in_progress'
                            ? 'In Progress'
                            : 'Done'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inline Quick Capture Bar */}
              <form onSubmit={handleQuickAdd} className="mt-4 mb-4">
                <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFD] px-3 py-1.5 transition-all focus-within:border-[#2F65F6] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2F65F6]/15">
                  <Plus className="h-4 w-4 text-[#2F65F6] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    disabled={isSavingQuickAdd}
                    placeholder="Quick-add task to Today..."
                    aria-label="Quick add task for today"
                    className="flex-1 bg-transparent text-xs font-medium text-[#1A1F2C] placeholder:text-[#98A2B3] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!quickTitle.trim() || isSavingQuickAdd}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2F65F6] px-3 py-1 text-xs font-semibold text-white disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#2554DB] transition-all cursor-pointer"
                  >
                    {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    <span>{isSavingQuickAdd ? 'Adding...' : 'Add'}</span>
                  </button>
                </div>
                {quickError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#C2414B]">
                    {quickError}
                  </p>
                )}
                {quickFeedback && !quickError && (
                  <p role="status" className="mt-1.5 text-xs font-medium text-[#16845B]">
                    {quickFeedback}
                  </p>
                )}
              </form>

              {filteredTodayEntries.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 className="h-6 w-6 text-[#16845B]" aria-hidden="true" />}
                  title={
                    searchQuery.trim()
                      ? 'No results for this search'
                      : hasActiveFilters
                      ? 'No tasks match these filters'
                      : todayTotal === 0
                      ? 'No tasks scheduled for today'
                      : 'No matching tasks'
                  }
                  description={
                    searchQuery.trim()
                      ? 'Try a different keyword or clear your search.'
                      : hasActiveFilters
                      ? 'Adjust your project or priority filters to see tasks.'
                      : todayTotal === 0
                      ? 'Use the quick-add field above to plan work for today.'
                      : 'Try selecting another status filter above.'
                  }
                  action={
                    searchQuery.trim() ? (
                      <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                        Clear search
                      </Button>
                    ) : hasActiveFilters ? (
                      <Button variant="secondary" size="sm" onClick={resetFilters}>
                        Reset filters
                      </Button>
                    ) : todaySubFilter !== 'all' ? (
                      <Button variant="secondary" size="sm" onClick={() => setTodaySubFilter('all')}>
                        Show all today
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filteredTodayEntries.map((entry) => (
                    <TaskRow
                      key={entry.task.id}
                      task={entry.task}
                      project={projects.find((p) => p.id === entry.task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      contextBlocks={entry.todayBlocks}
                      contextDurationMinutes={entry.todayDurationMinutes}
                      hasNoTimeSet={entry.hasNoTimeSet}
                      hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                      workspaceTodayIso={todayIso}
                      timeFormat={profile.timeFormat}
                      onToggleComplete={toggleTaskCompletion}
                      onStartTimer={startTaskTimer}
                      onPauseTimer={pauseActiveTimer}
                      onEditTask={openEditTaskDrawer}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Distinct Overdue Section */}
            {filteredOverdueEntries.length > 0 && (
              <section className="rounded-2xl border border-[#F5C2C7]/70 bg-white p-5 sm:p-6 shadow-xs">
                <div className="flex items-center gap-2 border-b border-[#F0F3F9] pb-3.5">
                  <AlertTriangle className="h-4 w-4 text-[#C2414B]" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-[#C2414B]">
                    Overdue ({filteredOverdueEntries.length})
                  </h2>
                </div>
                <div className="mt-3.5 space-y-3">
                  {filteredOverdueEntries.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      project={projects.find((p) => p.id === task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      workspaceTodayIso={todayIso}
                      timeFormat={profile.timeFormat}
                      onToggleComplete={toggleTaskCompletion}
                      onStartTimer={startTaskTimer}
                      onPauseTimer={pauseActiveTimer}
                      onEditTask={openEditTaskDrawer}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Side Column: Compact Today Progress Summary */}
          <div className="space-y-5 xl:col-span-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
              <h3 className="text-base font-bold text-[#1A1F2C]">Daily Overview</h3>
              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 36 36">
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      className="stroke-[#E9ECF5]"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      className="stroke-[#2F65F6] transition-all duration-500"
                      strokeWidth="3.5"
                      strokeDasharray="94.25"
                      strokeDashoffset={
                        todayTotal === 0
                          ? 94.25
                          : 94.25 - (todayCompleted / todayTotal) * 94.25
                      }
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-base font-bold text-[#1A1F2C] tabular-nums-strict">
                      {todayCompleted}/{todayTotal}
                    </span>
                    <span className="text-[10px] font-semibold text-[#667085]">Tasks</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[#667085]">
                      <Clock className="h-3.5 w-3.5 text-[#2F65F6]" aria-hidden="true" />
                      Tracked time
                    </span>
                    <span className="flex items-center gap-1 font-bold text-[#1A1F2C] tabular-nums-strict">
                      <span>{formatDuration(dailyTracked.totalSeconds)}</span>
                      {dailyTracked.isLiveActive && (
                        <span className="text-[10px] font-semibold text-[#16845B]">live</span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[#667085]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16845B]" aria-hidden="true" />
                      Completed
                    </span>
                    <span className="font-bold text-[#1A1F2C] tabular-nums-strict">
                      {todayCompleted}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[#667085]">
                      <span className="h-2 w-2 rounded-full border border-[#98A2B3]" />
                      Remaining
                    </span>
                    <span className="font-bold text-[#1A1F2C] tabular-nums-strict">
                      {todayRemaining}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================= TAB: UPCOMING ======================= */}
      {activeTab === 'upcoming' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-5">
          {filteredUpcomingGroups.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-xs">
              <EmptyState
                icon={<Calendar className="h-6 w-6 text-[#2F65F6]" aria-hidden="true" />}
                title={
                  searchQuery.trim()
                    ? 'No results for this search'
                    : hasActiveFilters
                    ? 'No upcoming tasks match these filters'
                    : 'No upcoming scheduled tasks'
                }
                description={
                  searchQuery.trim()
                    ? 'Try a different keyword or clear your search.'
                    : hasActiveFilters
                    ? 'Reset project or priority filters to view upcoming tasks.'
                    : 'Schedule tasks for future dates to plan upcoming work.'
                }
                action={
                  searchQuery.trim() ? (
                    <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                      Clear search
                    </Button>
                  ) : hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openCreateTaskDrawer(tomorrowIso)}
                      className="rounded-full bg-[#2F65F6] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#2554DB] cursor-pointer"
                    >
                      Schedule a Future Task
                    </button>
                  )
                }
              />
            </div>
          ) : (
            filteredUpcomingGroups.map((group) => (
              <section
                key={group.dateIso}
                className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#F0F3F9] pb-3.5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#EDF2FE] px-3.5 py-1 text-xs font-bold text-[#2F65F6] tabular-nums-strict">
                      {formatRelativeDateLabel(group.dateIso, todayIso, profile.dateFormat)}
                    </span>
                    <span className="text-xs font-semibold text-[#667085]">
                      {group.entries.length} task{group.entries.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {group.totalPlannedMinutes > 0 && (
                    <span className="text-xs font-semibold text-[#667085] tabular-nums-strict">
                      Planned:{' '}
                      <strong className="text-[#1A1F2C]">
                        {formatDuration(group.totalPlannedMinutes * 60)}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {group.entries.map((entry) => (
                    <TaskRow
                      key={entry.task.id}
                      task={entry.task}
                      project={projects.find((p) => p.id === entry.task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      contextBlocks={entry.nextDateBlocks}
                      contextDurationMinutes={entry.nextDateDurationMinutes}
                      hasNoTimeSet={entry.hasNoTimeSet}
                      workspaceTodayIso={todayIso}
                      timeFormat={profile.timeFormat}
                      onToggleComplete={toggleTaskCompletion}
                      onStartTimer={startTaskTimer}
                      onPauseTimer={pauseActiveTimer}
                      onEditTask={openEditTaskDrawer}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* ======================= TAB: UNSCHEDULED (tab=inbox) ======================= */}
      {activeTab === 'inbox' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDF2FE] text-[#2F65F6]">
                  <Inbox className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-[#1A1F2C]">Unscheduled</h2>
                    <span className="rounded-full bg-[#EDF2FE] px-2.5 py-0.5 text-xs font-bold text-[#2F65F6] tabular-nums-strict">
                      {snapshot.counts.unscheduled}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#667085] max-w-xl leading-relaxed">
                    Capture unscheduled tasks here, then move them to Today or a future date when ready.
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickAdd} className="w-full sm:w-auto">
                <div className="flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-[#F8FAFD] p-1.5 focus-within:bg-white focus-within:border-[#2F65F6] focus-within:ring-2 focus-within:ring-[#2F65F6]/15">
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    disabled={isSavingQuickAdd}
                    placeholder="Capture unscheduled task..."
                    aria-label="Capture unscheduled task"
                    className="w-full sm:w-56 bg-transparent px-2.5 text-xs font-medium text-[#1A1F2C] placeholder:text-[#98A2B3] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!quickTitle.trim() || isSavingQuickAdd}
                    className="rounded-lg bg-[#2F65F6] px-3 py-1 text-xs font-semibold text-white disabled:opacity-35 hover:bg-[#2554DB] transition-all cursor-pointer"
                  >
                    {isSavingQuickAdd ? 'Adding...' : 'Add'}
                  </button>
                </div>
                {quickError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#C2414B]">
                    {quickError}
                  </p>
                )}
                {quickFeedback && !quickError && (
                  <p role="status" className="mt-1.5 text-xs font-medium text-[#16845B]">
                    {quickFeedback}
                  </p>
                )}
              </form>
            </div>
          </div>

          {filteredUnscheduledTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-xs">
              <EmptyState
                icon={<Inbox className="h-6 w-6 text-[#2F65F6]" aria-hidden="true" />}
                title={
                  searchQuery.trim()
                    ? 'No results for this search'
                    : hasActiveFilters
                    ? 'No unscheduled tasks match these filters'
                    : 'No unscheduled tasks'
                }
                description={
                  searchQuery.trim()
                    ? 'Try a different keyword or clear your search.'
                    : hasActiveFilters
                    ? 'Reset project or priority filters to view unscheduled tasks.'
                    : 'All captured tasks have been scheduled or completed.'
                }
                action={
                  searchQuery.trim() ? (
                    <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                      Clear search
                    </Button>
                  ) : hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredUnscheduledTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-xs"
                >
                  <TaskRow
                    task={task}
                    project={projects.find((p) => p.id === task.projectId)}
                    timeEntries={timeEntries}
                    activeTimer={activeTimer}
                    nowMs={nowMs}
                    workspaceTodayIso={todayIso}
                    timeFormat={profile.timeFormat}
                    onToggleComplete={toggleTaskCompletion}
                    onStartTimer={startTaskTimer}
                    onPauseTimer={pauseActiveTimer}
                    onEditTask={openEditTaskDrawer}
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F3F9] pt-2.5 text-xs">
                    <span className="font-semibold text-[#667085]">Schedule task:</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => scheduleTaskToDate(task.id, todayIso)}
                        className="rounded-full bg-[#EDF2FE] px-3.5 py-1 text-xs font-bold text-[#2F65F6] hover:bg-[#DDE7FD] transition-colors cursor-pointer"
                      >
                        Move to Today
                      </button>
                      <button
                        type="button"
                        onClick={() => scheduleTaskToDate(task.id, tomorrowIso)}
                        className="rounded-full bg-white border border-[#E4E7EC] px-3.5 py-1 text-xs font-semibold text-[#1A1F2C] hover:bg-[#F8FAFD] transition-colors cursor-pointer"
                      >
                        Move to Tomorrow
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================= TAB: OPEN TASKS (tab=all) ======================= */}
      {activeTab === 'all' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-5">
          {filteredFlatTasks.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-8 shadow-xs">
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6 text-[#16845B]" aria-hidden="true" />}
                title={
                  searchQuery.trim()
                    ? 'No results for this search'
                    : hasActiveFilters
                    ? 'No open tasks match these filters'
                    : 'No open tasks'
                }
                description={
                  searchQuery.trim()
                    ? 'Try a different keyword or clear your search.'
                    : hasActiveFilters
                    ? 'Reset project or priority filters to view open tasks.'
                    : 'All tasks are currently completed or archived.'
                }
                action={
                  searchQuery.trim() ? (
                    <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                      Clear search
                    </Button>
                  ) : hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={resetFilters}>
                      Reset filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            (['high', 'medium', 'low'] as const).map((pri) => {
              const list = allTasksByPriority[pri];
              if (list.length === 0) return null;

              return (
                <section
                  key={pri}
                  className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs space-y-3.5"
                >
                  <div className="flex items-center justify-between border-b border-[#F0F3F9] pb-3">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#1A1F2C]">
                      {pri === 'high'
                        ? 'High Priority'
                        : pri === 'medium'
                          ? 'Medium Priority'
                          : 'Low Priority'}
                    </h2>
                    <span className="rounded-full bg-[#EDF2FE] px-2.5 py-0.5 text-xs font-bold text-[#2F65F6] tabular-nums-strict">
                      {list.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {list.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        project={projects.find((p) => p.id === task.projectId)}
                        timeEntries={timeEntries}
                        activeTimer={activeTimer}
                        nowMs={nowMs}
                        workspaceTodayIso={todayIso}
                        timeFormat={profile.timeFormat}
                        onToggleComplete={toggleTaskCompletion}
                        onStartTimer={startTaskTimer}
                        onPauseTimer={pauseActiveTimer}
                        onEditTask={openEditTaskDrawer}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* ======================= TAB: COMPLETED ======================= */}
      {activeTab === 'completed' && !(isLoadingData && tasks.length === 0) && (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
          {filteredFlatTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6 text-[#16845B]" aria-hidden="true" />}
              title={
                searchQuery.trim()
                  ? 'No results for this search'
                  : hasActiveFilters
                  ? 'No completed tasks match these filters'
                  : 'No completed tasks found'
              }
              description={
                searchQuery.trim()
                  ? 'Try a different keyword or clear your search.'
                  : hasActiveFilters
                  ? 'Reset project or priority filters to see completed work.'
                  : 'Completed tasks will appear here for historical review.'
              }
              action={
                searchQuery.trim() ? (
                  <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                    Clear search
                  </Button>
                ) : hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredFlatTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projects.find((p) => p.id === task.projectId)}
                  timeEntries={timeEntries}
                  activeTimer={activeTimer}
                  nowMs={nowMs}
                  workspaceTodayIso={todayIso}
                  timeFormat={profile.timeFormat}
                  onToggleComplete={toggleTaskCompletion}
                  onStartTimer={startTaskTimer}
                  onPauseTimer={pauseActiveTimer}
                  onEditTask={openEditTaskDrawer}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================= TAB: ARCHIVED ======================= */}
      {activeTab === 'archived' && !(isLoadingData && tasks.length === 0) && (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 sm:p-6 shadow-xs">
          {filteredFlatTasks.length === 0 ? (
            <EmptyState
              icon={<Archive className="h-6 w-6 text-amber-600" aria-hidden="true" />}
              title={
                searchQuery.trim()
                  ? 'No results for this search'
                  : hasActiveFilters
                  ? 'No archived tasks match these filters'
                  : 'No archived tasks'
              }
              description={
                searchQuery.trim()
                  ? 'Try a different keyword or clear your search.'
                  : hasActiveFilters
                  ? 'Reset project or priority filters to see archived tasks.'
                  : 'Archived tasks appear here with their historical work sessions preserved.'
              }
              action={
                searchQuery.trim() ? (
                  <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                    Clear search
                  </Button>
                ) : hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {filteredFlatTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  project={projects.find((p) => p.id === task.projectId)}
                  timeEntries={timeEntries}
                  activeTimer={activeTimer}
                  nowMs={nowMs}
                  workspaceTodayIso={todayIso}
                  timeFormat={profile.timeFormat}
                  onToggleComplete={toggleTaskCompletion}
                  onStartTimer={startTaskTimer}
                  onPauseTimer={pauseActiveTimer}
                  onEditTask={openEditTaskDrawer}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
