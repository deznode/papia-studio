
import { GoogleGenAI } from "@google/genai";
import { Variant } from "../types";

let ai: GoogleGenAI | null = null;

const getAI = (): GoogleGenAI | null => {
  if (ai) return ai;
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) return null;
  ai = new GoogleGenAI({ apiKey });
  return ai;
};

export const isAIAvailable = (): boolean => {
  return !!(process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.API_KEY);
};

export const getKrioluTranslation = async (
  text: string,
  variant: Variant = 'Sotavento'
): Promise<string> => {
  if (!text.trim()) return "";

  const client = getAI();
  if (!client) {
    return "Translation unavailable: API key not configured.";
  }
  
  const systemInstruction = `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu). 
  Translate the provided English/Portuguese text into ${variant} Kriolu. 
  Follow the ALUPEC orthography standards where applicable. 
  Maintain the markdown formatting of the original text. 
  Only provide the translation, no extra commentary.`;

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.0-flash",
      contents: text,
      config: {
        systemInstruction,
        temperature: 0.3,
        topP: 0.95,
      },
    });

    return response.text?.trim() || "Translation failed. Please try again.";
  } catch (error) {
    console.error("Gemini Translation Error:", error);
    return "Error: Could not connect to the translation service.";
  }
};

export const refineTranslation = async (text: string, instructions: string): Promise<string> => {
  const client = getAI();
  if (!client) {
    return text;
  }

  const systemInstruction = `You are an editor for Cape Verdean Kriolu.
  Refine the following Kriolu text based on these user instructions: "${instructions}".
  Ensure the tone is appropriate and orthography is correct.`;

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.0-flash",
      contents: text,
      config: {
        systemInstruction,
      },
    });
    return response.text?.trim() || text;
  } catch (error) {
    console.error("Refinement Error:", error);
    return text;
  }
};
