import { generateText } from 'ai';
import { NextRequest, NextResponse } from 'next/server';

import type { Variant } from '@/types';
import { checkAuthAndRateLimit, withRateLimitHeaders } from '@/lib/api-auth';
import { getGoogleModel, isGoogleAuthError } from '@/lib/google-model';

const MAX_TEXT_LENGTH = 5_000;

interface TranslateRequestBody {
  text?: string;
  variant?: Variant;
}

function getSystemPrompt(variant: Variant): string {
  return `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu).
Translate the provided English/Portuguese text into ${variant} Kriolu.
Follow the ALUPEC orthography standards where applicable.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.`;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { model, byok } = getGoogleModel(request);

  try {
    const quota = byok ? null : await checkAuthAndRateLimit(request);
    if (quota?.errorResponse) return quota.errorResponse;

    const body = (await request.json()) as TranslateRequestBody;
    const { text, variant = 'Sotavento' } = body;

    if (!text?.trim()) {
      return NextResponse.json({ error: 'No text provided' }, { status: 400 });
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Text exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit` },
        { status: 400 }
      );
    }

    if (!byok && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        { error: 'API key not configured' },
        { status: 500 }
      );
    }

    const { text: translation } = await generateText({
      model,
      system: getSystemPrompt(variant),
      prompt: text,
      temperature: 0.3,
    });

    const response = NextResponse.json({
      translation: translation.trim(),
      provider: 'google',
      ...(byok && { byok: true }),
    });

    return quota
      ? withRateLimitHeaders(response, quota.remaining, quota.limit, quota.resetAt)
      : response;
  } catch (error) {
    if (byok && isGoogleAuthError(error)) {
      return NextResponse.json(
        { error: 'Invalid Gemini API key. Please check your key in Settings.' },
        { status: 401 }
      );
    }
    console.error('Translation API error:', error);
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
