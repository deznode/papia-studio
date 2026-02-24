import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

// The store is module-level, so we need to isolate tests.
// We'll re-import the module fresh for store-dependent tests.
import { rateLimit, getClientIp } from './rate-limit';

describe('rateLimit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows requests under the limit', () => {
    const key = 'test:allow';
    const result = rateLimit(key, 3, 60_000);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2);
    expect(result.limit).toBe(3);
    expect(result.retryAfterSeconds).toBe(0);
  });

  it('decrements remaining on each call', () => {
    const key = 'test:decrement';
    const r1 = rateLimit(key, 3, 60_000);
    expect(r1.remaining).toBe(2);

    const r2 = rateLimit(key, 3, 60_000);
    expect(r2.remaining).toBe(1);

    const r3 = rateLimit(key, 3, 60_000);
    expect(r3.remaining).toBe(0);
  });

  it('blocks when limit is reached', () => {
    const key = 'test:block';
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);

    const result = rateLimit(key, 2, 60_000);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('provides correct resetAt when blocked', () => {
    const key = 'test:resetAt';
    const windowMs = 60_000;
    const now = Date.now();

    rateLimit(key, 1, windowMs);
    const result = rateLimit(key, 1, windowMs);

    expect(result.allowed).toBe(false);
    // resetAt should be approximately now + windowMs (the oldest timestamp + window)
    expect(result.resetAt).toBeGreaterThanOrEqual(now);
    expect(result.resetAt).toBeLessThanOrEqual(now + windowMs + 100);
  });

  it('provides correct retryAfterSeconds when blocked', () => {
    const key = 'test:retry';
    const windowMs = 120_000; // 2 minutes

    rateLimit(key, 1, windowMs);

    // Advance 30 seconds
    vi.advanceTimersByTime(30_000);

    const result = rateLimit(key, 1, windowMs);
    expect(result.allowed).toBe(false);
    // Should be approximately 90 seconds (120 - 30)
    expect(result.retryAfterSeconds).toBe(90);
  });

  it('prunes expired timestamps and allows new requests', () => {
    const key = 'test:prune';
    const windowMs = 60_000;

    // Use up the limit
    rateLimit(key, 2, windowMs);
    rateLimit(key, 2, windowMs);

    // Blocked now
    expect(rateLimit(key, 2, windowMs).allowed).toBe(false);

    // Advance past the window
    vi.advanceTimersByTime(windowMs + 1);

    // Should be allowed again
    const result = rateLimit(key, 2, windowMs);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(1);
  });
});

describe('getClientIp', () => {
  function makeRequest(headers: Record<string, string>): NextRequest {
    return new NextRequest('http://localhost:3001/test', { headers });
  }

  it('returns fly-client-ip when present', () => {
    const req = makeRequest({ 'fly-client-ip': '203.0.113.1' });
    expect(getClientIp(req)).toBe('203.0.113.1');
  });

  it('trims fly-client-ip whitespace', () => {
    const req = makeRequest({ 'fly-client-ip': '  203.0.113.2  ' });
    expect(getClientIp(req)).toBe('203.0.113.2');
  });

  it('prefers fly-client-ip over x-forwarded-for', () => {
    const req = makeRequest({
      'fly-client-ip': '203.0.113.1',
      'x-forwarded-for': '198.51.100.1',
    });
    expect(getClientIp(req)).toBe('203.0.113.1');
  });

  it('returns rightmost non-private IP from x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '198.51.100.1, 10.0.0.1, 203.0.113.5',
    });
    expect(getClientIp(req)).toBe('203.0.113.5');
  });

  it('skips private 10.x IPs in x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '198.51.100.1, 10.0.0.1',
    });
    expect(getClientIp(req)).toBe('198.51.100.1');
  });

  it('skips private 192.168.x IPs in x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '203.0.113.1, 192.168.1.1',
    });
    expect(getClientIp(req)).toBe('203.0.113.1');
  });

  it('skips private 172.16-31.x IPs in x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '203.0.113.1, 172.16.0.1',
    });
    expect(getClientIp(req)).toBe('203.0.113.1');
  });

  it('does not treat 172.32.x as private', () => {
    const req = makeRequest({
      'x-forwarded-for': '172.32.0.1',
    });
    expect(getClientIp(req)).toBe('172.32.0.1');
  });

  it('skips ::1 loopback in x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '198.51.100.1, ::1',
    });
    expect(getClientIp(req)).toBe('198.51.100.1');
  });

  it('skips 127.x loopback in x-forwarded-for', () => {
    const req = makeRequest({
      'x-forwarded-for': '198.51.100.1, 127.0.0.1',
    });
    expect(getClientIp(req)).toBe('198.51.100.1');
  });

  it('returns unknown when no headers present', () => {
    const req = makeRequest({});
    expect(getClientIp(req)).toBe('unknown');
  });

  it('returns unknown when all IPs are private', () => {
    const req = makeRequest({
      'x-forwarded-for': '10.0.0.1, 192.168.0.1, 127.0.0.1',
    });
    expect(getClientIp(req)).toBe('unknown');
  });
});
