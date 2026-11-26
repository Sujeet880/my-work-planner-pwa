import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Plus, Search, X } from 'lucide-react';

export interface DashboardHeaderProps {
  greeting: string;
  formattedDate: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onNewTask: () => void;
  unreadNotificationCount?: number;
}

export function DashboardHeader({
  greeting,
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
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1F2C] sm:text-3xl">
            {greeting}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#667085]">
            {formattedDate}
          </p>
        </div>

        {/* Toolbar Controls — single global New task on mobile lives in AppShell */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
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
            className={`relative flex h-10 items-center justify-center gap-1.5 rounded-xl border px-2.5 sm:px-3 transition-all ${
              hasUnread
                ? 'border-[#2F65F6]/30 bg-[#EDF2FE] text-[#2F65F6] hover:bg-[#DDE7FD]'
                : 'border-[#E4E7EC] bg-white text-[#667085] hover:bg-[#F8FAFD] hover:text-[#1A1F2C]'
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-semibold">Inbox</span>
            {hasUnread && (
              <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-[#2F65F6] px-1.5 text-[10px] font-bold text-white tabular-nums-strict">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </Link>

          <button
            ref={searchToggleRef}
            type="button"
            onClick={handleToggleSearch}
            aria-label={searchOpen ? 'Close task search' : 'Search tasks'}
            aria-expanded={searchOpen}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all cursor-pointer ${
              searchOpen || searchQuery
                ? 'border-[#2F65F6] bg-[#EDF2FE] text-[#2F65F6]'
                : 'border-[#E4E7EC] bg-white text-[#667085] hover:bg-[#F8FAFD] hover:text-[#1A1F2C]'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Desktop Primary Action Button */}
          <button
            type="button"
            onClick={onNewTask}
            aria-label="Create new task"
            className="hidden lg:inline-flex items-center gap-2 rounded-full bg-[#2F65F6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#2554DB] cursor-pointer active:scale-95"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            <span>New task</span>
          </button>
        </div>
      </header>

      {/* Expandable Inline Search Bar */}
      {searchOpen && (
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-xs">
          <div className="flex items-center gap-2 px-3">
            <Search className="h-4 w-4 text-[#667085] shrink-0" aria-hidden="true" />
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
              className="h-9 flex-1 bg-transparent text-sm text-[#1A1F2C] placeholder:text-[#98A2B3] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#667085] hover:bg-[#F0F2F5] hover:text-[#1A1F2C] cursor-pointer"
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
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F0F2F5] hover:text-[#1A1F2C] cursor-pointer"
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
