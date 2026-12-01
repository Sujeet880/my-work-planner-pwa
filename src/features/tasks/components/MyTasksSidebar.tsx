import { AlertTriangle, X } from 'lucide-react';
import type { TaskViewTab } from '../../../types/models';
import type { ProjectBreakdownItem, TaskStatusFilter } from '../myTasksSelectors';

export interface MyTasksSidebarProps {
  activeTab: TaskViewTab;
  todayCompleted: number;
  todayTotal: number;
  overdueCount: number;
  statusFilter: TaskStatusFilter;
  onToggleOverdueFilter: () => void;
  projectBreakdown: ProjectBreakdownItem[];
  selectedProjectFilter: string;
  onSelectProjectFilter: (projectId: string) => void;
}

export function MyTasksSidebar({
  activeTab,
  todayCompleted,
  todayTotal,
  overdueCount,
  statusFilter,
  onToggleOverdueFilter,
  projectBreakdown,
  selectedProjectFilter,
  onSelectProjectFilter,
}: MyTasksSidebarProps) {
  const showProgress =
    activeTab !== 'completed' && activeTab !== 'archived' && todayTotal > 0;
  const showAttention =
    overdueCount > 0 &&
    (activeTab === 'today' || activeTab === 'all');
  const showProjects = projectBreakdown.length > 0;

  if (!showProgress && !showAttention && !showProjects) {
    return null;
  }

  const todayPct = todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : 0;
  const isOverdueActive = statusFilter === 'overdue';

  return (
    <aside aria-label="Task summary" className="space-y-4">
      {/* 1. Compact Single-Visualization Progress Summary */}
      {showProgress && (
        <section className="rounded-[18px] border border-[#E6EBF3] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#101632]">Today&apos;s Progress</h2>
            <span className="text-[13px] font-semibold text-[#2563EB] tabular-nums-strict">
              {todayPct}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={todayPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Today's task progress"
            className="h-2 w-full overflow-hidden rounded-full bg-[#E8EEFC]"
          >
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
              style={{ width: `${todayPct}%` }}
            />
          </div>

          <p className="text-xs text-[#52617D] tabular-nums-strict">
            {todayCompleted} of {todayTotal} {todayTotal === 1 ? 'task' : 'tasks'} completed today
          </p>
        </section>
      )}

      {/* 2. Distinct Attention Filter (Only Overdue — never duplicates tabs) */}
      {showAttention && (
        <section className="rounded-[18px] border border-[#E6EBF3] bg-white p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-[#101632]">Needs attention</h2>
            {isOverdueActive && (
              <button
                type="button"
                onClick={onToggleOverdueFilter}
                className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleOverdueFilter}
            aria-pressed={isOverdueActive}
            className={`mt-2.5 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${
              isOverdueActive
                ? 'bg-[#FEE2E2] text-[#991B1B]'
                : 'bg-[#FEF2F2]/70 text-[#B91C1C] hover:bg-[#FEE2E2]/80'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Overdue tasks</span>
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#B91C1C] tabular-nums-strict">
              {overdueCount}
            </span>
          </button>
        </section>
      )}

      {/* 3. Contextual Tasks by Project */}
      {showProjects && (
        <section className="rounded-[18px] border border-[#E6EBF3] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#101632]">Tasks by Project</h2>
            {selectedProjectFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectProjectFilter('all')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <ul className="space-y-1">
            {projectBreakdown.map((item) => {
              const selected = selectedProjectFilter === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectProjectFilter(selected ? 'all' : item.id)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EFF4FF] font-semibold text-[#2563EB]'
                        : 'font-medium text-[#334155] hover:bg-[#F5F7FC] hover:text-[#101632]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs tabular-nums-strict ${
                        selected
                          ? 'bg-white text-[#2563EB] font-semibold'
                          : 'text-[#52617D]'
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}
