import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@/lib/api-auth', () => ({
  checkAuthAndRateLimit: vi.fn(),
  withRateLimitHeaders: vi.fn((response: unknown) => response),
}));

vi.mock('ai', () => ({
  generateText: vi.fn(),
}));

vi.mock('@ai-sdk/google', () => ({
  google: vi.fn(() => 'mock-model'),
}));

import { POST } from './route';
import { checkAuthAndRateLimit, withRateLimitHeaders } from '@/lib/api-auth';
import { generateText } from 'ai';

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest('http://localhost:3001/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/translate', () => {
  const originalEnv = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  beforeEach(() => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'test-key';
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      user: null,
      remaining: 4,
      limit: 5,
    });
    vi.mocked(generateText).mockReset();
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalEnv;
    } else {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    }
  });

  it('returns rate-limit errorResponse when blocked', async () => {
    const errorResponse = NextResponse.json(
      { error: 'Rate limited' },
      { status: 429 },
    );
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      user: null,
      remaining: 0,
      limit: 5,
      errorResponse,
    });

    const res = await POST(makeRequest({ text: 'Hello' }));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe('Rate limited');
  });

  it('returns 400 when text is empty', async () => {
    const res = await POST(makeRequest({ text: '' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/no text/i);
  });

  it('returns 400 when text is whitespace-only', async () => {
    const res = await POST(makeRequest({ text: '   ' }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/no text/i);
  });

  it('returns 400 when text exceeds 5,000 characters', async () => {
    const longText = 'a'.repeat(5001);
    const res = await POST(makeRequest({ text: longText }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/5,000 character limit/);
  });

  it('returns 500 when API key is not configured', async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    const res = await POST(makeRequest({ text: 'Hello' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/API key/i);
  });

  it('returns 200 with translation on success', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: '  Ola  ',
    } as never);

    const res = await POST(makeRequest({ text: 'Hello', variant: 'Sotavento' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.translation).toBe('Ola');
    expect(body.provider).toBe('google');
  });

  it('calls withRateLimitHeaders on successful response', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: 'Ola',
    } as never);

    await POST(makeRequest({ text: 'Hello' }));

    expect(withRateLimitHeaders).toHaveBeenCalledWith(
      expect.any(NextResponse),
      4,
      5,
    );
  });

  it('returns 500 when generateText throws', async () => {
    vi.mocked(generateText).mockRejectedValue(new Error('API failure'));

    const res = await POST(makeRequest({ text: 'Hello' }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/translation failed/i);
  });
});
