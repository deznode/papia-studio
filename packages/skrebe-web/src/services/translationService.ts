import type { Variant } from "@/types";

export interface TranslationResult {
  translation: string;
  provider: string;
}

export async function translateToKriolu(
  text: string,
  variant: Variant = "Sotavento"
): Promise<TranslationResult> {
  if (!text.trim()) {
    return { translation: "", provider: "none" };
  }

  const response = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, variant }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Translation failed");
  }

  return response.json();
}

/** @deprecated Use `translateToKriolu` instead */
export const getKrioluTranslation = async (
  text: string,
  variant: Variant = "Sotavento"
): Promise<string> => {
  const result = await translateToKriolu(text, variant);
  return result.translation;
};
