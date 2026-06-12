/**
 * ASR Configuration and Backend URL Resolution
 */

import { getLoopbackToken } from "@/lib/desktop/shell";

import type { BackendMode } from "./types";

const STORAGE_KEY = "papia-asr-backend-mode";

const BACKEND_URLS: Record<BackendMode, string> = {
  // Loopback literal (not `localhost`): the sidecar binds 127.0.0.1, and the
  // production CSP `connect-src` only allows `http://127.0.0.1:8000`. `localhost`
  // and `127.0.0.1` are distinct CSP origins — using `localhost` here would be
  // blocked in the desktop shell's production build (ADR-0027 §3).
  local: "http://127.0.0.1:8000",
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
 * Auth headers for sidecar requests.
 *
 * Inside the desktop shell (ADR-0027) this returns the loopback bearer token so
 * the managed sidecar can authenticate the request. In a normal browser tab it
 * returns `{}` — sidecar requests stay byte-identical to the pre-ADR-0027 behavior.
 *
 * Note: only the transcribe POST carries this; the health check stays
 * unauthenticated (it's the Phase-2 pre-auth supervision target).
 */
export async function getLoopbackHeaders(): Promise<HeadersInit> {
  const token = await getLoopbackToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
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
