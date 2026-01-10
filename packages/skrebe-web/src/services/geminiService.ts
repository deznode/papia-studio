
import { GoogleGenAI } from "@google/genai";
import { Variant } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const getKrioluTranslation = async (
  text: string, 
  variant: Variant = 'Sotavento'
): Promise<string> => {
  if (!text.trim()) return "";
  
  const systemInstruction = `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu). 
  Translate the provided English/Portuguese text into ${variant} Kriolu. 
  Follow the ALUPEC orthography standards where applicable. 
  Maintain the markdown formatting of the original text. 
  Only provide the translation, no extra commentary.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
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
  const systemInstruction = `You are an editor for Cape Verdean Kriolu. 
  Refine the following Kriolu text based on these user instructions: "${instructions}". 
  Ensure the tone is appropriate and orthography is correct.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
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
