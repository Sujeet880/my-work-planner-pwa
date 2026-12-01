import { Plus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export interface DashboardHeaderProps {
  greeting: string;
  formattedDate: string;
  onNewTask: () => void;
}

export function DashboardHeader({
  greeting,
  formattedDate,
  onNewTask,
}: DashboardHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {greeting && (
          <p className="text-[13px] sm:text-sm font-medium text-[#52617D]">
            {greeting}
          </p>
        )}
        <h1 className="mt-0.5 text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#101632] sm:text-[36px]">
          Today
        </h1>
        <p className="mt-1 text-sm text-[#52617D]">
          {formattedDate}
        </p>
      </div>

      {/* Single Desktop Primary CTA (Mobile & Tablet use TopHeader New task button) */}
      <div className="hidden lg:inline-flex shrink-0">
        <Button
          variant="primary"
          size="lg"
          onClick={onNewTask}
          aria-label="Create new task"
          className="rounded-xl px-5 font-semibold"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          <span>New task</span>
        </Button>
      </div>
    </header>
  );
}
