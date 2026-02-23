import type { NextRequest } from 'next/server';

const MAX_STORE_SIZE = 10_000;
const CLEANUP_INTERVAL_MS = 60_000;

interface RateLimitEntry {
  timestamps: number[];
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const store = new Map<string, RateLimitEntry>();

// Periodic cleanup of expired entries
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

function startCleanup() {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      // Remove entries with no valid timestamps in the last 24h (max window)
      const cutoff = now - 24 * 60 * 60 * 1000;
      entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
      if (entry.timestamps.length === 0) {
        store.delete(key);
      }
    }
  }, CLEANUP_INTERVAL_MS);
  // Don't keep the process alive just for cleanup
  cleanupTimer.unref?.();
}

startCleanup();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;

  let entry = store.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(key, entry);
  }

  // Evict timestamps outside the window
  entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

  // Size-based eviction: if over cap, delete oldest entries
  if (store.size > MAX_STORE_SIZE) {
    const keysToDelete = Array.from(store.keys()).slice(
      0,
      store.size - MAX_STORE_SIZE + 100,
    );
    for (const k of keysToDelete) {
      store.delete(k);
    }
  }

  const count = entry.timestamps.length;

  if (count >= limit) {
    const oldestInWindow = entry.timestamps[0]!;
    const resetAt = oldestInWindow + windowMs;
    return {
      allowed: false,
      remaining: 0,
      limit,
      resetAt,
      retryAfterSeconds: Math.ceil((resetAt - now) / 1000),
    };
  }

  entry.timestamps.push(now);

  return {
    allowed: true,
    remaining: limit - count - 1,
    limit,
    resetAt: now + windowMs,
    retryAfterSeconds: 0,
  };
}

const PRIVATE_IP_PREFIXES = ['10.', '172.16.', '172.17.', '172.18.', '172.19.', '172.20.', '172.21.', '172.22.', '172.23.', '172.24.', '172.25.', '172.26.', '172.27.', '172.28.', '172.29.', '172.30.', '172.31.', '192.168.', '127.', '::1'];

function isPrivateIp(ip: string): boolean {
  return PRIVATE_IP_PREFIXES.some((prefix) => ip.startsWith(prefix));
}

export function getClientIp(request: NextRequest): string {
  // Fly.io sets fly-client-ip (not client-spoofable)
  const flyClientIp = request.headers.get('fly-client-ip');
  if (flyClientIp) return flyClientIp.trim();

  // Fallback: rightmost non-private IP from X-Forwarded-For
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const ips = xff.split(',').map((ip) => ip.trim());
    // Iterate from right (most trusted) to left (client-controlled)
    for (let i = ips.length - 1; i >= 0; i--) {
      const ip = ips[i]!;
      if (ip && !isPrivateIp(ip)) return ip;
    }
  }

  return 'unknown';
}
