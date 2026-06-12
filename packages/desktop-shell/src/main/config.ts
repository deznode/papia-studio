/**
 * Target-URL resolution (ADR-0027 Phase 1, FR-001).
 *
 * The shell loads the canonical hosted web app; a dev override lets it point at
 * the local Next.js dev server during iteration.
 */
import { app } from "electron";

/**
 * Production deployment the shell loads by default.
 *
 * NOTE: the exact prod host is still unverified (papia.studio vs Fly.io — see
 * spec.md Assumptions / plan.md Risks). Confirm before shipping a packaged build
 * (Wave 4 / ADR Phase 2). Dev iteration uses {@link DEFAULT_DEV_URL}.
 */
export const PROD_TARGET_URL = "https://papia.studio";

/** Dev server the shell loads when unpackaged (or via `DESKTOP_DEV_URL`). */
export const DEFAULT_DEV_URL = "http://localhost:3001";

/**
 * Resolve the URL the shell window should load.
 *
 * Precedence:
 *   1. `devUrl` (the `DESKTOP_DEV_URL` env override — any environment)
 *   2. {@link DEFAULT_DEV_URL} when the app is not packaged (`electron-vite dev`)
 *   3. {@link PROD_TARGET_URL} (packaged production build)
 *
 * Pure logic split from the Electron lookup so it is unit-testable.
 */
export function resolveTargetUrl(opts: {
  isPackaged: boolean;
  devUrl?: string;
}): string {
  // Trim so a stray-whitespace env value (trailing newline, accidental spaces)
  // doesn't slip past as a "valid" override and hand loadURL a blank target.
  const devUrl = opts.devUrl?.trim();
  if (devUrl) return devUrl;
  if (!opts.isPackaged) return DEFAULT_DEV_URL;
  return PROD_TARGET_URL;
}

/** Resolve the target URL from the live Electron app + `process.env`. */
export function getTargetUrl(): string {
  return resolveTargetUrl({
    isPackaged: app.isPackaged,
    devUrl: process.env.DESKTOP_DEV_URL,
  });
}
