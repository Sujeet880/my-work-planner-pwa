import React from 'react';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-8 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#475569]">
        {icon}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-[#64748B] leading-[18px]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
