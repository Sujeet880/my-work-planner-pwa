import { useState } from 'react';
import { CheckCircle2, FolderKanban, Inbox } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, Input, Select, Textarea } from '../../components/ui/Field';
import {
  CalendarSyncBadge,
  ClientProjectStatusBadge,
  ClientVisibilityBadge,
  EntryTypeBadge,
  PriorityBadge,
  StatusBadge,
} from '../../components/ui/Badges';
import { EmptyState } from '../../components/ui/EmptyState';
import { MetricCard } from '../../components/ui/MetricCard';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { ErrorState, LoadingSkeleton, StaleDataBanner } from '../../components/ui/StateViews';

/**
 * Development-only design system preview gallery gated by import.meta.env.DEV.
 */
export function DesignSystemPreviewPage() {
  const [sampleModalOpen, setSampleModalOpen] = useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Design System"
        subtitle="Development-only reference for My Work Planner semantic tokens, typography, and core primitives."
        backTo={{ to: '/dashboard', label: 'Back to Dashboard' }}
        actions={
          <Button variant="primary" onClick={() => setSampleModalOpen(true)}>
            Open sample dialog
          </Button>
        }
      />

      {/* Palette Tokens */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A]">Color tokens</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { name: 'Primary', hex: '#2563EB', darkText: false },
            { name: 'Primary hover', hex: '#1D4ED8', darkText: false },
            { name: 'Canvas', hex: '#F8FAFC', darkText: true },
            { name: 'Surface subtle', hex: '#F1F5F9', darkText: true },
            { name: 'Border', hex: '#E2E8F0', darkText: true },
            { name: 'Text primary', hex: '#0F172A', darkText: false },
            { name: 'Text secondary', hex: '#475569', darkText: false },
            { name: 'Text muted', hex: '#64748B', darkText: false },
            { name: 'Success', hex: '#15803D', darkText: false },
            { name: 'Warning', hex: '#92400E', darkText: false },
            { name: 'Danger', hex: '#B91C1C', darkText: false },
            { name: 'Info surface', hex: '#DBEAFE', darkText: true },
          ].map((c) => (
            <div key={c.name} className="rounded-lg border border-[#E2E8F0] overflow-hidden">
              <div
                className="h-10 px-2.5 flex items-center text-[11px] font-medium"
                style={{
                  backgroundColor: c.hex,
                  color: c.darkText ? '#0F172A' : '#FFFFFF',
                }}
              >
                {c.hex}
              </div>
              <div className="bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A]">
                {c.name}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Buttons */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A]">Button variants & sizes</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="primary">Create task</Button>
          <Button variant="secondary">Save changes</Button>
          <Button variant="outline">Export report</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="destructive">Move to archive</Button>
          <Button variant="success">Completed</Button>
          <Button variant="primary" loading>
            Saving...
          </Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
        </div>
      </section>

      {/* Form Controls & Badges */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Form fields</h2>
          <FieldWrapper id="ds-title" label="Task title" required>
            <Input id="ds-title" placeholder="Draft sprint plan" />
          </FieldWrapper>
          <FieldWrapper
            id="ds-error"
            label="Duration"
            error="Planned duration must be greater than zero."
          >
            <Input id="ds-error" hasError defaultValue="0" />
          </FieldWrapper>
          <FieldWrapper id="ds-project" label="Project">
            <Select id="ds-project" defaultValue="p1">
              <option value="p1">Client Redesign</option>
              <option value="p2">Mobile App QA</option>
            </Select>
          </FieldWrapper>
          <FieldWrapper id="ds-notes" label="Notes">
            <Textarea id="ds-notes" placeholder="Context or deliverables..." />
          </FieldWrapper>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Status & semantic badges</h2>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status="todo" />
            <StatusBadge status="in_progress" />
            <StatusBadge status="completed" />
            <StatusBadge status="todo" isOverdue />
            <StatusBadge status="in_progress" timerState="running" />
            <StatusBadge status="in_progress" timerState="paused" />
          </div>
          <div className="flex flex-wrap gap-2">
            <PriorityBadge priority="high" />
            <PriorityBadge priority="medium" />
            <PriorityBadge priority="low" />
            <ClientVisibilityBadge clientVisible />
            <ClientVisibilityBadge clientVisible={false} />
          </div>
          <div className="flex flex-wrap gap-2">
            <EntryTypeBadge type="timer" />
            <EntryTypeBadge type="manual" />
            <CalendarSyncBadge status="synced" />
            <CalendarSyncBadge status="pending" />
            <CalendarSyncBadge status="failed" />
            <CalendarSyncBadge status="not_synced" />
            <ClientProjectStatusBadge status="on_track" />
            <ClientProjectStatusBadge status="at_risk" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <MetricCard
              label="Today progress"
              value="3 / 5"
              progressPercent={60}
              subtext="2 tasks remaining"
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <MetricCard
              label="Tracked today"
              value="2h 45m"
              accentValue
              subtext="Includes saved sessions"
              icon={<FolderKanban className="h-4 w-4" />}
            />
          </div>
        </div>
      </section>

      {/* States */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-[#0F172A]">Feedback, loading & empty states</h2>
        <StaleDataBanner onRetry={() => {}} />
        <ErrorState
          message="Could not sync tasks with server. Check your connection and retry."
          onRetry={() => {}}
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <LoadingSkeleton rows={3} />
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="No unscheduled tasks"
            description="Capture ideas any time to review and schedule them later."
            action={<Button variant="primary" size="sm">New task</Button>}
          />
        </div>
      </section>

      <Modal
        open={sampleModalOpen}
        onClose={() => setSampleModalOpen(false)}
        title="Sample accessible dialog"
        description="Level 3 dialog primitive with WAI-ARIA focus trap and focus restoration."
        footer={
          <>
            <Button variant="ghost" onClick={() => setSampleModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setSampleModalOpen(false)}>
              Save changes
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-[#475569]">
          Press Tab to cycle focus within this modal, or press Escape to close and restore focus to the opener button.
        </p>
      </Modal>
    </div>
  );
}
