/**
 * ASR Configuration and Backend URL Resolution
 */

import type { BackendMode } from "./types";

const STORAGE_KEY = "papia-asr-backend-mode";

const BACKEND_URLS: Record<BackendMode, string> = {
  local: "http://localhost:8000",
  cloud: "https://papia-asr.modal.run", // Future Modal endpoint
};

/**
 * Get the current backend mode from localStorage
 * Defaults to 'local' for offline-first experience
 */
export function getBackendMode(): BackendMode {
  if (typeof window === "undefined") return "local";
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "cloud" ? "cloud" : "local";
}

/**
 * Set the backend mode in localStorage
 */
export function setBackendMode(mode: BackendMode): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, mode);
}

/**
 * Get the backend URL for the current mode
 */
export function getBackendUrl(): string {
  return BACKEND_URLS[getBackendMode()];
}

/**
 * Get the transcription endpoint URL
 */
export function getTranscribeUrl(): string {
  return `${getBackendUrl()}/api/transcribe`;
}

/**
 * Get the health check endpoint URL
 */
export function getHealthUrl(): string {
  return `${getBackendUrl()}/api/health`;
}

/**
 * Check if the backend is available by hitting the health endpoint
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const response = await fetch(getHealthUrl(), {
      method: "GET",
      signal: AbortSignal.timeout(3000), // 3 second timeout
    });
    return response.ok;
  } catch {
    return false;
  }
}
