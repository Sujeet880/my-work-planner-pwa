import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  Inbox,
  Loader2,
  Plus,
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
import { PageHeader } from '../../components/ui/PageHeader';
import { ErrorState, LoadingSkeleton, StaleDataBanner } from '../../components/ui/StateViews';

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

  const { todayTotal, todayCompleted } = snapshot.counts;

  const pageSubtitle =
    activeTab === 'today'
      ? formattedDate
      : activeTab === 'upcoming'
        ? `${snapshot.counts.upcoming} upcoming scheduled task${snapshot.counts.upcoming === 1 ? '' : 's'}`
        : activeTab === 'inbox'
          ? `${snapshot.counts.unscheduled} unscheduled task${snapshot.counts.unscheduled === 1 ? '' : 's'} awaiting scheduling`
          : activeTab === 'completed'
            ? `${snapshot.counts.completedAll} completed task${snapshot.counts.completedAll === 1 ? '' : 's'}`
            : activeTab === 'archived'
              ? `${snapshot.counts.archived} archived task${snapshot.counts.archived === 1 ? '' : 's'} with preserved work history`
              : `${snapshot.counts.open} open task${snapshot.counts.open === 1 ? '' : 's'} across workspace`;

  return (
    <div className="space-y-5">
      {/* 1. Unified PageHeader */}
      <PageHeader
        title="My Tasks"
        subtitle={pageSubtitle}
        actions={
          <div className="hidden lg:inline-flex">
            <Button
              variant="primary"
              onClick={() => openCreateTaskDrawer(activeTab === 'inbox' ? null : todayIso)}
            >
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              <span>{activeTab === 'inbox' ? 'Add unscheduled' : 'New task'}</span>
            </Button>
          </div>
        }
      />

      {/* Retryable Data Error */}
      {dataError &&
        (tasks.length > 0 ? (
          <StaleDataBanner
            message="Could not refresh tasks. Showing previously loaded tasks, which may be out of date."
            onRetry={refreshData}
          />
        ) : (
          <ErrorState
            title="Could not load tasks"
            message={dataError}
            onRetry={refreshData}
          />
        ))}

      {/* 2. Clean Underlined View Tabs */}
      <div
        className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E8F0]"
        role="tablist"
        aria-label="Task views"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => selectTab(tab.key)}
              className={`relative inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-[13px] font-medium transition-colors cursor-pointer border-b-2 -mb-px ${
                isSelected
                  ? 'border-[#2563EB] text-[#0F172A] font-semibold'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums-strict font-medium ${
                  isSelected
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Single Unified Search & Filter Toolbar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) setSearchQuery('');
            }}
            placeholder="Search tasks by title or notes…"
            aria-label="Search tasks"
            className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-8 text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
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
            className="h-9 text-xs font-medium w-auto min-w-[130px]"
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
            className="h-9 text-xs font-medium w-auto min-w-[125px]"
          >
            <option value="all">All Priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </Select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          )}
        </div>
      </div>

      {/* Initial Loading State */}
      {isLoadingData && tasks.length === 0 ? (
        <LoadingSkeleton rows={5} label="Loading tasks..." />
      ) : null}

      {/* ======================= TAB: TODAY ======================= */}
      {activeTab === 'today' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-5 max-w-4xl">
          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)]">
            <div className="border-b border-[#E2E8F0] p-4 sm:px-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-base font-semibold text-[#0F172A]">Today</h2>
                  {todayTotal > 0 && (
                    <span className="text-xs text-[#64748B] tabular-nums-strict">
                      {todayCompleted} of {todayTotal} completed
                      {dailyTracked.totalSeconds > 0
                        ? ` · ${formatDuration(dailyTracked.totalSeconds)} tracked`
                        : ''}
                      {dailyTracked.isLiveActive ? ' (live)' : ''}
                    </span>
                  )}
                </div>

                {todayTotal > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {(['all', 'todo', 'in_progress', 'completed'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setTodaySubFilter(mode)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          todaySubFilter === mode
                            ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                            : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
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
                )}
              </div>

              {/* Inline Quick Capture */}
              <form onSubmit={handleQuickAdd}>
                <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                  <Plus className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    disabled={isSavingQuickAdd}
                    placeholder="Add a task for today…"
                    aria-label="Quick add task for today"
                    className="h-8 flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!quickTitle.trim() || isSavingQuickAdd}
                    className="h-7 px-3 text-xs"
                  >
                    {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    <span>{isSavingQuickAdd ? 'Adding…' : 'Add'}</span>
                  </Button>
                </div>
                {quickError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                    {quickError}
                  </p>
                )}
                {quickFeedback && !quickError && (
                  <p role="status" className="mt-1.5 text-xs font-medium text-[#15803D]">
                    {quickFeedback}
                  </p>
                )}
              </form>
            </div>

            {filteredTodayEntries.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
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
                          ? 'Use the quick-add input above to plan work for today.'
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
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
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
                    divided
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
            <section className="overflow-hidden rounded-xl border border-[#FECACA] bg-white shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3 sm:px-5">
                <AlertTriangle className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#991B1B]">
                  Overdue ({filteredOverdueEntries.length})
                </h2>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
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
                    divided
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
      )}

      {/* ======================= TAB: UPCOMING ======================= */}
      {activeTab === 'upcoming' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-4 max-w-4xl">
          {filteredUpcomingGroups.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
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
                  <Button variant="primary" size="sm" onClick={() => openCreateTaskDrawer(tomorrowIso)}>
                    Schedule future task
                  </Button>
                )
              }
            />
          ) : (
            filteredUpcomingGroups.map((group) => (
              <section
                key={group.dateIso}
                className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)]"
              >
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-semibold text-[#0F172A] tabular-nums-strict">
                      {formatRelativeDateLabel(group.dateIso, todayIso, profile.dateFormat)}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      {group.entries.length} task{group.entries.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  {group.totalPlannedMinutes > 0 && (
                    <span className="text-xs text-[#64748B] tabular-nums-strict">
                      Planned{' '}
                      <strong className="font-medium text-[#0F172A]">
                        {formatDuration(group.totalPlannedMinutes * 60)}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#F1F5F9]">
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
                      divided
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

      {/* ======================= TAB: UNSCHEDULED ======================= */}
      {activeTab === 'inbox' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-4 max-w-4xl">
          <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)]">
            <div className="border-b border-[#E2E8F0] p-4 sm:px-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">Unscheduled</h2>
                  <p className="mt-0.5 text-[13px] text-[#64748B]">
                    Capture unscheduled tasks here, then move them to Today or a future date when ready.
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickAdd}>
                <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                  <Plus className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    disabled={isSavingQuickAdd}
                    placeholder="Capture an unscheduled task…"
                    aria-label="Capture unscheduled task"
                    className="h-8 flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!quickTitle.trim() || isSavingQuickAdd}
                    className="h-7 px-3 text-xs"
                  >
                    {isSavingQuickAdd && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    <span>{isSavingQuickAdd ? 'Adding…' : 'Add'}</span>
                  </Button>
                </div>
                {quickError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                    {quickError}
                  </p>
                )}
                {quickFeedback && !quickError && (
                  <p role="status" className="mt-1.5 text-xs font-medium text-[#15803D]">
                    {quickFeedback}
                  </p>
                )}
              </form>
            </div>

            {filteredUnscheduledTasks.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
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
              <div className="divide-y divide-[#F1F5F9]">
                {filteredUnscheduledTasks.map((task) => (
                  <div key={task.id}>
                    <TaskRow
                      task={task}
                      project={projects.find((p) => p.id === task.projectId)}
                      timeEntries={timeEntries}
                      activeTimer={activeTimer}
                      nowMs={nowMs}
                      workspaceTodayIso={todayIso}
                      timeFormat={profile.timeFormat}
                      divided
                      onToggleComplete={toggleTaskCompletion}
                      onStartTimer={startTaskTimer}
                      onPauseTimer={pauseActiveTimer}
                      onEditTask={openEditTaskDrawer}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2 bg-[#F8FAFC] px-4 py-2 border-t border-[#F1F5F9]">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => scheduleTaskToDate(task.id, todayIso)}
                        className="h-7 text-xs text-[#2563EB]"
                      >
                        Move to Today
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => scheduleTaskToDate(task.id, tomorrowIso)}
                        className="h-7 text-xs"
                      >
                        Move to Tomorrow
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ======================= TAB: OPEN TASKS ======================= */}
      {activeTab === 'all' && !(isLoadingData && tasks.length === 0) && (
        <div className="space-y-4 max-w-4xl">
          {filteredFlatTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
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
          ) : (
            (['high', 'medium', 'low'] as const).map((pri) => {
              const list = allTasksByPriority[pri];
              if (list.length === 0) return null;

              const label =
                pri === 'high' ? 'High priority' : pri === 'medium' ? 'Medium priority' : 'Low priority';

              return (
                <section
                  key={pri}
                  className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 sm:px-5">
                    <h2 className="text-[13px] font-semibold text-[#0F172A]">{label}</h2>
                    <span className="text-xs text-[#64748B] tabular-nums-strict">
                      {list.length} task{list.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="divide-y divide-[#F1F5F9]">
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
                        divided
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
        <div className="max-w-4xl">
          {filteredFlatTasks.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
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
                    : 'Completed tasks appear here for historical review.'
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
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)] divide-y divide-[#F1F5F9]">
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
                  divided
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
        <div className="max-w-4xl">
          {filteredFlatTasks.length === 0 ? (
            <EmptyState
              icon={<Archive className="h-5 w-5" aria-hidden="true" />}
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
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[var(--shadow-card)] divide-y divide-[#F1F5F9]">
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
                  divided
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
