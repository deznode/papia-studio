import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { NextRequest, NextResponse } from "next/server";

import type { Variant } from "@/types";
import { checkAuthAndRateLimit, withRateLimitHeaders } from "@/lib/api-auth";

const MAX_TEXT_LENGTH = 5_000;

function getSystemPrompt(variant: Variant): string {
  return `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu).
Translate the provided English/Portuguese text into ${variant} Kriolu.
Follow the ALUPEC orthography standards where applicable.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.`;
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse, remaining, limit } =
      await checkAuthAndRateLimit(request);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const { text, variant = "Sotavento" } = body as {
      text?: string;
      variant?: Variant;
    };

    if (!text?.trim()) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Text exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit` },
        { status: 400 }
      );
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        { error: "API key not configured" },
        { status: 500 }
      );
    }

    const { text: translation } = await generateText({
      model: google("gemini-2.0-flash"),
      system: getSystemPrompt(variant),
      prompt: text,
      temperature: 0.3,
    });

    return withRateLimitHeaders(
      NextResponse.json({
        translation: translation.trim(),
        provider: "google",
      }),
      remaining,
      limit,
    );
  } catch (error) {
    console.error("Translation API error:", error);
    return NextResponse.json({ error: "Translation failed" }, { status: 500 });
  }
}
