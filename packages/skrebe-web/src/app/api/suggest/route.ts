import { generateText } from 'ai';
import { NextRequest, NextResponse } from 'next/server';

import type { Variant } from '@/types';
import { checkAuthAndRateLimit, withRateLimitHeaders } from '@/lib/api-auth';
import { getGoogleModel, isGoogleAuthError } from '@/lib/google-model';

const MAX_TEXT_LENGTH = 5_000;

interface SuggestRequestBody {
  text?: string;
  context?: string;
  sourceText?: string;
  message?: string;
  ruleId?: string;
  variant?: Variant;
}

interface RawCandidate {
  text: string;
  confidence?: number;
}

function getSystemPrompt(variant: Variant): string {
  return `You are an expert in Cape Verdean Kriolu (Kabverdianu) with deep knowledge of ALUPEC orthography.
Your task: given a flagged text span, its context, and the quality issue, suggest 2-3 alternative translations that fix the issue.

Dialect: ${variant}
Follow ALUPEC orthography rules strictly.

Respond ONLY with a JSON array of objects, each with "text" (the alternative) and "confidence" (0.0-1.0).
Example: [{"text": "txeu", "confidence": 0.95}, {"text": "txeiu", "confidence": 0.7}]

Do NOT include any explanation, markdown, or text outside the JSON array.`;
}

/**
 * Parse the LLM response into validated candidates.
 * Returns an empty array if the response is not valid JSON or not an array.
 */
function parseCandidates(llmResponse: string): RawCandidate[] {
  try {
    const parsed = JSON.parse(llmResponse.trim());
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((c: { text?: string; confidence?: number }) => ({
        text: String(c.text ?? ''),
        confidence: typeof c.confidence === 'number' ? c.confidence : undefined,
      }))
      .filter((c) => c.text.length > 0);
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { model, byok } = getGoogleModel(request);

  try {
    let remaining = 0;
    let limit = 0;
    let resetAt = 0;

    if (!byok) {
      const authResult = await checkAuthAndRateLimit(request);
      if (authResult.errorResponse) return authResult.errorResponse;
      remaining = authResult.remaining;
      limit = authResult.limit;
      resetAt = authResult.resetAt;
    }

    const body = (await request.json()) as SuggestRequestBody;
    const { text, context, sourceText, message, ruleId, variant = 'Sotavento' } = body;

    if (!text || !context || !sourceText || !message || !ruleId) {
      return NextResponse.json(
        { error: 'Missing required fields: text, context, sourceText, message, ruleId' },
        { status: 400 }
      );
    }

    const totalLength = text.length + context.length + sourceText.length;
    if (totalLength > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Input exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit` },
        { status: 400 },
      );
    }

    if (!byok && !process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        { error: 'API key not configured' },
        { status: 500 }
      );
    }

    const { text: llmResponse } = await generateText({
      model,
      system: getSystemPrompt(variant),
      prompt: `Flagged text: "${text}"
Context: "${context}"
Source (English): "${sourceText}"
Issue: ${message} (rule: ${ruleId})

Suggest 2-3 ALUPEC-compliant alternatives:`,
      temperature: 0.5,
    });

    const response = NextResponse.json({
      candidates: parseCandidates(llmResponse),
      ...(byok && { byok: true }),
    });

    return byok ? response : withRateLimitHeaders(response, remaining, limit, resetAt);
  } catch (error) {
    if (byok && isGoogleAuthError(error)) {
      return NextResponse.json(
        { error: 'Invalid Gemini API key. Please check your key in Settings.' },
        { status: 401 },
      );
    }
    console.error('Suggest API error:', error);
    return NextResponse.json({ error: 'Suggestion generation failed' }, { status: 500 });
  }
}
