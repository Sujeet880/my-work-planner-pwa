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
  Menu,
  Pause,
  Play,
  Plus,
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
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { TaskFormModal } from '../tasks/TaskFormModal';
import { DeleteTaskModal } from '../tasks/DeleteTaskModal';
import { ManualTimeEntryModal } from '../timer/ManualTimeEntryModal';
import { TimerConfirmationModals } from '../timer/TimerConfirmationModals';
import { Button } from '../ui/Button';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  showUnread?: boolean;
}

const WORKSPACE_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/projects', label: 'Projects', icon: Layers },
];

const TRACKING_NAV: NavItem[] = [
  { to: '/time-tracker', label: 'Time Tracker', icon: Timer },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
];

const COLLABORATION_NAV: NavItem[] = [
  { to: '/inbox', label: 'Client Inbox', icon: Inbox, showUnread: true },
  { to: '/portal', label: 'Client Portal', icon: ExternalLink },
];

const ALL_RAIL_ITEMS: NavItem[] = [
  ...WORKSPACE_NAV,
  ...TRACKING_NAV,
  ...COLLABORATION_NAV,
];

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
    openCreateTaskDrawer,
    toast,
    dismissToast,
  } = useWorkspace();

  const userDisplayName =
    profile?.fullName?.trim() ||
    authProfile?.fullName?.trim() ||
    user?.user_metadata?.full_name ||
    (user?.email ? user.email.split('@')[0] : 'Workspace');
  const userInitial = (userDisplayName || 'W')[0].toUpperCase();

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

  const renderNavSection = (
    heading: string,
    items: NavItem[],
    onNavigate?: () => void
  ) => (
    <div key={heading} className="space-y-1">
      <div className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B]">
        {heading}
      </div>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isItemActive(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`group flex h-9 items-center justify-between rounded-lg px-2.5 text-[13px] transition-colors ${
              active
                ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                : 'font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#2563EB]' : 'text-[#64748B] group-hover:text-[#0F172A]'
                }`}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </span>

            {item.showUnread && unreadClientActivityCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#2563EB] px-1.5 text-[11px] font-semibold text-white tabular-nums-strict">
                {unreadClientActivityCount > 99 ? '99+' : unreadClientActivityCount}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      {/* Brand Lockup */}
      <div className="flex h-14 items-center gap-2.5 border-b border-[#E2E8F0] px-4 shrink-0">
        <Link
          to="/dashboard"
          onClick={onNavigate}
          className="flex items-center gap-2.5 min-w-0 rounded-md focus:outline-none"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-[#0F172A]">
            My Work Planner
          </span>
        </Link>
      </div>

      {/* Grouped Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {renderNavSection('Workspace', WORKSPACE_NAV, onNavigate)}
        {renderNavSection('Tracking', TRACKING_NAV, onNavigate)}
        {renderNavSection('Collaboration', COLLABORATION_NAV, onNavigate)}
      </nav>

      {/* Bottom: Persistent Desktop Active Timer + Account */}
      <div className="border-t border-[#E2E8F0] p-3 space-y-2.5 shrink-0">
        {activeTimer && activeTask && !onNavigate && (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1D4ED8]">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span>{activeTimer.status === 'running' ? 'Running timer' : 'Paused timer'}</span>
              </span>
              <span className="text-xs font-semibold text-[#0F172A] tabular-nums-strict">
                {formatClockHHMMSS(activeElapsedSeconds)}
              </span>
            </div>
            <Link
              to={`/tasks/${activeTask.id}`}
              className="block truncate text-xs font-medium text-[#0F172A] hover:text-[#2563EB]"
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

        <PWAInstallButton />

        <div className="space-y-1">
          <div className="px-2.5 text-[11px] font-medium text-[#64748B]">Account</div>
          <Link
            to="/settings"
            onClick={onNavigate}
            aria-current={isItemActive('/settings') ? 'page' : undefined}
            className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors ${
              isItemActive('/settings')
                ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                : 'font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Settings</span>
          </Link>

          <Link
            to="/settings"
            onClick={onNavigate}
            title={user?.email || userDisplayName}
            aria-label={`Account settings for ${userDisplayName}`}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-[#F1F5F9] transition-colors"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8]">
              {userInitial}
            </span>
            <span className="truncate text-[13px] font-medium text-[#0F172A]">
              {userDisplayName}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <OfflineIndicator />

      {/* Desktop Fixed Workspace Sidebar (>= 1024px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] border-r border-[#E2E8F0] bg-white lg:flex lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Tablet Compact Icon Rail (768px - 1023px) */}
      <aside
        aria-label="Tablet navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center justify-between border-r border-[#E2E8F0] bg-white py-3 md:flex lg:hidden"
      >
        <div className="flex flex-col items-center gap-2 w-full px-2">
          <Link
            to="/dashboard"
            title="My Work Planner"
            aria-label="Dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white mb-2"
          >
            <Check className="h-4.5 w-4.5 stroke-[2.5]" aria-hidden="true" />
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
                className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                {item.showUnread && unreadClientActivityCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#2563EB] ring-2 ring-white"
                  />
                )}
              </Link>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-2 w-full px-2 border-t border-[#E2E8F0] pt-3">
          <Link
            to="/settings"
            title="Settings"
            aria-label="Settings"
            aria-current={isItemActive('/settings') ? 'page' : undefined}
            className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              isItemActive('/settings')
                ? 'bg-[#EFF6FF] text-[#2563EB]'
                : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            <Settings className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
        </div>
      </aside>

      {/* Mobile & Tablet Top Bar (< 1024px) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 md:pl-20 lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer md:hidden"
          >
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#2563EB] text-white md:hidden">
              <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-semibold text-[#0F172A]">
              My Work Planner
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Tablet Persistent Active Timer Pill (768px - 1023px) */}
          {activeTimer && activeTask && (
            <div className="hidden md:flex lg:hidden items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] pl-2.5 pr-1.5 py-1">
              <Link
                to={`/tasks/${activeTask.id}`}
                className="flex items-center gap-1.5 min-w-0 max-w-[160px]"
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span className="truncate text-xs font-medium text-[#0F172A]">
                  {activeTask.title}
                </span>
              </Link>
              <span className="text-xs font-semibold text-[#1D4ED8] tabular-nums-strict whitespace-nowrap">
                {formatClockHHMMSS(activeElapsedSeconds)}
              </span>
              {activeTimer.status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseActiveTimer}
                  aria-label="Pause active timer"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeActiveTimer}
                  aria-label="Resume active timer"
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={stopAndSaveActiveTimer}
                aria-label="Stop and save active timer"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA] cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              </button>
            </div>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={() => openCreateTaskDrawer(todayIso)}
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.25]" aria-hidden="true" />
            <span>New task</span>
          </Button>
        </div>
      </header>

      {/* Mobile Slide-over Drawer (< 768px) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden bg-[#0F172A]/45"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            ref={mobileDrawerRef}
            tabIndex={-1}
            className="relative flex h-full w-[264px] max-w-[82vw] flex-col border-r border-[#E2E8F0] bg-white shadow-[var(--shadow-modal)] focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <X className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="flex min-h-screen flex-col md:pl-16 lg:pl-[232px]">
        <main
          className={`mx-auto w-full max-w-[1320px] flex-1 p-4 md:p-6 lg:px-8 lg:py-7 ${
            activeTimer ? 'pb-36 md:pb-8' : 'pb-24 md:pb-8'
          }`}
        >
          {children}
        </main>
      </div>

      {/* Mobile Sticky Compact Active Timer Bar (above Bottom Navigation) */}
      {activeTimer && activeTask && (
        <div className="fixed inset-x-0 bottom-nav-offset z-30 border-t border-[#BFDBFE] bg-white px-4 py-2.5 shadow-[0_-2px_8px_rgba(15,23,42,0.06)] md:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link to={`/tasks/${activeTask.id}`} className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span className="truncate text-xs font-medium text-[#0F172A]">
                  {activeTask.title}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#1D4ED8] tabular-nums-strict">
                {formatClockHHMMSS(activeElapsedSeconds)}
                <span className="ml-1.5 font-normal text-[#64748B]">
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
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] cursor-pointer"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeActiveTimer}
                  aria-label="Resume active timer"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={stopAndSaveActiveTimer}
                aria-label="Stop and save active timer"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {[
            { to: '/dashboard', label: 'Dashboard', icon: Home },
            { to: '/calendar', label: 'Calendar', icon: Calendar },
            { to: '/tasks', label: 'Tasks', icon: CheckSquare },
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
                  active ? 'text-[#2563EB] font-semibold' : 'text-[#64748B] hover:text-[#0F172A]'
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
          className="fixed right-4 bottom-20 md:bottom-5 sm:right-5 z-50 flex max-w-sm items-center gap-3 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-[13px] text-[#0F172A] shadow-[var(--shadow-elevated)]"
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              toast.tone === 'success'
                ? 'bg-[#15803D]'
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
            className="flex h-6 w-6 items-center justify-center rounded text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
