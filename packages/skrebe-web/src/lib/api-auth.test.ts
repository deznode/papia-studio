import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}));

vi.mock('@/lib/rate-limit', () => ({
  rateLimit: vi.fn(),
  getClientIp: vi.fn(),
}));

import { checkAuthAndRateLimit, withRateLimitHeaders } from './api-auth';
import { createClient } from '@/lib/supabase/server';
import { rateLimit, getClientIp } from '@/lib/rate-limit';

function makeRequest(): NextRequest {
  return new NextRequest('http://localhost:3001/api/translate', {
    method: 'POST',
  });
}

describe('checkAuthAndRateLimit', () => {
  beforeEach(() => {
    vi.mocked(getClientIp).mockReturnValue('203.0.113.1');
  });

  it('rate-limits authenticated users at 50/day by user:{id} key', async () => {
    const mockUser = { id: 'user-123' };
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
    } as never);
    vi.mocked(rateLimit).mockReturnValue({
      allowed: true,
      remaining: 49,
      limit: 50,
      resetAt: Date.now() + 86_400_000,
      retryAfterSeconds: 0,
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(rateLimit).toHaveBeenCalledWith('user:user-123', 50, 86_400_000);
    expect(result.user).toBe(mockUser);
    expect(result.remaining).toBe(49);
    expect(result.limit).toBe(50);
    expect(result.errorResponse).toBeUndefined();
  });

  it('rate-limits anonymous users at 5/hr by ip:{ip} key', async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);
    vi.mocked(rateLimit).mockReturnValue({
      allowed: true,
      remaining: 4,
      limit: 5,
      resetAt: Date.now() + 3_600_000,
      retryAfterSeconds: 0,
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(rateLimit).toHaveBeenCalledWith('ip:203.0.113.1', 5, 3_600_000);
    expect(result.user).toBeNull();
    expect(result.remaining).toBe(4);
    expect(result.limit).toBe(5);
    expect(result.errorResponse).toBeUndefined();
  });

  it('returns 429 with "Daily limit reached" for authenticated users', async () => {
    const mockUser = { id: 'user-456' };
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }) },
    } as never);
    vi.mocked(rateLimit).mockReturnValue({
      allowed: false,
      remaining: 0,
      limit: 50,
      resetAt: Date.now() + 43_200_000,
      retryAfterSeconds: 43200,
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse!.status).toBe(429);
    const body = await result.errorResponse!.json();
    expect(body.error).toMatch(/Daily limit reached/);
  });

  it('returns 429 with "Demo limit reached" and sign-in prompt for anonymous users', async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);
    vi.mocked(rateLimit).mockReturnValue({
      allowed: false,
      remaining: 0,
      limit: 5,
      resetAt: Date.now() + 1_800_000,
      retryAfterSeconds: 1800,
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse!.status).toBe(429);
    const body = await result.errorResponse!.json();
    expect(body.error).toMatch(/Demo limit reached/);
    expect(body.error).toMatch(/Sign in/);
  });

  it('sets rate-limit headers on 429 response', async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);
    vi.mocked(rateLimit).mockReturnValue({
      allowed: false,
      remaining: 0,
      limit: 5,
      resetAt: 1700000000000,
      retryAfterSeconds: 3600,
    });

    const result = await checkAuthAndRateLimit(makeRequest());

    const headers = result.errorResponse!.headers;
    expect(headers.get('Retry-After')).toBe('3600');
    expect(headers.get('X-RateLimit-Limit')).toBe('5');
    expect(headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(headers.get('X-RateLimit-Reset')).toBe(String(Math.ceil(1700000000000 / 1000)));
  });
});

describe('withRateLimitHeaders', () => {
  it('sets X-RateLimit-Remaining and X-RateLimit-Limit on the response', () => {
    const response = NextResponse.json({ ok: true });
    const result = withRateLimitHeaders(response, 42, 50);

    expect(result.headers.get('X-RateLimit-Remaining')).toBe('42');
    expect(result.headers.get('X-RateLimit-Limit')).toBe('50');
  });

  it('returns the same response object', () => {
    const response = NextResponse.json({ ok: true });
    const result = withRateLimitHeaders(response, 0, 5);
    expect(result).toBe(response);
  });
});
