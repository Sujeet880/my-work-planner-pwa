import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, Calendar, CheckCircle2, Inbox, Loader2, Plus, Search, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatDuration } from '../../lib/timeMath';
import {
  formatDateHeaderInTimezone,
  formatRelativeDateLabel,
  selectDailyPlanningSnapshot,
} from '../../services/dailyPlanning';
import type { TaskPriority, TaskViewTab } from '../../types/models';
import { TaskRow } from '../../components/tasks/TaskRow';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState, LoadingSkeleton, StaleDataBanner } from '../../components/ui/StateViews';
import { TaskGroupSection } from './components/TaskGroupSection';
import { MyTasksSidebar } from './components/MyTasksSidebar';
import {
  calculateProjectBreakdown,
  filterTaskByToolbar,
  groupCompletedTasksByDate,
  groupOpenTasksFromSnapshot,
  groupTodayEntries,
  type TaskStatusFilter,
} from './myTasksSelectors';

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
    saveTask,
  } = useWorkspace();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TaskViewTab) || 'today';
  const [activeTab, setActiveTab] = useState<TaskViewTab>(
    VALID_TABS.includes(initialTab) ? initialTab : 'today'
  );

  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [isSavingQuickAdd, setIsSavingQuickAdd] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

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
    setStatusFilter('all');
  };

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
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

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );
  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects]
  );

  const filterCriteria = useMemo(
    () => ({
      searchQuery,
      projectFilter,
      priorityFilter,
      statusFilter,
      todayIso,
    }),
    [searchQuery, projectFilter, priorityFilter, statusFilter, todayIso]
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      projectFilter !== 'all' ||
      priorityFilter !== 'all' ||
      statusFilter !== 'all'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setProjectFilter('all');
    setPriorityFilter('all');
    setStatusFilter('all');
  };

  // Filtered Today Groups
  const filteredToday = useMemo(() => {
    const filteredEntries = snapshot.todayEntries.filter((entry) =>
      filterTaskByToolbar(entry.task, filterCriteria, projectNameById)
    );
    const filteredOverdue = snapshot.overdueEntries.filter((task) =>
      filterTaskByToolbar(task, filterCriteria, projectNameById)
    );
    return {
      ...groupTodayEntries(filteredEntries),
      overdueEntries: filteredOverdue,
      totalMatching: filteredEntries.length + filteredOverdue.length,
    };
  }, [snapshot.todayEntries, snapshot.overdueEntries, filterCriteria, projectNameById]);

  // Filtered Upcoming Groups
  const filteredUpcomingGroups = useMemo(() => {
    return snapshot.upcomingGroups
      .map((group) => ({
        ...group,
        entries: group.entries.filter((e) =>
          filterTaskByToolbar(e.task, filterCriteria, projectNameById)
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
  }, [snapshot.upcomingGroups, filterCriteria, projectNameById]);

  // Filtered Unscheduled List
  const filteredUnscheduledTasks = useMemo(
    () =>
      snapshot.unscheduledTasks.filter((t) =>
        filterTaskByToolbar(t, filterCriteria, projectNameById)
      ),
    [snapshot.unscheduledTasks, filterCriteria, projectNameById]
  );

  // Filtered Open Tasks Grouped (Overdue, Today, Upcoming, Unscheduled)
  const filteredOpenGroups = useMemo(
    () => groupOpenTasksFromSnapshot(snapshot, filterCriteria, projectNameById),
    [snapshot, filterCriteria, projectNameById]
  );

  const openMatchingCount = useMemo(() => {
    const upcomingCount = filteredOpenGroups.upcoming.reduce(
      (sum, g) => sum + g.entries.length,
      0
    );
    return (
      filteredOpenGroups.overdue.length +
      filteredOpenGroups.today.length +
      upcomingCount +
      filteredOpenGroups.unscheduled.length
    );
  }, [filteredOpenGroups]);

  // Filtered Completed Grouped by Date
  const filteredCompletedGroups = useMemo(() => {
    const completed = tasks
      .filter((t) => !t.isArchived && t.status === 'completed')
      .filter((t) => filterTaskByToolbar(t, filterCriteria, projectNameById));
    return groupCompletedTasksByDate(completed, timezone, todayIso, profile.dateFormat);
  }, [tasks, filterCriteria, projectNameById, timezone, todayIso, profile.dateFormat]);

  // Filtered Archived Flat List
  const filteredArchivedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.isArchived)
        .filter((t) => filterTaskByToolbar(t, filterCriteria, projectNameById)),
    [tasks, filterCriteria, projectNameById]
  );

  // Contextual Project Breakdown for Right Column
  const projectBreakdown = useMemo(
    () =>
      calculateProjectBreakdown({
        tasks,
        projects,
        activeTab,
        snapshot,
      }),
    [tasks, projects, activeTab, snapshot]
  );

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || isSavingQuickAdd) return;

    const toUnscheduled = activeTab === 'inbox';
    const contextualProjectId =
      projectFilter !== 'all' && projectFilter !== 'unassigned' ? projectFilter : null;

    setIsSavingQuickAdd(true);
    setQuickError(null);
    setQuickFeedback(null);

    try {
      const created = await saveTask({
        title,
        description: '',
        projectId: contextualProjectId,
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

  const tabs: { key: TaskViewTab; label: string; count: number }[] = [
    { key: 'today', label: 'Today', count: snapshot.counts.todayTotal },
    { key: 'upcoming', label: 'Upcoming', count: snapshot.counts.upcoming },
    { key: 'inbox', label: 'Unscheduled', count: snapshot.counts.unscheduled },
    { key: 'all', label: 'Open Tasks', count: snapshot.counts.open },
    { key: 'completed', label: 'Completed', count: snapshot.counts.completedAll },
    { key: 'archived', label: 'Archived', count: snapshot.counts.archived },
  ];

  const pageSubtitle =
    activeTab === 'today'
      ? formattedDate
      : activeTab === 'upcoming'
        ? `${snapshot.counts.upcoming} upcoming scheduled ${snapshot.counts.upcoming === 1 ? 'task' : 'tasks'}`
        : activeTab === 'inbox'
          ? `${snapshot.counts.unscheduled} unscheduled ${snapshot.counts.unscheduled === 1 ? 'task' : 'tasks'} awaiting planning`
          : activeTab === 'completed'
            ? `${snapshot.counts.completedAll} completed ${snapshot.counts.completedAll === 1 ? 'task' : 'tasks'}`
            : activeTab === 'archived'
              ? `${snapshot.counts.archived} archived ${snapshot.counts.archived === 1 ? 'task' : 'tasks'} with preserved history`
              : `${snapshot.counts.open} open ${snapshot.counts.open === 1 ? 'task' : 'tasks'} across your workspace`;

  const visibleCountForFilteredNotice = useMemo(() => {
    if (activeTab === 'today') return filteredToday.totalMatching;
    if (activeTab === 'upcoming') {
      return filteredUpcomingGroups.reduce((sum, g) => sum + g.entries.length, 0);
    }
    if (activeTab === 'inbox') return filteredUnscheduledTasks.length;
    if (activeTab === 'all') return openMatchingCount;
    if (activeTab === 'completed') {
      return filteredCompletedGroups.reduce((sum, g) => sum + g.tasks.length, 0);
    }
    return filteredArchivedTasks.length;
  }, [
    activeTab,
    filteredToday.totalMatching,
    filteredUpcomingGroups,
    filteredUnscheduledTasks.length,
    openMatchingCount,
    filteredCompletedGroups,
    filteredArchivedTasks.length,
  ]);

  const showStatusSelect = activeTab === 'today' || activeTab === 'all';
  const showQuickAdd = activeTab === 'today' || activeTab === 'inbox';

  const renderFilterEmptyAction = () => {
    if (searchQuery.trim()) {
      return (
        <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
          Clear search
        </Button>
      );
    }
    if (hasActiveFilters) {
      return (
        <Button variant="secondary" size="sm" onClick={resetFilters}>
          Reset filters
        </Button>
      );
    }
    return undefined;
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Unified Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] sm:text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#101632]">
            My Tasks
          </h1>
          <p className="mt-1 text-sm text-[#52617D]">{pageSubtitle}</p>
        </div>

        {/* Single Desktop Primary Action CTA (<1024px lives in TopHeader) */}
        <div className="hidden lg:inline-flex shrink-0">
          <Button
            variant="primary"
            size="lg"
            onClick={() => openCreateTaskDrawer(activeTab === 'inbox' ? null : todayIso)}
            className="rounded-xl px-5 font-semibold"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span>{activeTab === 'inbox' ? 'Add unscheduled' : 'New task'}</span>
          </Button>
        </div>
      </header>

      {/* Retryable Data / Stale Feedback */}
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

      {/* 2. Clean Underlined Task-View Navigation */}
      <div
        className="flex items-center gap-1 overflow-x-auto border-b border-[#E6EBF3]"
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
              className={`relative inline-flex items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-[14px] transition-colors cursor-pointer border-b-2 -mb-px ${
                isSelected
                  ? 'border-[#2563EB] font-semibold text-[#101632]'
                  : 'border-transparent font-medium text-[#52617D] hover:text-[#101632]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums-strict ${
                  isSelected
                    ? 'bg-[#E8EEFC] text-[#2563EB]'
                    : 'bg-[#F1F5FA] text-[#52617D]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. Single Compact Search & Filter Toolbar */}
      <div className="rounded-2xl border border-[#E6EBF3] bg-white p-3.5 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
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
                if (e.key === 'Escape' && searchQuery) {
                  e.preventDefault();
                  setSearchQuery('');
                }
              }}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="h-10 w-full rounded-[10px] border border-[#E6EBF3] bg-[#F8FAFE] pl-9 pr-8 text-[13px] text-[#101632] placeholder:text-[#64748B] transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear task search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#52617D] hover:bg-[#E8EEFC] hover:text-[#101632] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className={`h-10 rounded-[10px] border px-3 text-[13px] font-medium focus:border-[#2563EB] focus:outline-none cursor-pointer ${
                projectFilter !== 'all'
                  ? 'border-[#2563EB] bg-[#EFF4FF] text-[#1D4ED8]'
                  : 'border-[#E6EBF3] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              <option value="all">All Projects</option>
              {projects
                .filter((p) => !p.isArchived)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              <option value="unassigned">No project</option>
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className={`h-10 rounded-[10px] border px-3 text-[13px] font-medium focus:border-[#2563EB] focus:outline-none cursor-pointer ${
                priorityFilter !== 'all'
                  ? 'border-[#2563EB] bg-[#EFF4FF] text-[#1D4ED8]'
                  : 'border-[#E6EBF3] bg-white text-[#334155] hover:border-[#CBD5E1]'
              }`}
            >
              <option value="all">All Priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>

            {showStatusSelect && (
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as TaskStatusFilter)}
                className={`h-10 rounded-[10px] border px-3 text-[13px] font-medium focus:border-[#2563EB] focus:outline-none cursor-pointer ${
                  statusFilter !== 'all'
                    ? 'border-[#2563EB] bg-[#EFF4FF] text-[#1D4ED8]'
                    : 'border-[#E6EBF3] bg-white text-[#334155] hover:border-[#CBD5E1]'
                }`}
              >
                <option value="all">All Statuses</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                {activeTab === 'today' && <option value="completed">Completed</option>}
                <option value="overdue">Overdue</option>
              </select>
            )}

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            )}
          </div>
        </div>

        {hasActiveFilters && !(isLoadingData && tasks.length === 0) && (
          <div className="mt-2.5 flex items-center justify-between border-t border-[#F1F5FA] pt-2 text-xs text-[#52617D]">
            <span className="tabular-nums-strict">
              Showing {visibleCountForFilteredNotice} matching{' '}
              {visibleCountForFilteredNotice === 1 ? 'task' : 'tasks'} in{' '}
              <strong className="font-medium text-[#101632]">
                {tabs.find((t) => t.key === activeTab)?.label}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Initial Loading State (prevent premature 0 counts / empty states) */}
      {isLoadingData && tasks.length === 0 ? (
        <div className="rounded-[18px] border border-[#E6EBF3] bg-white p-5 shadow-[var(--shadow-card)]">
          <LoadingSkeleton rows={6} label="Loading tasks..." />
        </div>
      ) : (
        /* 4. Asymmetric Desktop Split (72% / 28% at >=1280px; stacks cleanly below) */
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
          {/* Primary Task-List Column */}
          <div className="space-y-4 min-w-0">
            {/* Inline Quick-Capture Card on Today & Unscheduled */}
            {showQuickAdd && (
              <form
                onSubmit={handleQuickAdd}
                className="rounded-2xl border border-[#E6EBF3] bg-white p-3.5 shadow-[var(--shadow-card)]"
              >
                <div className="flex h-10.5 items-center gap-2.5 rounded-xl border border-[#E6EBF3] bg-[#F8FAFE] px-3 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
                  <Plus className="h-4 w-4 shrink-0 text-[#52617D]" aria-hidden="true" />
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (quickError) setQuickError(null);
                    }}
                    disabled={isSavingQuickAdd}
                    placeholder={
                      activeTab === 'inbox'
                        ? 'Capture an unscheduled task…'
                        : 'Add a task for today…'
                    }
                    aria-label={
                      activeTab === 'inbox'
                        ? 'Capture unscheduled task'
                        : 'Quick add task for today'
                    }
                    className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#101632] placeholder:text-[#64748B] focus:outline-none disabled:opacity-60"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!quickTitle.trim() || isSavingQuickAdd}
                    className="h-7.5 px-3 text-xs"
                  >
                    {isSavingQuickAdd && (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    )}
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
            )}

            {/* ======================= TAB: TODAY ======================= */}
            {activeTab === 'today' && (
              <>
                {filteredToday.totalMatching === 0 ? (
                  <EmptyState
                    icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No tasks scheduled for today'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to see today’s work.'
                          : 'Use the quick-add field above to capture a task for today.'
                    }
                    action={renderFilterEmptyAction()}
                  />
                ) : (
                  <div className="space-y-4">
                    {filteredToday.overdueEntries.length > 0 && (
                      <TaskGroupSection
                        title="Overdue"
                        count={filteredToday.overdueEntries.length}
                        tone="danger"
                        collapsed={Boolean(collapsedGroups['today:overdue'])}
                        onToggleCollapse={() => toggleGroup('today:overdue')}
                      >
                        {filteredToday.overdueEntries.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            project={task.projectId ? projectById.get(task.projectId) : undefined}
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge={priorityFilter !== 'all'}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}

                    {filteredToday.scheduledEntries.length > 0 && (
                      <TaskGroupSection
                        title="Scheduled"
                        count={filteredToday.scheduledEntries.length}
                        collapsed={Boolean(collapsedGroups['today:scheduled'])}
                        onToggleCollapse={() => toggleGroup('today:scheduled')}
                      >
                        {filteredToday.scheduledEntries.map((entry) => (
                          <TaskRow
                            key={entry.task.id}
                            task={entry.task}
                            project={
                              entry.task.projectId
                                ? projectById.get(entry.task.projectId)
                                : undefined
                            }
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            contextBlocks={entry.todayBlocks}
                            contextDurationMinutes={entry.todayDurationMinutes}
                            hasNoTimeSet={entry.hasNoTimeSet}
                            hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge={priorityFilter !== 'all'}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}

                    {filteredToday.untimedEntries.length > 0 && (
                      <TaskGroupSection
                        title="Untimed"
                        count={filteredToday.untimedEntries.length}
                        collapsed={Boolean(collapsedGroups['today:untimed'])}
                        onToggleCollapse={() => toggleGroup('today:untimed')}
                      >
                        {filteredToday.untimedEntries.map((entry) => (
                          <TaskRow
                            key={entry.task.id}
                            task={entry.task}
                            project={
                              entry.task.projectId
                                ? projectById.get(entry.task.projectId)
                                : undefined
                            }
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            contextBlocks={entry.todayBlocks}
                            contextDurationMinutes={entry.todayDurationMinutes}
                            hasNoTimeSet={entry.hasNoTimeSet}
                            hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge={priorityFilter !== 'all'}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}

                    {filteredToday.completedEntries.length > 0 && (
                      <TaskGroupSection
                        title="Completed"
                        count={filteredToday.completedEntries.length}
                        tone="muted"
                        collapsed={Boolean(collapsedGroups['today:completed'])}
                        onToggleCollapse={() => toggleGroup('today:completed')}
                      >
                        {filteredToday.completedEntries.map((entry) => (
                          <TaskRow
                            key={entry.task.id}
                            task={entry.task}
                            project={
                              entry.task.projectId
                                ? projectById.get(entry.task.projectId)
                                : undefined
                            }
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            contextBlocks={entry.todayBlocks}
                            contextDurationMinutes={entry.todayDurationMinutes}
                            hasNoTimeSet={entry.hasNoTimeSet}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}
                  </div>
                )}
              </>
            )}

            {/* ======================= TAB: UPCOMING ======================= */}
            {activeTab === 'upcoming' && (
              <>
                {filteredUpcomingGroups.length === 0 ? (
                  <EmptyState
                    icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No upcoming tasks'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to view upcoming tasks.'
                          : 'Schedule tasks for future dates to plan ahead.'
                    }
                    action={
                      renderFilterEmptyAction() ?? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openCreateTaskDrawer(tomorrowIso)}
                        >
                          Schedule future task
                        </Button>
                      )
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {filteredUpcomingGroups.map((group) => (
                      <TaskGroupSection
                        key={group.dateIso}
                        title={formatRelativeDateLabel(
                          group.dateIso,
                          todayIso,
                          profile.dateFormat
                        )}
                        count={group.entries.length}
                        summaryText={
                          group.totalPlannedMinutes > 0
                            ? `Planned ${formatDuration(group.totalPlannedMinutes * 60)}`
                            : undefined
                        }
                        collapsed={Boolean(collapsedGroups[`upcoming:${group.dateIso}`])}
                        onToggleCollapse={() => toggleGroup(`upcoming:${group.dateIso}`)}
                      >
                        {group.entries.map((entry) => (
                          <TaskRow
                            key={entry.task.id}
                            task={entry.task}
                            project={
                              entry.task.projectId
                                ? projectById.get(entry.task.projectId)
                                : undefined
                            }
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            contextBlocks={entry.nextDateBlocks}
                            contextDurationMinutes={entry.nextDateDurationMinutes}
                            hasNoTimeSet={entry.hasNoTimeSet}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge={priorityFilter !== 'all'}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ======================= TAB: UNSCHEDULED ======================= */}
            {activeTab === 'inbox' && (
              <>
                {filteredUnscheduledTasks.length === 0 ? (
                  <EmptyState
                    icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No unscheduled tasks'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to view unscheduled tasks.'
                          : 'Tasks without a date appear here until you schedule them.'
                    }
                    action={renderFilterEmptyAction()}
                  />
                ) : (
                  <TaskGroupSection
                    title="Unscheduled"
                    count={filteredUnscheduledTasks.length}
                    collapsed={Boolean(collapsedGroups['inbox:all'])}
                    onToggleCollapse={() => toggleGroup('inbox:all')}
                  >
                    {filteredUnscheduledTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        project={task.projectId ? projectById.get(task.projectId) : undefined}
                        timeEntries={timeEntries}
                        activeTimer={activeTimer}
                        nowMs={nowMs}
                        workspaceTodayIso={todayIso}
                        dateFormat={profile.dateFormat}
                        timeFormat={profile.timeFormat}
                        showPriorityBadge={priorityFilter !== 'all'}
                        onToggleComplete={toggleTaskCompletion}
                        onStartTimer={startTaskTimer}
                        onPauseTimer={pauseActiveTimer}
                        onResumeTimer={resumeActiveTimer}
                        onEditTask={openEditTaskDrawer}
                      />
                    ))}
                  </TaskGroupSection>
                )}
              </>
            )}

            {/* ======================= TAB: OPEN TASKS ======================= */}
            {activeTab === 'all' && (
              <>
                {openMatchingCount === 0 ? (
                  <EmptyState
                    icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No open tasks'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to see open tasks.'
                          : 'All workspace tasks are currently completed or archived.'
                    }
                    action={renderFilterEmptyAction()}
                  />
                ) : (
                  <div className="space-y-4">
                    {filteredOpenGroups.overdue.length > 0 && (
                      <TaskGroupSection
                        title="Overdue"
                        count={filteredOpenGroups.overdue.length}
                        tone="danger"
                        collapsed={Boolean(collapsedGroups['open:overdue'])}
                        onToggleCollapse={() => toggleGroup('open:overdue')}
                      >
                        {filteredOpenGroups.overdue.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            project={task.projectId ? projectById.get(task.projectId) : undefined}
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}

                    {filteredOpenGroups.today.length > 0 && (
                      <TaskGroupSection
                        title="Today"
                        count={filteredOpenGroups.today.length}
                        collapsed={Boolean(collapsedGroups['open:today'])}
                        onToggleCollapse={() => toggleGroup('open:today')}
                      >
                        {filteredOpenGroups.today.map((entry) => (
                          <TaskRow
                            key={entry.task.id}
                            task={entry.task}
                            project={
                              entry.task.projectId
                                ? projectById.get(entry.task.projectId)
                                : undefined
                            }
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            contextBlocks={entry.todayBlocks}
                            contextDurationMinutes={entry.todayDurationMinutes}
                            hasNoTimeSet={entry.hasNoTimeSet}
                            hasMissedEarlierBlock={entry.hasMissedEarlierBlock}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}

                    {filteredOpenGroups.upcoming.length > 0 && (
                      <TaskGroupSection
                        title="Upcoming"
                        count={filteredOpenGroups.upcoming.reduce(
                          (sum, g) => sum + g.entries.length,
                          0
                        )}
                        collapsed={Boolean(collapsedGroups['open:upcoming'])}
                        onToggleCollapse={() => toggleGroup('open:upcoming')}
                      >
                        {filteredOpenGroups.upcoming.flatMap((group) =>
                          group.entries.map((entry) => (
                            <TaskRow
                              key={entry.task.id}
                              task={entry.task}
                              project={
                                entry.task.projectId
                                  ? projectById.get(entry.task.projectId)
                                  : undefined
                              }
                              timeEntries={timeEntries}
                              activeTimer={activeTimer}
                              nowMs={nowMs}
                              contextBlocks={entry.nextDateBlocks}
                              contextDurationMinutes={entry.nextDateDurationMinutes}
                              hasNoTimeSet={entry.hasNoTimeSet}
                              workspaceTodayIso={todayIso}
                              dateFormat={profile.dateFormat}
                              timeFormat={profile.timeFormat}
                              showPriorityBadge
                              onToggleComplete={toggleTaskCompletion}
                              onStartTimer={startTaskTimer}
                              onPauseTimer={pauseActiveTimer}
                              onResumeTimer={resumeActiveTimer}
                              onEditTask={openEditTaskDrawer}
                            />
                          ))
                        )}
                      </TaskGroupSection>
                    )}

                    {filteredOpenGroups.unscheduled.length > 0 && (
                      <TaskGroupSection
                        title="Unscheduled"
                        count={filteredOpenGroups.unscheduled.length}
                        collapsed={Boolean(collapsedGroups['open:unscheduled'])}
                        onToggleCollapse={() => toggleGroup('open:unscheduled')}
                      >
                        {filteredOpenGroups.unscheduled.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            project={task.projectId ? projectById.get(task.projectId) : undefined}
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            showPriorityBadge
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    )}
                  </div>
                )}
              </>
            )}

            {/* ======================= TAB: COMPLETED ======================= */}
            {activeTab === 'completed' && (
              <>
                {filteredCompletedGroups.length === 0 ? (
                  <EmptyState
                    icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No completed tasks'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to view completed work.'
                          : 'Tasks you complete will appear here for review or reopening.'
                    }
                    action={renderFilterEmptyAction()}
                  />
                ) : (
                  <div className="space-y-4">
                    {filteredCompletedGroups.map((group) => (
                      <TaskGroupSection
                        key={group.key}
                        title={group.label}
                        count={group.tasks.length}
                        tone="muted"
                        collapsed={Boolean(collapsedGroups[`completed:${group.key}`])}
                        onToggleCollapse={() => toggleGroup(`completed:${group.key}`)}
                      >
                        {group.tasks.map((task) => (
                          <TaskRow
                            key={task.id}
                            task={task}
                            project={task.projectId ? projectById.get(task.projectId) : undefined}
                            timeEntries={timeEntries}
                            activeTimer={activeTimer}
                            nowMs={nowMs}
                            workspaceTodayIso={todayIso}
                            dateFormat={profile.dateFormat}
                            timeFormat={profile.timeFormat}
                            onToggleComplete={toggleTaskCompletion}
                            onStartTimer={startTaskTimer}
                            onPauseTimer={pauseActiveTimer}
                            onResumeTimer={resumeActiveTimer}
                            onEditTask={openEditTaskDrawer}
                          />
                        ))}
                      </TaskGroupSection>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ======================= TAB: ARCHIVED ======================= */}
            {activeTab === 'archived' && (
              <>
                {filteredArchivedTasks.length === 0 ? (
                  <EmptyState
                    icon={<Archive className="h-5 w-5" aria-hidden="true" />}
                    title={
                      searchQuery.trim()
                        ? 'No tasks match your search'
                        : hasActiveFilters
                          ? 'No tasks match these filters'
                          : 'No archived tasks'
                    }
                    description={
                      searchQuery.trim()
                        ? 'Try a different keyword or clear your search.'
                        : hasActiveFilters
                          ? 'Reset or adjust your filters to see archived tasks.'
                          : 'Archived tasks appear here with their historical work sessions preserved.'
                    }
                    action={renderFilterEmptyAction()}
                  />
                ) : (
                  <TaskGroupSection
                    title="Archived tasks"
                    count={filteredArchivedTasks.length}
                    tone="muted"
                  >
                    {filteredArchivedTasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        project={task.projectId ? projectById.get(task.projectId) : undefined}
                        timeEntries={timeEntries}
                        activeTimer={activeTimer}
                        nowMs={nowMs}
                        workspaceTodayIso={todayIso}
                        dateFormat={profile.dateFormat}
                        timeFormat={profile.timeFormat}
                        onToggleComplete={toggleTaskCompletion}
                        onStartTimer={startTaskTimer}
                        onPauseTimer={pauseActiveTimer}
                        onResumeTimer={resumeActiveTimer}
                        onEditTask={openEditTaskDrawer}
                      />
                    ))}
                  </TaskGroupSection>
                )}
              </>
            )}
          </div>

          {/* Subordinate Contextual Right Column */}
          <MyTasksSidebar
            activeTab={activeTab}
            todayCompleted={snapshot.counts.todayCompleted}
            todayTotal={snapshot.counts.todayTotal}
            overdueCount={snapshot.counts.overdue}
            statusFilter={statusFilter}
            onToggleOverdueFilter={() =>
              setStatusFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))
            }
            projectBreakdown={projectBreakdown}
            selectedProjectFilter={projectFilter}
            onSelectProjectFilter={setProjectFilter}
          />
        </div>
      )}
    </div>
  );
}
