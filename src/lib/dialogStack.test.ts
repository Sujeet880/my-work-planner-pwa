import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDialogStackDepth,
  isTopDialogInStack,
  pushDialogToStack,
  removeDialogFromStack,
  resetDialogStackForTests,
  resolveFocusTrapTarget,
} from './dialogStack';

describe('Dialog Stack & Focus Trap Helpers (C04)', () => {
  beforeEach(() => {
    resetDialogStackForTests();
  });

  it('tracks stacked nested dialogs in strict LIFO order so only topmost handles Escape', () => {
    assert.equal(getDialogStackDepth(), 0);

    pushDialogToStack('task-form-dialog');
    assert.equal(getDialogStackDepth(), 1);
    assert.equal(isTopDialogInStack('task-form-dialog'), true);

    pushDialogToStack('discard-confirm-dialog');
    assert.equal(getDialogStackDepth(), 2);
    assert.equal(isTopDialogInStack('task-form-dialog'), false);
    assert.equal(isTopDialogInStack('discard-confirm-dialog'), true);

    // Closing nested dialog restores topmost control to parent without closing parent
    removeDialogFromStack('discard-confirm-dialog');
    assert.equal(getDialogStackDepth(), 1);
    assert.equal(isTopDialogInStack('task-form-dialog'), true);

    removeDialogFromStack('task-form-dialog');
    assert.equal(getDialogStackDepth(), 0);
  });

  it('resolves Tab and Shift+Tab wrap targets inside modal focus boundaries', () => {
    const first = { id: 'first' } as unknown as HTMLElement;
    const middle = { id: 'middle' } as unknown as HTMLElement;
    const last = { id: 'last' } as unknown as HTMLElement;
    const focusables = [first, middle, last];

    // Forward Tab from middle does not intercept
    assert.equal(resolveFocusTrapTarget(focusables, middle, false), null);
    // Forward Tab from last wraps to first
    assert.equal(resolveFocusTrapTarget(focusables, last, false), first);
    // Forward Tab from outside wraps to first
    assert.equal(resolveFocusTrapTarget(focusables, null, false), first);

    // Backward Shift+Tab from middle does not intercept
    assert.equal(resolveFocusTrapTarget(focusables, middle, true), null);
    // Backward Shift+Tab from first wraps to last
    assert.equal(resolveFocusTrapTarget(focusables, first, true), last);
    // Backward Shift+Tab from outside wraps to last
    assert.equal(resolveFocusTrapTarget(focusables, null, true), last);
  });
});
