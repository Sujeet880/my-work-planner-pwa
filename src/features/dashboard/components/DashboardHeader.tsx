import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Plus, Search, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface DashboardHeaderProps {
  formattedDate: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onNewTask: () => void;
  unreadNotificationCount?: number;
}

export function DashboardHeader({
  formattedDate,
  searchQuery,
  onSearchChange,
  onNewTask,
  unreadNotificationCount = 0,
}: DashboardHeaderProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleToggleSearch = () => {
    if (searchOpen) {
      onSearchChange('');
      setSearchOpen(false);
    } else {
      setSearchOpen(true);
    }
  };

  const hasUnread = unreadNotificationCount > 0;

  return (
    <div className="space-y-3">
      <header className="flex items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px] sm:leading-9">
            Today
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B]">
            {formattedDate}
          </p>
        </div>

        {/* Toolbar Controls — single global New task on mobile lives in AppShell */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/inbox"
            aria-label={
              hasUnread
                ? `Client Inbox (${unreadNotificationCount} unread)`
                : 'Client Inbox'
            }
            title={
              hasUnread
                ? `${unreadNotificationCount} unread client ${unreadNotificationCount === 1 ? 'message' : 'messages'}`
                : 'Open Client Inbox'
            }
            className={`inline-flex h-9.5 items-center justify-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-[13px] font-medium transition-colors ${
              hasUnread
                ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Inbox</span>
            {hasUnread && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#2563EB] px-1.5 text-[11px] font-semibold text-white tabular-nums-strict">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </Link>

          <button
            ref={searchToggleRef}
            type="button"
            onClick={handleToggleSearch}
            aria-label={searchOpen ? 'Close task search' : 'Search today tasks'}
            aria-expanded={searchOpen}
            className={`flex h-9.5 w-9.5 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              searchOpen || searchQuery
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Desktop Primary Action Button (mobile/tablet use AppShell header button) */}
          <div className="hidden lg:inline-flex">
            <Button
              variant="primary"
              onClick={onNewTask}
              aria-label="Create new task"
            >
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              <span>New task</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 shadow-[var(--shadow-card)] focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/15">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  onSearchChange('');
                  setSearchOpen(false);
                  searchToggleRef.current?.focus();
                }
              }}
              placeholder="Filter today and overdue tasks..."
              aria-label="Filter today and overdue tasks"
              className="h-8 flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-md px-2 py-1 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  searchToggleRef.current?.focus();
                }}
                aria-label="Close search"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
