import React, { useId, useRef, type RefObject } from 'react';
import { X } from 'lucide-react';
import { useDialogAccessibility } from '../../lib/dialogStack';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  footer?: React.ReactNode;
  children?: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusOnClose?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  children,
  maxWidthClass = 'max-w-md',
  zIndexClass = 'z-50',
  initialFocusRef,
  restoreFocusOnClose = true,
}: ModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useDialogAccessibility({
    isOpen: open,
    onClose,
    containerRef: panelRef,
    initialFocusRef,
    restoreFocusOnClose,
  });

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#0F172A]/45 p-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-[14px] border border-[#CBD5E1] bg-white shadow-[var(--shadow-modal)] focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-[#0F172A]">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-[13px] text-[#64748B]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {children && <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>}

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
