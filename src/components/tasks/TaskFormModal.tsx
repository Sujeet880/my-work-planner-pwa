import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDialogAccessibility } from '../../lib/dialogStack';
import { getLocalDateISO, validateTaskInput, type ValidationErrors } from '../../lib/timeMath';
import { addDaysISO } from '../../services/dailyPlanning';
import {
  calculateWorkingDays,
  calculateSchedulePlan,
} from '../../services/schedulingEngine';
import type { TaskFormValues, TaskPriority, TaskStatus } from '../../types/models';
import { Button } from '../ui/Button';
import { FieldWrapper, Input, Select, Textarea } from '../ui/Field';
import { Modal } from '../ui/Modal';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';

const STANDARD_OFFSETS = ['0', '5', '10', '15', '30', '60'];

export interface TaskFormExtendedValues extends TaskFormValues {
  status?: TaskStatus;
  clientVisible?: boolean;
  remainingEstimateMinutes?: string;
  scheduledEndDate?: string;
  isMultiDay?: boolean;
  dailyPlannedHours?: string;
  includeWeekends?: boolean;
}

function buildInitialValues(
  editingTask: ReturnType<typeof useWorkspace>['editingTask'],
  defaultDate: string | null,
  defaultReminderOffset: number = 15,
  defaultCalendarSyncEnabled: boolean = false
): { formValues: TaskFormExtendedValues; isCustom: boolean; customOffset: string } {
  if (editingTask) {
    const rawOffset =
      editingTask.reminderOffsetMinutes !== null && editingTask.reminderOffsetMinutes !== undefined
        ? String(editingTask.reminderOffsetMinutes)
        : '';
    const isCustom = Boolean(rawOffset && !STANDARD_OFFSETS.includes(rawOffset));
    const isMultiDay = Boolean(
      editingTask.scheduledEndDate &&
        editingTask.scheduledDate &&
        editingTask.scheduledEndDate > editingTask.scheduledDate
    );
    const dailyHours = editingTask.dailyPlannedMinutes
      ? String(editingTask.dailyPlannedMinutes / 60)
      : editingTask.plannedDurationMinutes
        ? String(editingTask.plannedDurationMinutes / 60)
        : '4';

    return {
      formValues: {
        title: editingTask.title,
        description: editingTask.description ?? '',
        projectId: editingTask.projectId,
        priority: editingTask.priority,
        status: editingTask.status,
        scheduledDate: editingTask.scheduledDate ?? '',
        scheduledEndDate: editingTask.scheduledEndDate ?? '',
        isMultiDay,
        dailyPlannedHours: dailyHours,
        includeWeekends: editingTask.includeWeekends ?? false,
        scheduledStartTime: editingTask.scheduledStartTime ?? '',
        plannedDurationMinutes: editingTask.plannedDurationMinutes
          ? String(editingTask.plannedDurationMinutes)
          : '',
        remainingEstimateMinutes: editingTask.remainingEstimateMinutes
          ? String(editingTask.remainingEstimateMinutes)
          : '',
        reminderOffsetMinutes: rawOffset,
        reminderCustomTime: '09:00',
        syncToGoogleCalendar: Boolean(editingTask.syncToGoogleCalendar),
        clientVisible: editingTask.clientVisible ?? false,
      },
      isCustom,
      customOffset: isCustom ? rawOffset : '',
    };
  }

  const initialOffset = defaultDate ? String(defaultReminderOffset) : '';
  const isCustom = Boolean(initialOffset && !STANDARD_OFFSETS.includes(initialOffset));

  return {
    formValues: {
      title: '',
      description: '',
      projectId: null,
      priority: 'medium',
      status: 'todo',
      scheduledDate: defaultDate ?? '',
      scheduledEndDate: '',
      isMultiDay: false,
      dailyPlannedHours: '4',
      includeWeekends: false,
      scheduledStartTime: '',
      plannedDurationMinutes: '',
      remainingEstimateMinutes: '',
      reminderOffsetMinutes: initialOffset,
      reminderCustomTime: '09:00',
      syncToGoogleCalendar: Boolean(defaultDate) && defaultCalendarSyncEnabled,
      clientVisible: false,
    },
    isCustom,
    customOffset: isCustom ? initialOffset : '',
  };
}

function DisclosureSection({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[#64748B] shrink-0" aria-hidden="true" />
          )}
          <span className="text-[13px] font-medium text-[#0F172A]">{title}</span>
        </div>
        <span className="truncate text-xs text-[#64748B]">{summary}</span>
      </button>
      {open && (
        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]/50 px-3.5 py-3.5 space-y-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

export function TaskFormModal() {
  const {
    taskDrawerOpen,
    editingTask,
    taskDrawerDefaultDate,
    closeTaskDrawer,
    projects,
    profile,
    calendarConnection,
    saveTask,
    requestDeleteTask,
    tasks,
    calendarBlocks,
  } = useWorkspace();

  const defaultCalendarSync = Boolean(
    calendarConnection.isConnected && profile?.defaultCalendarSyncEnabled
  );

  const [initialData, setInitialData] = useState(() =>
    buildInitialValues(
      editingTask,
      taskDrawerDefaultDate,
      profile?.defaultReminderOffsetMinutes ?? 15,
      defaultCalendarSync
    )
  );
  const [values, setValues] = useState<TaskFormExtendedValues>(initialData.formValues);
  const [isCustomOffset, setIsCustomOffset] = useState<boolean>(initialData.isCustom);
  const [customOffsetMinutes, setCustomOffsetMinutes] = useState<string>(initialData.customOffset);
  const [errors, setErrors] = useState<
    ValidationErrors & {
      reminderCustomTime?: string;
      customOffset?: string;
      scheduledEndDate?: string;
      dailyPlannedHours?: string;
    }
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Progressive disclosure section toggles
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [multiDayOpen, setMultiDayOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [visibilityOpen, setVisibilityOpen] = useState(false);

  const parentDialogRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const keepEditingBtnRef = useRef<HTMLButtonElement>(null);
  const discardingParentRef = useRef(false);

  useEffect(() => {
    if (taskDrawerOpen) {
      const data = buildInitialValues(
        editingTask,
        taskDrawerDefaultDate,
        profile?.defaultReminderOffsetMinutes ?? 15,
        defaultCalendarSync
      );
      setInitialData(data);
      setValues(data.formValues);
      setIsCustomOffset(data.isCustom);
      setCustomOffsetMinutes(data.customOffset);
      setErrors({});
      setIsSubmitting(false);
      setShowDiscardConfirm(false);

      // Expand sections automatically when editing existing values that live inside them
      setDetailsOpen(
        Boolean(
          editingTask &&
            (editingTask.description ||
              editingTask.priority !== 'medium' ||
              editingTask.remainingEstimateMinutes ||
              editingTask.status !== 'todo')
        )
      );
      setMultiDayOpen(Boolean(data.formValues.isMultiDay));
      setRemindersOpen(
        Boolean(
          editingTask &&
            (editingTask.syncToGoogleCalendar ||
              editingTask.calendarSyncStatus === 'failed')
        )
      );
      setVisibilityOpen(Boolean(editingTask?.clientVisible));
    }
  }, [
    taskDrawerOpen,
    editingTask,
    taskDrawerDefaultDate,
    profile?.defaultReminderOffsetMinutes,
    defaultCalendarSync,
  ]);

  const isDirty = useMemo(() => {
    return (
      values.title !== initialData.formValues.title ||
      values.description !== initialData.formValues.description ||
      values.projectId !== initialData.formValues.projectId ||
      values.priority !== initialData.formValues.priority ||
      values.status !== initialData.formValues.status ||
      values.scheduledDate !== initialData.formValues.scheduledDate ||
      values.scheduledEndDate !== initialData.formValues.scheduledEndDate ||
      values.isMultiDay !== initialData.formValues.isMultiDay ||
      values.dailyPlannedHours !== initialData.formValues.dailyPlannedHours ||
      values.includeWeekends !== initialData.formValues.includeWeekends ||
      values.scheduledStartTime !== initialData.formValues.scheduledStartTime ||
      values.plannedDurationMinutes !== initialData.formValues.plannedDurationMinutes ||
      values.remainingEstimateMinutes !== initialData.formValues.remainingEstimateMinutes ||
      values.clientVisible !== initialData.formValues.clientVisible ||
      values.syncToGoogleCalendar !== initialData.formValues.syncToGoogleCalendar ||
      values.reminderOffsetMinutes !== initialData.formValues.reminderOffsetMinutes
    );
  }, [values, initialData]);

  const workingDays = useMemo(() => {
    if (
      !values.isMultiDay ||
      !values.scheduledDate ||
      !values.scheduledEndDate ||
      values.scheduledEndDate < values.scheduledDate
    ) {
      return [];
    }
    return calculateWorkingDays(
      values.scheduledDate,
      values.scheduledEndDate,
      values.includeWeekends ?? false
    );
  }, [values.isMultiDay, values.scheduledDate, values.scheduledEndDate, values.includeWeekends]);

  const dailyHoursNum = parseFloat(values.dailyPlannedHours || '4') || 0;
  const totalCalculatedHours = workingDays.length * dailyHoursNum;
  const totalCalculatedMinutes = Math.round(totalCalculatedHours * 60);

  const schedulePlanPreview = useMemo(() => {
    if (
      !values.isMultiDay ||
      !values.scheduledDate ||
      !values.scheduledEndDate ||
      workingDays.length === 0 ||
      dailyHoursNum <= 0
    ) {
      return null;
    }
    return calculateSchedulePlan({
      startDate: values.scheduledDate,
      endDate: values.scheduledEndDate,
      dailyPlannedHours: dailyHoursNum,
      preferredStartTime: values.scheduledStartTime || '09:00',
      includeWeekends: values.includeWeekends ?? false,
      existingTasks: tasks,
      existingBlocks: calendarBlocks,
      excludeTaskId: editingTask?.id,
    });
  }, [
    values.isMultiDay,
    values.scheduledDate,
    values.scheduledEndDate,
    workingDays,
    dailyHoursNum,
    values.scheduledStartTime,
    values.includeWeekends,
    tasks,
    calendarBlocks,
    editingTask?.id,
  ]);

  const handleSafeClose = () => {
    if (isDirty) {
      discardingParentRef.current = false;
      setShowDiscardConfirm(true);
    } else {
      closeTaskDrawer();
    }
  };

  // Stacked WAI-ARIA dialog accessibility for parent TaskFormModal (C04)
  useDialogAccessibility({
    isOpen: taskDrawerOpen,
    onClose: handleSafeClose,
    containerRef: parentDialogRef,
    initialFocusRef: titleInputRef,
    restoreFocusOnClose: true,
  });

  if (!taskDrawerOpen) return null;

  const activeProjects = projects.filter((p) => !p.isArchived);
  const selectedProject = projects.find((p) => p.id === values.projectId);
  const todayIso = getLocalDateISO();
  const tomorrowIso = addDaysISO(todayIso, 1);

  const handleReminderSelectChange = (val: string) => {
    if (val === 'custom') {
      setIsCustomOffset(true);
      setValues((v) => ({ ...v, reminderOffsetMinutes: customOffsetMinutes || '45' }));
    } else {
      setIsCustomOffset(false);
      setValues((v) => ({ ...v, reminderOffsetMinutes: val }));
    }
    if (errors.reminderCustomTime) {
      setErrors((prev) => ({ ...prev, reminderCustomTime: '' }));
    }
  };

  const handleCustomOffsetChange = (val: string) => {
    setCustomOffsetMinutes(val);
    setValues((v) => ({ ...v, reminderOffsetMinutes: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const extendedErrors: ValidationErrors & {
      reminderCustomTime?: string;
      customOffset?: string;
      scheduledEndDate?: string;
      dailyPlannedHours?: string;
    } = {};

    if (!values.title.trim()) {
      extendedErrors.title = 'Title is required';
    }

    if (values.isMultiDay) {
      if (!values.scheduledDate) {
        extendedErrors.scheduledDate = 'Start date is required for multi-day tasks';
      }
      if (!values.scheduledEndDate) {
        extendedErrors.scheduledEndDate = 'End date is required for multi-day tasks';
      } else if (values.scheduledDate && values.scheduledEndDate < values.scheduledDate) {
        extendedErrors.scheduledEndDate = 'End date cannot be earlier than start date';
      }
      if (!values.dailyPlannedHours || parseFloat(values.dailyPlannedHours) <= 0) {
        extendedErrors.dailyPlannedHours = 'Daily planned hours must be greater than 0';
      }
    } else {
      const validationErrors = validateTaskInput({
        title: values.title,
        scheduledDate: values.scheduledDate,
        scheduledStartTime: values.scheduledStartTime,
        plannedDurationMinutes: values.plannedDurationMinutes,
      });
      Object.assign(extendedErrors, validationErrors);
    }

    if (
      values.scheduledDate &&
      !values.scheduledStartTime &&
      values.reminderOffsetMinutes &&
      (!values.reminderCustomTime || !values.reminderCustomTime.trim())
    ) {
      extendedErrors.reminderCustomTime =
        'Date-only tasks require an explicit reminder time (never defaults to midnight).';
    }

    if (isCustomOffset && values.reminderOffsetMinutes) {
      const parsed = parseInt(values.reminderOffsetMinutes, 10);
      if (isNaN(parsed) || parsed < 0) {
        extendedErrors.customOffset = 'Please enter a valid positive offset in minutes.';
      }
    }

    if (Object.keys(extendedErrors).length > 0) {
      setErrors(extendedErrors);
      if (extendedErrors.scheduledEndDate || extendedErrors.dailyPlannedHours) {
        setMultiDayOpen(true);
      }
      if (extendedErrors.reminderCustomTime || extendedErrors.customOffset) {
        setRemindersOpen(true);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      let finalPlannedMinutes = values.plannedDurationMinutes;
      if (values.isMultiDay && workingDays.length > 0) {
        finalPlannedMinutes = String(totalCalculatedMinutes);
      }

      const finalValues: TaskFormValues = {
        ...values,
        plannedDurationMinutes: finalPlannedMinutes,
        reminderOffsetMinutes: values.scheduledDate ? values.reminderOffsetMinutes : '',
      };

      const result = await saveTask(finalValues, editingTask?.id);
      if (result) {
        closeTaskDrawer();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const priorities: { value: TaskPriority; label: string }[] = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
  ];

  const statuses: { value: TaskStatus; label: string }[] = [
    { value: 'todo', label: 'To Do' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
  ];

  const isInboxTask = !values.scheduledDate;
  const isDateOnlyTask = Boolean(values.scheduledDate && !values.scheduledStartTime);

  const detailsSummary = [
    `${values.priority.charAt(0).toUpperCase()}${values.priority.slice(1)} priority`,
    values.description.trim() ? 'Notes' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const multiDaySummary = values.isMultiDay
    ? `${workingDays.length} day${workingDays.length === 1 ? '' : 's'} · ${dailyHoursNum}h/day`
    : 'Single day';

  const remindersSummary = [
    values.reminderOffsetMinutes ? `${values.reminderOffsetMinutes}m before` : 'No reminder',
    values.syncToGoogleCalendar && !isInboxTask ? 'Sync on' : 'Sync off',
  ].join(' · ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onClick={handleSafeClose}
    >
      <div
        ref={parentDialogRef}
        tabIndex={-1}
        className={`w-full ${
          values.isMultiDay ? 'max-w-2xl' : 'max-w-[540px]'
        } h-full sm:h-auto sm:max-h-[88vh] sm:rounded-[14px] border-0 sm:border sm:border-[#CBD5E1] bg-white shadow-[var(--shadow-modal)] flex flex-col overflow-hidden focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4 shrink-0">
          <div>
            <h2 id="task-modal-title" className="text-base font-semibold text-[#0F172A]">
              {editingTask ? 'Edit task' : 'Create new task'}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {editingTask
                ? 'Update task essentials, schedule, or collaboration options.'
                : 'Capture the essentials now; expand sections below if needed.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSafeClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Single Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <form id="task-modal-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Essentials */}
            <FieldWrapper id="task-modal-title-input" label="Task title" required error={errors.title}>
              <Input
                ref={titleInputRef}
                id="task-modal-title-input"
                name="title"
                value={values.title}
                onChange={(e) => {
                  setValues((v) => ({ ...v, title: e.target.value }));
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g., Draft sprint deliverables"
                hasError={Boolean(errors.title)}
              />
            </FieldWrapper>

            <FieldWrapper id="task-modal-project" label="Project">
              <Select
                id="task-modal-project"
                value={values.projectId ?? ''}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    projectId: e.target.value || null,
                    clientVisible: e.target.value ? v.clientVisible : false,
                  }))
                }
              >
                <option value="">Personal workspace (No project)</option>
                {activeProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </Select>
            </FieldWrapper>

            {/* Quick Schedule Strip + Date & Single-day Time/Estimate */}
            <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[#0F172A]">Schedule</span>
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { label: 'Today', date: todayIso },
                    { label: 'Tomorrow', date: tomorrowIso },
                    { label: 'Unscheduled', date: '' },
                  ].map((preset) => {
                    const active = !values.isMultiDay && values.scheduledDate === preset.date;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setValues((v) => ({
                            ...v,
                            isMultiDay: false,
                            scheduledEndDate: '',
                            scheduledDate: preset.date,
                            scheduledStartTime: preset.date ? v.scheduledStartTime : '',
                            reminderOffsetMinutes: preset.date ? v.reminderOffsetMinutes : '',
                          }))
                        }
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-white border border-[#CBD5E1] text-[#475569] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!values.isMultiDay && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <FieldWrapper id="task-modal-date" label="Date">
                    <Input
                      id="task-modal-date"
                      type="date"
                      value={values.scheduledDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setValues((v) => ({
                          ...v,
                          scheduledDate: nextDate,
                          scheduledStartTime: nextDate ? v.scheduledStartTime : '',
                          reminderOffsetMinutes: nextDate ? v.reminderOffsetMinutes : '',
                        }));
                      }}
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    id="task-modal-start-time"
                    label="Start time"
                    error={errors.scheduledStartTime}
                    helperText={values.scheduledDate ? 'Optional' : 'Needs date'}
                  >
                    <Input
                      id="task-modal-start-time"
                      type="time"
                      disabled={!values.scheduledDate}
                      value={values.scheduledStartTime}
                      onChange={(e) => {
                        setValues((v) => ({ ...v, scheduledStartTime: e.target.value }));
                        if (errors.scheduledStartTime) {
                          setErrors((prev) => ({ ...prev, scheduledStartTime: '' }));
                        }
                      }}
                      hasError={Boolean(errors.scheduledStartTime)}
                    />
                  </FieldWrapper>

                  <FieldWrapper
                    id="task-modal-planned-duration"
                    label="Estimate (min)"
                    error={errors.plannedDurationMinutes}
                    helperText="Effort only"
                  >
                    <Input
                      id="task-modal-planned-duration"
                      type="number"
                      min={1}
                      max={1440}
                      step={5}
                      placeholder="e.g. 60"
                      value={values.plannedDurationMinutes}
                      onChange={(e) => {
                        setValues((v) => ({ ...v, plannedDurationMinutes: e.target.value }));
                        if (errors.plannedDurationMinutes) {
                          setErrors((prev) => ({ ...prev, plannedDurationMinutes: '' }));
                        }
                      }}
                      hasError={Boolean(errors.plannedDurationMinutes)}
                    />
                  </FieldWrapper>
                </div>
              )}
            </div>

            {/* Progressive Disclosure: Details & Priority */}
            <DisclosureSection
              title="Details & priority"
              summary={detailsSummary}
              open={detailsOpen}
              onToggle={() => setDetailsOpen((o) => !o)}
            >
              <FieldWrapper id="task-modal-description" label="Notes / description">
                <Textarea
                  id="task-modal-description"
                  name="description"
                  value={values.description}
                  onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
                  placeholder="Deliverables, meeting notes, links, or requirements…"
                />
              </FieldWrapper>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-[13px] font-medium text-[#0F172A]">Priority</span>
                  <div
                    className="grid grid-cols-3 gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1"
                    role="radiogroup"
                    aria-label="Priority"
                  >
                    {priorities.map((p) => {
                      const selected = values.priority === p.value;
                      return (
                        <button
                          key={p.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setValues((v) => ({ ...v, priority: p.value }))}
                          className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                              : 'text-[#475569] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <FieldWrapper
                  id="task-modal-remaining-estimate"
                  label="Remaining estimate (min)"
                  helperText="Optional manual balance"
                >
                  <Input
                    id="task-modal-remaining-estimate"
                    type="number"
                    min={0}
                    max={1440}
                    step={5}
                    placeholder={values.plannedDurationMinutes || 'Optional'}
                    value={values.remainingEstimateMinutes ?? ''}
                    onChange={(e) =>
                      setValues((v) => ({ ...v, remainingEstimateMinutes: e.target.value }))
                    }
                  />
                </FieldWrapper>
              </div>

              {editingTask && (
                <div className="space-y-1.5">
                  <span className="block text-[13px] font-medium text-[#0F172A]">Status</span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1">
                    {statuses.map((s) => {
                      const isSelected = (values.status ?? 'todo') === s.value;
                      return (
                        <button
                          key={s.value}
                          type="button"
                          onClick={() => setValues((v) => ({ ...v, status: s.value }))}
                          className={`h-8 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                              : 'text-[#475569] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </DisclosureSection>

            {/* Progressive Disclosure: Multi-day Scheduling */}
            <DisclosureSection
              title="Multi-day schedule"
              summary={multiDaySummary}
              open={multiDayOpen}
              onToggle={() => setMultiDayOpen((o) => !o)}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#475569]">
                  Allocate repeated daily calendar blocks across a date range.
                </span>
                <div className="flex rounded-lg border border-[#CBD5E1] bg-white p-0.5 text-xs font-medium shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setValues((v) => ({
                        ...v,
                        isMultiDay: false,
                        scheduledEndDate: '',
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      !values.isMultiDay
                        ? 'bg-[#F1F5F9] text-[#0F172A] font-semibold'
                        : 'text-[#64748B]'
                    }`}
                  >
                    Single Day
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setValues((v) => ({
                        ...v,
                        isMultiDay: true,
                        scheduledDate: v.scheduledDate || getLocalDateISO(),
                        scheduledEndDate: v.scheduledEndDate || v.scheduledDate || getLocalDateISO(),
                        dailyPlannedHours: v.dailyPlannedHours || '4',
                        scheduledStartTime: v.scheduledStartTime || '09:00',
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      values.isMultiDay
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-[#64748B]'
                    }`}
                  >
                    Multi-Day
                  </button>
                </div>
              </div>

              {values.isMultiDay && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FieldWrapper
                      id="task-modal-start-date"
                      label="Start date"
                      required
                      error={errors.scheduledDate}
                    >
                      <Input
                        id="task-modal-start-date"
                        type="date"
                        value={values.scheduledDate}
                        onChange={(e) => {
                          const nextDate = e.target.value;
                          setValues((v) => ({
                            ...v,
                            scheduledDate: nextDate,
                            scheduledEndDate:
                              v.scheduledEndDate && v.scheduledEndDate < nextDate
                                ? nextDate
                                : v.scheduledEndDate || nextDate,
                          }));
                          if (errors.scheduledDate) {
                            setErrors((prev) => ({ ...prev, scheduledDate: '' }));
                          }
                        }}
                        hasError={Boolean(errors.scheduledDate)}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="task-modal-end-date"
                      label="End date"
                      required
                      error={errors.scheduledEndDate}
                    >
                      <Input
                        id="task-modal-end-date"
                        type="date"
                        min={values.scheduledDate}
                        value={values.scheduledEndDate || ''}
                        onChange={(e) => {
                          setValues((v) => ({ ...v, scheduledEndDate: e.target.value }));
                          if (errors.scheduledEndDate) {
                            setErrors((prev) => ({ ...prev, scheduledEndDate: '' }));
                          }
                        }}
                        hasError={Boolean(errors.scheduledEndDate)}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="task-modal-daily-hours"
                      label="Daily allocation (hours)"
                      required
                      error={errors.dailyPlannedHours}
                    >
                      <Input
                        id="task-modal-daily-hours"
                        type="number"
                        min={0.5}
                        max={16}
                        step={0.5}
                        value={values.dailyPlannedHours || '4'}
                        onChange={(e) => {
                          setValues((v) => ({ ...v, dailyPlannedHours: e.target.value }));
                          if (errors.dailyPlannedHours) {
                            setErrors((prev) => ({ ...prev, dailyPlannedHours: '' }));
                          }
                        }}
                        hasError={Boolean(errors.dailyPlannedHours)}
                      />
                    </FieldWrapper>

                    <FieldWrapper id="task-modal-preferred-start-time" label="Preferred start time">
                      <Input
                        id="task-modal-preferred-start-time"
                        type="time"
                        value={values.scheduledStartTime || '09:00'}
                        onChange={(e) =>
                          setValues((v) => ({ ...v, scheduledStartTime: e.target.value }))
                        }
                      />
                    </FieldWrapper>
                  </div>

                  <label className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white p-3 cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#0F172A] block">
                        Skip weekends (Saturday &amp; Sunday)
                      </span>
                      <span className="text-xs text-[#64748B]">
                        Schedule only Monday through Friday.
                      </span>
                    </div>
                    <input
                      id="task-modal-skip-weekends"
                      type="checkbox"
                      checked={!values.includeWeekends}
                      onChange={(e) =>
                        setValues((v) => ({ ...v, includeWeekends: !e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                    />
                  </label>

                  {values.scheduledDate &&
                    values.scheduledEndDate &&
                    values.scheduledEndDate >= values.scheduledDate && (
                      <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between font-medium text-[#0F172A]">
                          <span>
                            {workingDays.length} working day{workingDays.length === 1 ? '' : 's'} ×{' '}
                            {dailyHoursNum}h/day
                          </span>
                          <span className="font-semibold text-[#1D4ED8] tabular-nums-strict">
                            {totalCalculatedHours}h total ({totalCalculatedMinutes} min)
                          </span>
                        </div>
                        {schedulePlanPreview && (
                          schedulePlanPreview.conflicts.some((c) => c.conflictType === 'insufficient_time') ? (
                            <p className="text-[#B91C1C]">
                              {schedulePlanPreview.conflicts.find((c) => c.conflictType === 'insufficient_time')?.message}
                            </p>
                          ) : schedulePlanPreview.hasConflict ? (
                            <p className="text-[#92400E]">
                              Overlap detected on preferred start time; blocks will use next available working hours.
                            </p>
                          ) : (
                            <p className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Fits cleanly within working hours.</span>
                            </p>
                          )
                        )}
                      </div>
                    )}
                </div>
              )}
            </DisclosureSection>

            {/* Progressive Disclosure: Reminders & Google Calendar */}
            <DisclosureSection
              title="Reminders & Google Calendar"
              summary={remindersSummary}
              open={remindersOpen}
              onToggle={() => setRemindersOpen((o) => !o)}
            >
              <FieldWrapper
                id="task-modal-reminder"
                label="Reminder"
                helperText={
                  isInboxTask
                    ? 'Set a scheduled date above to enable reminders.'
                    : 'Notifies your enabled devices.'
                }
              >
                <Select
                  id="task-modal-reminder"
                  disabled={isInboxTask}
                  value={isCustomOffset ? 'custom' : values.reminderOffsetMinutes}
                  onChange={(e) => handleReminderSelectChange(e.target.value)}
                >
                  <option value="">No reminder</option>
                  <option value="0">At start time (0 min)</option>
                  <option value="5">5 minutes before</option>
                  <option value="10">10 minutes before</option>
                  <option value="15">15 minutes before (Default)</option>
                  <option value="30">30 minutes before</option>
                  <option value="60">1 hour before (60 min)</option>
                  <option value="custom">Custom offset…</option>
                </Select>
              </FieldWrapper>

              {isCustomOffset && !isInboxTask && (
                <FieldWrapper
                  id="task-modal-custom-offset"
                  label="Custom offset (minutes before)"
                  error={errors.customOffset}
                >
                  <Input
                    id="task-modal-custom-offset"
                    type="number"
                    min={0}
                    max={1440}
                    placeholder="e.g. 45"
                    value={customOffsetMinutes}
                    onChange={(e) => handleCustomOffsetChange(e.target.value)}
                    hasError={Boolean(errors.customOffset)}
                  />
                </FieldWrapper>
              )}

              {isDateOnlyTask && values.reminderOffsetMinutes && (
                <FieldWrapper
                  id="task-modal-date-only-reminder-time"
                  label="Reminder time"
                  error={errors.reminderCustomTime}
                  helperText="Date-only tasks require an explicit reminder time."
                >
                  <Input
                    id="task-modal-date-only-reminder-time"
                    type="time"
                    value={values.reminderCustomTime || '09:00'}
                    onChange={(e) => {
                      setValues((v) => ({ ...v, reminderCustomTime: e.target.value }));
                      if (errors.reminderCustomTime) {
                        setErrors((prev) => ({ ...prev, reminderCustomTime: '' }));
                      }
                    }}
                    hasError={Boolean(errors.reminderCustomTime)}
                  />
                </FieldWrapper>
              )}

              {/* Google Calendar Sync */}
              <div className="flex items-start justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white p-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      htmlFor="task-modal-sync-calendar"
                      className="text-xs font-medium text-[#0F172A] cursor-pointer"
                    >
                      Sync to Google Calendar
                    </label>
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        calendarConnection.status === 'needs_reauth' ||
                        calendarConnection.status === 'error'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : calendarConnection.isConnected
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {calendarConnection.status === 'needs_reauth'
                        ? 'Needs reconnect'
                        : calendarConnection.status === 'error'
                          ? 'Sync issue'
                          : calendarConnection.isConnected
                            ? 'Connected'
                            : 'Not connected'}
                    </span>
                    {editingTask?.syncToGoogleCalendar &&
                      editingTask.calendarSyncStatus &&
                      editingTask.calendarSyncStatus !== 'not_synced' && (
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            editingTask.calendarSyncStatus === 'failed'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : editingTask.calendarSyncStatus === 'pending'
                                ? 'bg-[#FEF3C7] text-[#92400E]'
                                : 'bg-[#DBEAFE] text-[#1D4ED8]'
                          }`}
                        >
                          {editingTask.calendarSyncStatus === 'failed'
                            ? 'Sync failed'
                            : editingTask.calendarSyncStatus === 'pending'
                              ? 'Pending sync'
                              : 'Synced'}
                        </span>
                      )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {isInboxTask
                      ? 'Unscheduled tasks cannot sync to Google Calendar.'
                      : !calendarConnection.isConnected
                        ? 'Connect Google Calendar in Settings → Google Calendar to sync scheduled tasks.'
                        : values.isMultiDay
                          ? 'Syncs allocated multi-day calendar blocks one-way to Google Calendar.'
                          : values.scheduledStartTime
                            ? `Syncs as a timed event (${values.scheduledStartTime}) to ${
                                calendarConnection.accountEmail || 'Google Calendar'
                              }.`
                            : `Syncs as an All-day event (no specific start time set) to ${
                                calendarConnection.accountEmail || 'Google Calendar'
                              }.`}
                  </p>
                </div>
                <input
                  id="task-modal-sync-calendar"
                  type="checkbox"
                  disabled={
                    isInboxTask ||
                    (!calendarConnection.isConnected && !values.syncToGoogleCalendar)
                  }
                  checked={!isInboxTask && values.syncToGoogleCalendar}
                  onChange={(e) =>
                    setValues((v) => ({ ...v, syncToGoogleCalendar: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                />
              </div>
            </DisclosureSection>

            {/* Progressive Disclosure: Client Visibility (shown only when project selected) */}
            {values.projectId && (
              <DisclosureSection
                title="Client visibility"
                summary={values.clientVisible ? 'Visible to client' : 'Internal only'}
                open={visibilityOpen}
                onToggle={() => setVisibilityOpen((o) => !o)}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-[#475569]">
                    {selectedProject
                      ? `Control whether invited clients on "${selectedProject.name}" can view this task.`
                      : 'Choose whether invited clients can view this task.'}
                  </p>
                  <div className="flex items-center rounded-lg border border-[#CBD5E1] bg-white p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setValues((v) => ({ ...v, clientVisible: false }))}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        !values.clientVisible
                          ? 'bg-[#0F172A] text-white'
                          : 'text-[#475569]'
                      }`}
                    >
                      Internal only
                    </button>
                    <button
                      type="button"
                      onClick={() => setValues((v) => ({ ...v, clientVisible: true }))}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        values.clientVisible
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#475569]'
                      }`}
                    >
                      Visible to client
                    </button>
                  </div>
                </div>
              </DisclosureSection>
            )}
          </form>
        </div>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 shrink-0">
          <div>
            {editingTask ? (
              <Button
                variant="destructive"
                size="sm"
                type="button"
                onClick={() => {
                  closeTaskDrawer();
                  requestDeleteTask(editingTask);
                }}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Move to archive</span>
              </Button>
            ) : (
              <Button variant="ghost" onClick={handleSafeClose} disabled={isSubmitting}>
                Cancel
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {editingTask && (
              <Button variant="ghost" onClick={handleSafeClose} disabled={isSubmitting}>
                Cancel
              </Button>
            )}
            <Button
              variant="primary"
              type="submit"
              form="task-modal-form"
              disabled={isSubmitting}
              loading={isSubmitting}
            >
              {isSubmitting
                ? 'Saving…'
                : editingTask
                  ? 'Save changes'
                  : 'Create task'}
            </Button>
          </div>
        </div>
      </div>

      {/* Stacked Nested Discard Confirmation Dialog (C04) */}
      <Modal
        open={showDiscardConfirm}
        onClose={() => {
          discardingParentRef.current = false;
          setShowDiscardConfirm(false);
        }}
        title="Discard changes?"
        description="You have unsaved changes that will be lost if you close now."
        maxWidthClass="max-w-sm"
        zIndexClass="z-[60]"
        initialFocusRef={keepEditingBtnRef}
        restoreFocusOnClose={!discardingParentRef.current}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              ref={keepEditingBtnRef}
              variant="secondary"
              size="sm"
              onClick={() => {
                discardingParentRef.current = false;
                setShowDiscardConfirm(false);
              }}
            >
              Keep editing
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                discardingParentRef.current = true;
                setShowDiscardConfirm(false);
                closeTaskDrawer();
              }}
            >
              Discard &amp; close
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] p-3 text-xs text-[#92400E]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Your unsaved edits will be discarded. Select Keep editing to continue.</span>
        </div>
      </Modal>
    </div>
  );
}
