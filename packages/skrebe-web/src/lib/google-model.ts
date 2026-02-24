import { google, createGoogleGenerativeAI } from '@ai-sdk/google';
import type { NextRequest } from 'next/server';
import { BYOK_HEADER } from '@/lib/rate-limit-config';

const MODEL_ID = 'gemini-2.0-flash';
const GEMINI_KEY_PATTERN = /^AIza[\w-]{35}$/;

interface GoogleModelResult {
  model: ReturnType<typeof google>;
  byok: boolean;
}

export function getGoogleModel(request: NextRequest): GoogleModelResult {
  const userApiKey = request.headers.get(BYOK_HEADER);

  if (userApiKey && GEMINI_KEY_PATTERN.test(userApiKey)) {
    const customGoogle = createGoogleGenerativeAI({ apiKey: userApiKey });
    return { model: customGoogle(MODEL_ID), byok: true };
  }

  return { model: google(MODEL_ID), byok: false };
}

export function isGoogleAuthError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return (
      msg.includes('api key not valid') ||
      msg.includes('unauthorized') ||
      msg.includes('permission denied')
    );
  }
  return false;
}
