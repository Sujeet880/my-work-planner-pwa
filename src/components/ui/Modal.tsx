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
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#1A1F2C]/35 p-4 backdrop-blur-md animate-in fade-in`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden rounded-[24px] border border-white/80 bg-white/95 shadow-[0_20px_50px_rgba(25,45,100,0.14)] backdrop-blur-xl animate-in zoom-in-95 focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E9ECF5] px-6 py-5 shrink-0">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-[#1A1F2C]">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs text-[#7E8B9B]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#7E8B9B] hover:bg-[#F0F2F5] hover:text-[#1A1F2C] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>}

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E9ECF5] bg-[#F8FAFD] px-6 py-4 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
