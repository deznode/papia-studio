import { useSyncExternalStore } from 'react';
import type { RateLimitInfo } from '@/lib/rate-limit-headers';

type Listener = () => void;

const STORAGE_KEY = 'skrebe:quota';

function loadQuota(): RateLimitInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RateLimitInfo;
    if (
      typeof parsed.remaining !== 'number' ||
      typeof parsed.limit !== 'number' ||
      typeof parsed.resetAt !== 'number'
    ) {
      return null;
    }
    // Discard if the quota window has expired
    if (Date.now() > parsed.resetAt * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

let quota: RateLimitInfo | null = loadQuota();
const listeners = new Set<Listener>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function setQuota(info: RateLimitInfo) {
  quota = info;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(info));
  } catch {
    // Storage full or unavailable — continue without persistence
  }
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
