import React, { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  Home,
  Inbox,
  Layers,
  Pause,
  Play,
  Settings,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getWorkspaceTodayISO } from '../../services/dailyPlanning';
import { formatClockHHMMSS } from '../../lib/timeMath';
import { useDialogAccessibility } from '../../lib/dialogStack';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { TaskFormModal } from '../tasks/TaskFormModal';
import { DeleteTaskModal } from '../tasks/DeleteTaskModal';
import { ManualTimeEntryModal } from '../timer/ManualTimeEntryModal';
import { TimerConfirmationModals } from '../timer/TimerConfirmationModals';
import { Button } from '../ui/Button';
import { TopHeader } from './TopHeader';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  showUnread?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/projects', label: 'Projects', icon: Layers },
  { to: '/time-tracker', label: 'Time Tracker', icon: Timer },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
];

const COLLABORATION_NAV: NavItem[] = [
  { to: '/inbox', label: 'Client Inbox', icon: Inbox, showUnread: true },
  { to: '/portal', label: 'Client Portal', icon: ExternalLink },
];

const ALL_RAIL_ITEMS: NavItem[] = [...PRIMARY_NAV, ...COLLABORATION_NAV];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile: authProfile } = useAuth();
  const {
    profile,
    activeTimer,
    activeTask,
    activeElapsedSeconds,
    unreadClientActivityCount,
    pauseActiveTimer,
    resumeActiveTimer,
    stopAndSaveActiveTimer,
    toast,
    dismissToast,
  } = useWorkspace();

  const userDisplayName =
    profile?.fullName?.trim() ||
    authProfile?.fullName?.trim() ||
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split('@')[0] : 'Workspace');
  const userEmail = profile?.email || user?.email || undefined;
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' && user.user_metadata.avatar_url.trim()
      ? user.user_metadata.avatar_url
      : null;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useDialogAccessibility({
    isOpen: mobileMenuOpen,
    onClose: () => setMobileMenuOpen(false),
    containerRef: mobileDrawerRef,
    restoreFocusOnClose: true,
  });

  const todayIso = getWorkspaceTodayISO(profile.timezone);
  const isDashboardRoute = location.pathname === '/dashboard' || location.pathname === '/';

  const isItemActive = (to: string): boolean => {
    const path = location.pathname;
    if (to === '/dashboard') return path === '/dashboard' || path === '/';
    if (to === '/tasks') return path === '/tasks' || path.startsWith('/tasks/');
    if (to === '/projects') return path === '/projects' || path.startsWith('/projects/');
    if (to === '/inbox') return path === '/inbox' || path === '/client-inbox';
    if (to === '/time-tracker') return path === '/time-tracker' || path.startsWith('/time-tracker/');
    if (to === '/reports') return path === '/reports' || path.startsWith('/reports/');
    if (to === '/settings') return path === '/settings' || path.startsWith('/settings/');
    return path === to;
  };

  const renderNavItem = (item: NavItem, onNavigate?: () => void) => {
    const Icon = item.icon;
    const active = isItemActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={`group flex h-11 items-center justify-between rounded-[10px] px-3.5 text-[14px] transition-colors ${
          active
            ? 'bg-[#E8EEFC] font-semibold text-[#2563EB]'
            : 'font-medium text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon
            className={`h-[19px] w-[19px] shrink-0 stroke-[1.85] ${
              active ? 'text-[#2563EB]' : 'text-[#52617D] group-hover:text-[#101632]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate">{item.label}</span>
        </span>

        {item.showUnread && unreadClientActivityCount > 0 && (
          <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-[#E8EEFC] px-2 text-xs font-semibold text-[#2563EB] tabular-nums-strict">
            {unreadClientActivityCount > 99 ? '99+' : unreadClientActivityCount}
          </span>
        )}
      </Link>
    );
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-white">
      {/* Compact Brand Lockup */}
      <div className="flex h-16 items-center px-5 shrink-0">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2.5 rounded-lg focus:outline-none"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#2563EB] text-white">
            <Check className="h-[17px] w-[17px] stroke-[2.75]" aria-hidden="true" />
          </span>
          <span className="truncate text-[16px] font-bold tracking-tight text-[#101632]">
            My Work Planner
          </span>
        </Link>
      </div>

      {/* Navigation Destinations */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-1">
          {PRIMARY_NAV.map((item) => renderNavItem(item, onNavigate))}
        </div>

        <div className="my-3.5 mx-2 border-t border-[#E6EBF3]" />

        <div className="space-y-1">
          {COLLABORATION_NAV.map((item) => renderNavItem(item, onNavigate))}
        </div>
      </nav>

      {/* Sidebar Footer: Persistent desktop timer on secondary pages + Settings */}
      <div className="border-t border-[#E6EBF3] p-3 space-y-2.5 shrink-0">
        {activeTimer && activeTask && !onNavigate && !isDashboardRoute && (
          <div className="rounded-xl border border-[#DCE6FA] bg-[#EFF4FF] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2563EB]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span>{activeTimer.status === 'running' ? 'Running timer' : 'Paused timer'}</span>
              </span>
              <span className="text-xs font-semibold text-[#101632] tabular-nums-strict">
                {formatClockHHMMSS(activeElapsedSeconds)}
              </span>
            </div>
            <Link
              to={`/tasks/${activeTask.id}`}
              className="block truncate text-xs font-medium text-[#101632] hover:text-[#2563EB]"
            >
              {activeTask.title}
            </Link>
            <div className="flex items-center gap-1.5">
              {activeTimer.status === 'running' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={pauseActiveTimer}
                  aria-label="Pause sidebar timer"
                  className="flex-1 h-7 text-xs"
                >
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  <span>Pause</span>
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={resumeActiveTimer}
                  aria-label="Resume sidebar timer"
                  className="flex-1 h-7 text-xs"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </Button>
              )}
              <Button
                variant="destructive"
                size="sm"
                onClick={stopAndSaveActiveTimer}
                aria-label="Stop and save sidebar timer"
                className="h-7 px-2.5 text-xs"
              >
                <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                <span>Stop</span>
              </Button>
            </div>
          </div>
        )}

        <Link
          to="/settings"
          onClick={onNavigate}
          aria-current={isItemActive('/settings') ? 'page' : undefined}
          className={`flex h-11 items-center gap-3 rounded-[10px] px-3.5 text-[14px] transition-colors ${
            isItemActive('/settings')
              ? 'bg-[#E8EEFC] font-semibold text-[#2563EB]'
              : 'font-medium text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632]'
          }`}
        >
          <Settings className="h-[19px] w-[19px] shrink-0 stroke-[1.85]" aria-hidden="true" />
          <span>Settings</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FC] text-[#101632]">
      <OfflineIndicator />

      {/* Desktop Fixed Workspace Sidebar (>= 1024px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-[#E6EBF3] bg-white lg:flex lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Tablet Compact Icon Rail (768px - 1023px) */}
      <aside
        aria-label="Tablet navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center justify-between border-r border-[#E6EBF3] bg-white py-3.5 md:flex lg:hidden"
      >
        <div className="flex w-full flex-col items-center gap-1.5 px-2">
          <Link
            to="/dashboard"
            title="My Work Planner"
            aria-label="Dashboard"
            className="mb-2 flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#2563EB] text-white"
          >
            <Check className="h-4.5 w-4.5 stroke-[2.75]" aria-hidden="true" />
          </Link>

          {ALL_RAIL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={item.label}
                aria-label={
                  item.showUnread && unreadClientActivityCount > 0
                    ? `${item.label} (${unreadClientActivityCount} unread)`
                    : item.label
                }
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors ${
                  active
                    ? 'bg-[#E8EEFC] text-[#2563EB]'
                    : 'text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632]'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                {item.showUnread && unreadClientActivityCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#2563EB] ring-2 ring-white"
                  />
                )}
              </Link>
            );
          })}
        </div>

        <div className="flex w-full flex-col items-center border-t border-[#E6EBF3] px-2 pt-3">
          <Link
            to="/settings"
            title="Settings"
            aria-label="Settings"
            aria-current={isItemActive('/settings') ? 'page' : undefined}
            className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors ${
              isItemActive('/settings')
                ? 'bg-[#E8EEFC] text-[#2563EB]'
                : 'text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632]'
            }`}
          >
            <Settings className="h-[19px] w-[19px]" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Mobile Slide-over Drawer (< 768px) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden bg-[#101632]/40"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            ref={mobileDrawerRef}
            tabIndex={-1}
            className="relative flex h-full w-[264px] max-w-[82vw] flex-col border-r border-[#E6EBF3] bg-white shadow-[var(--shadow-modal)] focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3.5 flex h-9 w-9 items-center justify-center rounded-[10px] text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632] cursor-pointer"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Column Container: Shared Top Header + Main Content */}
      <div className="flex min-h-screen flex-col md:pl-16 lg:pl-[240px]">
        <TopHeader
          userDisplayName={userDisplayName}
          userEmail={userEmail}
          avatarUrl={avatarUrl}
          todayIso={todayIso}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main
          className={`mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 ${
            activeTimer ? 'pb-36 md:pb-10' : 'pb-24 md:pb-10'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile Sticky Compact Active Timer Bar (above Bottom Navigation) */}
      {activeTimer && activeTask && (
        <div className="fixed inset-x-0 bottom-nav-offset z-30 border-t border-[#DCE6FA] bg-white px-4 py-2.5 shadow-[0_-2px_10px_rgba(16,22,50,0.06)] md:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link to={`/tasks/${activeTask.id}`} className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span className="truncate text-xs font-medium text-[#101632]">
                  {activeTask.title}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#2563EB] tabular-nums-strict">
                {formatClockHHMMSS(activeElapsedSeconds)}
                <span className="ml-1.5 font-normal text-[#52617D]">
                  {activeTimer.status === 'running' ? 'Running' : 'Paused'}
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeTimer.status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseActiveTimer}
                  aria-label="Pause active timer"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E6EBF3] bg-white text-[#101632] cursor-pointer"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeActiveTimer}
                  aria-label="Resume active timer"
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#2563EB] text-white cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={stopAndSaveActiveTimer}
                aria-label="Stop and save active timer"
                className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6EBF3] bg-white pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {[
            { to: '/dashboard', label: 'Dashboard', icon: Home },
            { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
            { to: '/calendar', label: 'Calendar', icon: Calendar },
            { to: '/time-tracker', label: 'Timer', icon: Timer },
          ].map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#2563EB] font-semibold' : 'text-[#52617D] hover:text-[#101632]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Global Modals */}
      <TaskFormModal />
      <DeleteTaskModal />
      <ManualTimeEntryModal />
      <TimerConfirmationModals />

      {/* Accessible Grounded Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 md:bottom-5 sm:right-5 z-50 flex max-w-sm items-center gap-3 rounded-xl border border-[#E6EBF3] bg-white px-4 py-3 text-[13px] text-[#101632] shadow-[var(--shadow-elevated)]"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              toast.tone === 'success'
                ? 'bg-[#16A879]'
                : toast.tone === 'warning'
                  ? 'bg-[#92400E]'
                  : 'bg-[#2563EB]'
            }`}
          />
          <span className="flex-1 font-medium">{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
