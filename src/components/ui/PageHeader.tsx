import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backTo?: { to: string; label: string };
  actions?: React.ReactNode;
}

/**
 * Unified workspace page header enforcing consistent heading scale,
 * restrained metadata, and a clean right-aligned primary action slot.
 */
export function PageHeader({ title, subtitle, backTo, actions }: PageHeaderProps) {
  return (
    <div className="space-y-2">
      {backTo && (
        <Link
          to={backTo.to}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-[#475569] hover:text-[#2563EB] transition-colors"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backTo.label}</span>
        </Link>
      )}
      <header className="flex items-start justify-between gap-4 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-[28px] sm:leading-9">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-[13px] font-normal text-[#64748B] leading-[18px]">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        )}
      </header>
    </div>
  );
}
