import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Menu,
  Pause,
  Play,
  Plus,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatClockHHMMSS } from '../../lib/timeMath';
import { Button } from '../ui/Button';
import { ProfileDropdown } from './ProfileDropdown';

export interface TopHeaderProps {
  userDisplayName: string;
  userEmail?: string;
  avatarUrl?: string | null;
  todayIso: string;
  onOpenMobileMenu: () => void;
}

export function TopHeader({
  userDisplayName,
  userEmail,
  avatarUrl,
  todayIso,
  onOpenMobileMenu,
}: TopHeaderProps) {
  const {
    tasks,
    projects,
    unreadClientActivityCount,
    activeTimer,
    activeTask,
    activeElapsedSeconds,
    pauseActiveTimer,
    resumeActiveTimer,
    stopAndSaveActiveTimer,
    openCreateTaskDrawer,
  } = useWorkspace();

  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [resultsOpen, setResultsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchPanelRef = useRef<HTMLDivElement>(null);

  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || ''),
    []
  );

  // Real Cmd/Ctrl + K keyboard shortcut focusing Search tasks
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileSearchOpen(true);
          requestAnimationFrame(() => mobileInputRef.current?.focus());
        } else {
          desktopInputRef.current?.focus();
        }
        setResultsOpen(true);
      }
    };
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Outside click closes search results popover
  useEffect(() => {
    if (!resultsOpen && !mobileSearchOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inDesktop = searchContainerRef.current?.contains(target);
      const inMobile = mobileSearchPanelRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setResultsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [resultsOpen, mobileSearchOpen]);

  const matchingTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const projectMap = new Map(projects.map((p) => [p.id, p]));
    return tasks
      .filter((t) => {
        if (t.isArchived) return false;
        const projName = t.projectId ? projectMap.get(t.projectId)?.name?.toLowerCase() || '' : '';
        return (
          t.title.toLowerCase().includes(q) ||
          (t.description || '').toLowerCase().includes(q) ||
          projName.includes(q)
        );
      })
      .slice(0, 7);
  }, [tasks, projects, searchQuery]);

  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const navigateToTask = (taskId: string) => {
    setResultsOpen(false);
    setMobileSearchOpen(false);
    setHighlightedIndex(-1);
    navigate(`/tasks/${taskId}`);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (searchQuery) {
        setSearchQuery('');
        setHighlightedIndex(-1);
      } else {
        setResultsOpen(false);
        setMobileSearchOpen(false);
        e.currentTarget.blur();
      }
      return;
    }

    if (!matchingTasks.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setResultsOpen(true);
      setHighlightedIndex((prev) => (prev + 1) % matchingTasks.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setResultsOpen(true);
      setHighlightedIndex((prev) => (prev <= 0 ? matchingTasks.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIndex >= 0 && matchingTasks[highlightedIndex]) {
      e.preventDefault();
      navigateToTask(matchingTasks[highlightedIndex].id);
    }
  };

  const hasUnread = unreadClientActivityCount > 0;
  const showResultsPopover = resultsOpen && searchQuery.trim().length > 0;

  const renderSearchResults = () => (
    <div
      role="listbox"
      aria-label="Matching tasks"
      className="mt-2 overflow-hidden rounded-2xl border border-[#E6EBF3] bg-white shadow-[var(--shadow-elevated)]"
    >
      {matchingTasks.length > 0 ? (
        <div className="divide-y divide-[#F1F5FA] max-h-80 overflow-y-auto">
          {matchingTasks.map((task, idx) => {
            const proj = task.projectId ? projectById.get(task.projectId) : undefined;
            const isHighlighted = idx === highlightedIndex;
            const isDone = task.status === 'completed';
            return (
              <button
                key={task.id}
                type="button"
                role="option"
                aria-selected={isHighlighted}
                onClick={() => navigateToTask(task.id)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                  isHighlighted ? 'bg-[#EFF4FF]' : 'hover:bg-[#F5F7FC]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A879]" aria-hidden="true" />
                  ) : (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: proj?.color || '#CBD5E1' }}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-medium ${
                        isDone ? 'text-[#52617D] line-through' : 'text-[#101632]'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#64748B]">
                      {proj && <span className="truncate">{proj.name}</span>}
                      {task.scheduledDate && (
                        <span className="inline-flex items-center gap-1 tabular-nums-strict">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          {task.scheduledDate === todayIso ? 'Today' : task.scheduledDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="px-4 py-5 text-center text-xs text-[#52617D]">
          No tasks match &ldquo;{searchQuery.trim()}&rdquo;
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#E6EBF3] bg-[#F8FAFE] px-4 py-2 text-xs">
        <Link
          to="/tasks"
          onClick={() => {
            setResultsOpen(false);
            setMobileSearchOpen(false);
          }}
          className="font-medium text-[#2563EB] hover:underline"
        >
          View all in My Tasks →
        </Link>
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            setResultsOpen(false);
            setHighlightedIndex(-1);
          }}
          className="font-medium text-[#52617D] hover:text-[#101632] cursor-pointer"
        >
          Clear
        </button>
      </div>
    </div>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6EBF3] bg-white">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Left: Mobile drawer toggle + Tablet timer pill */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] border border-[#E6EBF3] bg-white text-[#101632] hover:bg-[#F5F7FC] cursor-pointer md:hidden"
          >
            <Menu className="h-[19px] w-[19px]" aria-hidden="true" />
          </button>

          <Link
            to="/dashboard"
            className="flex items-center gap-2 min-w-0 md:hidden rounded-lg focus:outline-none"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span className="hidden min-[440px]:inline truncate text-sm font-bold tracking-tight text-[#101632]">
              My Work Planner
            </span>
          </Link>

          {/* Tablet Persistent Active Timer Pill (768px - 1023px) */}
          {activeTimer && activeTask && (
            <div className="hidden md:flex lg:hidden items-center gap-2 rounded-xl border border-[#DCE6FA] bg-[#EFF4FF] pl-2.5 pr-1.5 py-1">
              <Link
                to={`/tasks/${activeTask.id}`}
                className="flex items-center gap-1.5 min-w-0 max-w-[150px]"
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    activeTimer.status === 'running' ? 'bg-[#2563EB] animate-pulse' : 'bg-[#92400E]'
                  }`}
                />
                <span className="truncate text-xs font-medium text-[#101632]">
                  {activeTask.title}
                </span>
              </Link>
              <span className="text-xs font-semibold text-[#2563EB] tabular-nums-strict whitespace-nowrap">
                {formatClockHHMMSS(activeElapsedSeconds)}
              </span>
              {activeTimer.status === 'running' ? (
                <button
                  type="button"
                  onClick={pauseActiveTimer}
                  aria-label="Pause active timer"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E6EBF3] bg-white text-[#101632] hover:bg-[#F5F7FC] cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resumeActiveTimer}
                  aria-label="Resume active timer"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={stopAndSaveActiveTimer}
                aria-label="Stop and save active timer"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA] cursor-pointer"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Right: Search tasks + Single <1024px New task CTA + Unread Activity + Single Profile Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Tablet / Desktop Task Search Input */}
          <div ref={searchContainerRef} className="relative hidden md:block">
            <div className="flex h-10 w-56 lg:w-72 items-center gap-2 rounded-xl border border-[#E6EBF3] bg-[#F5F7FC] px-3 transition-colors focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
              <Search className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                ref={desktopInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setResultsOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setResultsOpen(true);
                  setHighlightedIndex(-1);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-[#101632] placeholder:text-[#64748B] focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setHighlightedIndex(-1);
                    desktopInputRef.current?.focus();
                  }}
                  aria-label="Clear task search"
                  className="flex h-5 w-5 items-center justify-center rounded text-[#64748B] hover:bg-[#E6EBF3] hover:text-[#101632] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden lg:inline-flex items-center rounded-md border border-[#E6EBF3] bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                  {isMac ? '⌘K' : 'Ctrl K'}
                </kbd>
              )}
            </div>

            {showResultsPopover && (
              <div className="absolute right-0 top-full z-40 w-80 sm:w-96">
                {renderSearchResults()}
              </div>
            )}
          </div>

          {/* Mobile Search Toggle (< 768px) */}
          <button
            type="button"
            onClick={() => {
              const next = !mobileSearchOpen;
              setMobileSearchOpen(next);
              setResultsOpen(next);
              if (next) {
                requestAnimationFrame(() => mobileInputRef.current?.focus());
              }
            }}
            aria-label={mobileSearchOpen ? 'Close task search' : 'Search tasks'}
            aria-expanded={mobileSearchOpen}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer md:hidden ${
              mobileSearchOpen || searchQuery
                ? 'border-[#2563EB] bg-[#EFF4FF] text-[#2563EB]'
                : 'border-[#E6EBF3] bg-white text-[#52617D] hover:bg-[#F5F7FC]'
            }`}
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          {/* Single Mobile & Tablet New Task Action (< 1024px) */}
          <div className="lg:hidden">
            <Button
              variant="primary"
              size="sm"
              onClick={() => openCreateTaskDrawer(todayIso)}
              className="h-9.5 px-3 sm:px-3.5"
            >
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              <span>New task</span>
            </Button>
          </div>

          {/* Unread Client Activity Shortcut */}
          <Link
            to="/inbox"
            aria-label={
              hasUnread
                ? `Client Inbox (${unreadClientActivityCount} unread)`
                : 'Client Inbox'
            }
            title={
              hasUnread
                ? `${unreadClientActivityCount} unread client ${unreadClientActivityCount === 1 ? 'message' : 'messages'}`
                : 'Client Inbox'
            }
            className={`relative flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
              hasUnread
                ? 'border-[#DCE6FA] bg-[#EFF4FF] text-[#2563EB] hover:bg-[#E8EEFC]'
                : 'border-[#E6EBF3] bg-white text-[#52617D] hover:bg-[#F5F7FC] hover:text-[#101632]'
            }`}
          >
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            {hasUnread && (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-semibold text-white ring-2 ring-white tabular-nums-strict"
              >
                {unreadClientActivityCount > 99 ? '99+' : unreadClientActivityCount}
              </span>
            )}
          </Link>

          {/* Single Top-Right Profile Avatar & Dropdown */}
          <ProfileDropdown
            userDisplayName={userDisplayName}
            userEmail={userEmail}
            avatarUrl={avatarUrl}
          />
        </div>
      </div>

      {/* Expandable Mobile Task Search Panel (< 768px) */}
      {mobileSearchOpen && (
        <div
          ref={mobileSearchPanelRef}
          className="border-t border-[#E6EBF3] bg-white px-3 py-2.5 md:hidden"
        >
          <div className="flex h-10 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F5F7FC] px-3 focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563EB]/15">
            <Search className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
            <input
              ref={mobileInputRef}
              type="search"
              value={searchQuery}
              onFocus={() => setResultsOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setResultsOpen(true);
                setHighlightedIndex(-1);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#101632] placeholder:text-[#64748B] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  mobileInputRef.current?.focus();
                }}
                aria-label="Clear task search"
                className="rounded px-1.5 py-0.5 text-xs font-medium text-[#52617D]"
              >
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setResultsOpen(false);
                }}
                aria-label="Close search"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#64748B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {showResultsPopover && renderSearchResults()}
        </div>
      )}
    </header>
  );
}
