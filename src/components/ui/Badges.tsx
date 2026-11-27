import {
  AlertCircle,
  Bell,
  CalendarOff,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
} from 'lucide-react';
import type {
  CalendarSyncStatus,
  TaskPriority,
  TaskStatus,
  TimeEntryType,
} from '../../types/models';

export function PriorityBadge({ priority }: { priority: TaskPriority | 'urgent' }) {
  const styles: Record<TaskPriority | 'urgent', { bg: string; text: string; dot: string; label: string }> = {
    urgent: {
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#B91C1C]',
      dot: 'bg-[#B91C1C]',
      label: 'Urgent',
    },
    high: {
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#B91C1C]',
      dot: 'bg-[#B91C1C]',
      label: 'High',
    },
    medium: {
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#92400E]',
      dot: 'bg-[#92400E]',
      label: 'Medium',
    },
    low: {
      bg: 'bg-[#F1F5F9]',
      text: 'text-[#475569]',
      dot: 'bg-[#64748B]',
      label: 'Low',
    },
  };
  const cfg = styles[priority] || styles.medium;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cfg.bg} ${cfg.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({
  status,
  isOverdue = false,
  timerState,
}: {
  status: TaskStatus;
  isOverdue?: boolean;
  timerState?: 'running' | 'paused' | 'recovering' | null;
}) {
  if (timerState === 'running') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DBEAFE] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
        <PlayCircle className="h-3 w-3" aria-hidden="true" />
        Running
      </span>
    );
  }
  if (timerState === 'paused') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#92400E] whitespace-nowrap">
        <PauseCircle className="h-3 w-3" aria-hidden="true" />
        Paused
      </span>
    );
  }
  if (isOverdue && status !== 'completed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-medium text-[#B91C1C] whitespace-nowrap">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Overdue
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Completed
      </span>
    );
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DBEAFE] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
        <Clock className="h-3 w-3" aria-hidden="true" />
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
      To Do
    </span>
  );
}

export function ClientVisibilityBadge({ clientVisible }: { clientVisible?: boolean }) {
  if (clientVisible) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Client visible
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
      Internal only
    </span>
  );
}

export function ClientProjectStatusBadge({
  status,
}: {
  status?: 'on_track' | 'at_risk' | 'delayed' | 'completed';
}) {
  const current = status || 'on_track';
  const styles: Record<string, { bg: string; text: string; dot: string; label: string }> = {
    on_track: {
      bg: 'bg-[#DCFCE7]',
      text: 'text-[#15803D]',
      dot: 'bg-[#15803D]',
      label: 'On Track',
    },
    at_risk: {
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#92400E]',
      dot: 'bg-[#92400E]',
      label: 'At Risk',
    },
    delayed: {
      bg: 'bg-[#FEE2E2]',
      text: 'text-[#B91C1C]',
      dot: 'bg-[#B91C1C]',
      label: 'Delayed',
    },
    completed: {
      bg: 'bg-[#DBEAFE]',
      text: 'text-[#1D4ED8]',
      dot: 'bg-[#1D4ED8]',
      label: 'Completed',
    },
  };
  const cfg = styles[current] || styles.on_track;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cfg.bg} ${cfg.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function MembershipStatusBadge({
  status,
}: {
  status: 'pending' | 'accepted' | 'declined' | 'revoked';
}) {
  const styles: Record<string, { bg: string; label: string }> = {
    accepted: { bg: 'bg-[#DCFCE7] text-[#15803D]', label: 'Active client' },
    pending: { bg: 'bg-[#FEF3C7] text-[#92400E]', label: 'Pending invite' },
    declined: { bg: 'bg-[#FEE2E2] text-[#B91C1C]', label: 'Declined' },
    revoked: { bg: 'bg-[#F1F5F9] text-[#475569]', label: 'Revoked' },
  };
  const cfg = styles[status] || styles.pending;

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cfg.bg}`}
    >
      {cfg.label}
    </span>
  );
}

export function EntryTypeBadge({ type }: { type: TimeEntryType }) {
  if (type === 'timer') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DBEAFE] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Timer
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
      Manual
    </span>
  );
}

export function CalendarSyncBadge({ status }: { status: CalendarSyncStatus }) {
  if (status === 'synced') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Synced
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#92400E] whitespace-nowrap">
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        Pending
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-medium text-[#B91C1C] whitespace-nowrap">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Sync failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
      <CalendarOff className="h-3 w-3" aria-hidden="true" />
      Not synced
    </span>
  );
}

export function ProjectLabel({ name, color }: { name: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] whitespace-nowrap">
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="truncate max-w-[140px]">{name}</span>
    </span>
  );
}

export function ReminderBadge({ offsetMinutes }: { offsetMinutes: number | null }) {
  if (offsetMinutes === null || offsetMinutes === undefined) {
    return null;
  }
  const label = offsetMinutes === 0 ? 'Reminder at start' : `Reminder ${offsetMinutes}m before`;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
      <Bell className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function InvitationLifecycleBadge({
  isExpired,
  revokedAt,
  acceptedAt,
}: {
  isExpired?: boolean;
  revokedAt?: string | null;
  acceptedAt?: string | null;
}) {
  if (revokedAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
        Revoked
      </span>
    );
  }
  if (acceptedAt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-medium text-[#15803D] whitespace-nowrap">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Accepted
      </span>
    );
  }
  if (isExpired) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#475569] whitespace-nowrap">
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-medium text-[#92400E] whitespace-nowrap">
      <Clock className="h-3 w-3" aria-hidden="true" />
      Pending
    </span>
  );
}

export function InvitationDeliveryBadge({
  status,
  sentAt,
  error,
}: {
  status: 'queued' | 'sent' | 'failed';
  sentAt?: string | null;
  error?: string | null;
}) {
  if (status === 'sent') {
    return (
      <span
        title={sentAt ? `Dispatched at ${new Date(sentAt).toLocaleString()}` : 'Email dispatched successfully'}
        className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-medium text-[#15803D] whitespace-nowrap"
      >
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Email sent
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span
        title={error || 'Email could not be delivered automatically'}
        className="inline-flex items-center gap-1 rounded-md bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-medium text-[#B91C1C] whitespace-nowrap"
      >
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Delivery failed
      </span>
    );
  }
  return (
    <span
      title="Queued for dispatch"
      className="inline-flex items-center gap-1 rounded-md bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8] whitespace-nowrap"
    >
      <Clock className="h-3 w-3" aria-hidden="true" />
      Email queued
    </span>
  );
}
