import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Download, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export interface ProfileDropdownProps {
  userDisplayName: string;
  userEmail?: string;
  avatarUrl?: string | null;
}

export function ProfileDropdown({
  userDisplayName,
  userEmail,
  avatarUrl,
}: ProfileDropdownProps) {
  const { signOut } = useAuth();
  const { canInstall, isInstalled, install } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const initials = (userDisplayName || userEmail || 'W')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'W';

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(
          menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const activeIndex = items.findIndex((item) => item === document.activeElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIndex =
          activeIndex === -1
            ? delta > 0
              ? 0
              : items.length - 1
            : (activeIndex + delta + items.length) % items.length;
        items[nextIndex]?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const showInstallOption = canInstall && !isInstalled;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Account menu for ${userDisplayName}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex h-10 items-center gap-2 rounded-xl border px-1.5 sm:pr-2.5 transition-colors cursor-pointer ${
          open
            ? 'border-[#2563EB] bg-[#EFF4FF]'
            : 'border-[#E6EBF3] bg-white hover:bg-[#F5F7FC]'
        }`}
      >
        {avatarUrl && !avatarLoadError ? (
          <img
            src={avatarUrl}
            alt=""
            onError={() => setAvatarLoadError(true)}
            className="h-7 w-7 rounded-full object-cover shrink-0"
          />
        ) : (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8EEFC] text-xs font-semibold text-[#2563EB]">
            {initials}
          </span>
        )}
        <ChevronDown
          className={`hidden sm:block h-3.5 w-3.5 text-[#52617D] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Account actions"
          className="absolute right-0 top-full z-40 mt-2 w-64 origin-top-right rounded-2xl border border-[#E6EBF3] bg-white py-2 shadow-[var(--shadow-elevated)]"
        >
          <div className="border-b border-[#E6EBF3] px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-[#101632]">
                {userDisplayName}
              </p>
              <span className="rounded-md bg-[#EFF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#2563EB]">
                Owner
              </span>
            </div>
            {userEmail && (
              <p className="mt-0.5 truncate text-xs text-[#52617D]">{userEmail}</p>
            )}
          </div>

          <div className="py-1.5">
            <Link
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-[#334155] hover:bg-[#F5F7FC] hover:text-[#101632] focus:bg-[#F5F7FC] focus:outline-none"
            >
              <Settings className="h-4 w-4 text-[#52617D]" aria-hidden="true" />
              <span>Settings</span>
            </Link>

            {showInstallOption && (
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setOpen(false);
                  await install();
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-[#334155] hover:bg-[#F5F7FC] hover:text-[#101632] focus:bg-[#F5F7FC] focus:outline-none cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                <span>Install App</span>
              </button>
            )}
          </div>

          <div className="border-t border-[#E6EBF3] pt-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                await signOut();
              }}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 focus:bg-[#FEE2E2]/50 focus:outline-none cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
