import { useEffect, useId, useRef, type RefObject } from 'react';

/**
 * Module-level LIFO dialog stack so nested dialogs isolate Escape,
 * focus trapping, and scroll-lock restoration cleanly.
 */
const dialogStack: string[] = [];

export function pushDialogToStack(id: string): void {
  const existingIndex = dialogStack.indexOf(id);
  if (existingIndex !== -1) {
    dialogStack.splice(existingIndex, 1);
  }
  dialogStack.push(id);
}

export function removeDialogFromStack(id: string): void {
  const index = dialogStack.indexOf(id);
  if (index !== -1) {
    dialogStack.splice(index, 1);
  }
}

export function isTopDialogInStack(id: string): boolean {
  return dialogStack.length > 0 && dialogStack[dialogStack.length - 1] === id;
}

export function getDialogStackDepth(): number {
  return dialogStack.length;
}

export function resetDialogStackForTests(): void {
  dialogStack.length = 0;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Returns visible, interactive descendant elements inside a dialog container in DOM order.
 */
export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.hasAttribute('disabled')) return false;
    const style = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
    return true;
  });
}

/**
 * Computes the next element to focus when Tab or Shift+Tab wraps at a dialog boundary.
 */
export function resolveFocusTrapTarget(
  focusables: readonly HTMLElement[],
  activeElement: Element | null,
  shiftKey: boolean
): HTMLElement | null {
  if (focusables.length === 0) return null;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const activeIndex = activeElement ? focusables.indexOf(activeElement as HTMLElement) : -1;

  if (shiftKey) {
    if (activeIndex <= 0) return last;
    return null;
  }

  if (activeIndex === -1 || activeIndex >= focusables.length - 1) {
    return first;
  }
  return null;
}

export interface UseDialogAccessibilityOptions {
  isOpen: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusOnClose?: boolean;
}

/**
 * Applies WAI-ARIA modal keyboard behavior:
 * - Stack-aware Escape handling (only topmost dialog closes)
 * - Initial focus transfer into dialog
 * - Tab / Shift+Tab focus trapping inside dialog
 * - Focus restoration to previous trigger when closed
 * - Body scroll locking while at least one dialog is open
 */
export function useDialogAccessibility({
  isOpen,
  onClose,
  containerRef,
  initialFocusRef,
  restoreFocusOnClose = true,
}: UseDialogAccessibilityOptions): string {
  const reactId = useId();
  const dialogId = `mwp-dialog-${reactId}`;
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const restoreRef = useRef(restoreFocusOnClose);

  onCloseRef.current = onClose;
  restoreRef.current = restoreFocusOnClose;

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    pushDialogToStack(dialogId);
    const prevOverflow = document.body.style.overflow;
    if (getDialogStackDepth() === 1) {
      document.body.style.overflow = 'hidden';
    }

    const frameId = window.requestAnimationFrame(() => {
      if (!isTopDialogInStack(dialogId)) return;
      const container = containerRef.current;
      if (!container) return;

      const active = document.activeElement;
      if (initialFocusRef?.current && container.contains(initialFocusRef.current)) {
        initialFocusRef.current.focus();
        return;
      }

      const preferred = container.querySelector<HTMLElement>('[data-dialog-initial-focus]');
      if (preferred) {
        preferred.focus();
        return;
      }

      if (active && container.contains(active)) {
        return;
      }

      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        container.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopDialogInStack(dialogId)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab') {
        const container = containerRef.current;
        if (!container) return;
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          container.focus();
          return;
        }
        const wrapTarget = resolveFocusTrapTarget(focusables, document.activeElement, e.shiftKey);
        if (wrapTarget) {
          e.preventDefault();
          wrapTarget.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown, true);
      removeDialogFromStack(dialogId);

      if (getDialogStackDepth() === 0) {
        document.body.style.overflow = prevOverflow;
      }

      if (restoreRef.current) {
        const previous = previousFocusRef.current;
        window.requestAnimationFrame(() => {
          if (previous && previous.isConnected && getDialogStackDepth() >= 0) {
            previous.focus();
          }
        });
      }
    };
  }, [isOpen, dialogId, containerRef, initialFocusRef]);

  return dialogId;
}
