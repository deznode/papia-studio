import { useEffect } from 'react';

/**
 * Reference-counting body scroll lock.
 * Multiple overlays can lock simultaneously; scroll is only restored
 * when all locks are released.
 */
let lockCount = 0;

function lock() {
  lockCount++;
  if (lockCount === 1) {
    document.body.style.overflow = 'hidden';
  }
}

function unlock() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = '';
  }
}

/** Reset lock count — only for testing. */
export function _resetLockCount(): void {
  lockCount = 0;
  document.body.style.overflow = '';
}

export function useBodyScrollLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    lock();
    return () => unlock();
  }, [enabled]);
}
