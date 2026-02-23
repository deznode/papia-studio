import { useSyncExternalStore } from 'react';
import type { RateLimitInfo } from '@/services/translationService';

type Listener = () => void;

let quota: RateLimitInfo | null = null;
const listeners = new Set<Listener>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function setQuota(info: RateLimitInfo) {
  quota = info;
  emitChange();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return quota;
}

export function useQuota(): RateLimitInfo | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
