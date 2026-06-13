# Wave 3 Context — IPC + renderer status

**Spec:** 055-adr0027-managed-sidecar · **Architecture:** Option B (plan.md)
**Completed:** 2026-06-13 · **Wave:** 3 of 4

---

## Feature summary

The managed-sidecar lifecycle status now reaches the renderer: the main process
pushes transitions over IPC, the preload exposes a narrow status surface, and the
`/papia` route renders a `SidecarStatusBanner` for the unmanaged / unhealthy /
restarting / unavailable states. The ASR transcribe POST was confirmed to already
carry the loopback Bearer token (FR-007).

## Architecture overview (this wave)

- **`desktop-shell/src/main/sidecar-ipc.ts` (new)** — `papia:getSidecarStatus`
  (invoke/pull) + `papia:sidecarStatusChanged` (main→renderer push on every
  `state.onStatusChange` transition). Payload = status string only (no token/PID/
  path). Idempotent registration; registered in `index.ts` after `createWindow()`,
  pushing to `getContentWebContents`.
- **`desktop-shell/src/preload/index.ts`** — `electronAPI` extended with
  `getSidecarStatus()` + `onSidecarStatus(cb) => unsubscribe`; `getLoopbackToken`
  unchanged; `contextIsolation`/`sandbox` posture preserved. `SidecarStatus` is a
  type-only import (erased — no main-module runtime pulled into preload).
- **`skrebe-web/src/lib/desktop/shell.ts`** — `SidecarStatus` union exported;
  `PapiaElectronAPI` extended (new methods optional → Phase-1-shell tolerant);
  `getSidecarStatus()` / `onSidecarStatus()` SSR-safe no-ops outside the shell.
- **`skrebe-web/src/lib/desktop/use-sidecar-status.ts` (new)** — `useSidecarStatus()`
  hook: pull on mount + subscribe to pushes; `null` outside the shell.
- **`skrebe-web/src/components/papia/SidecarStatusBanner.tsx` (new)** — connected
  `SidecarStatusBanner` (hook) + pure `SidecarStatusBannerView` (status prop).
  Renders null for healthy/starting/stopped/no-shell; `role="status"` live region.
  Mounted on the `/papia` page.

## Tasks completed

| Task | Title                                                   | Status    |
| ---- | ------------------------------------------------------- | --------- |
| T-13 | sidecar-ipc.ts channels + main registration             | COMPLETED |
| T-14 | preload surface getSidecarStatus / onSidecarStatus      | COMPLETED |
| T-15 | renderer shell.ts wrappers + SidecarStatus type + tests | COMPLETED |
| T-16 | SidecarStatusBanner + ASR token-send verify             | COMPLETED |
| T-17 | renderer status tests                                   | COMPLETED |

## Quality gates (fresh evidence)

- **skrebe-web vitest:** `Test Files 141 passed (141) · Tests 1554 passed (1554)`
  (shell.test + SidecarStatusBanner + full suite).
- **skrebe-web typecheck:** `tsc --noEmit` exit 0 · **lint:** eslint clean (after `--fix`).
- **desktop-shell:** typecheck exit 0 · vitest 32 passed · eslint clean.
- **No placeholders** in the new files.

## Acceptance-criteria evidence

- Pull handler returns `getStatus()`: `sidecar-ipc.ts` `ipcMain.handle`.
- Transition → `webContents.send`: `sidecar-ipc.ts` `onStatusChange` subscription.
- Idempotent registration (HMR-safe): `removeHandler` + `unsubscribe?.()`.
- Preload exposes the two methods via contextBridge; `getLoopbackToken` unchanged.
- `PapiaElectronAPI` extended; `SidecarStatus` exported; wrappers SSR-safe no-op —
  `shell.test.ts` `getSidecarStatus`/`onSidecarStatus` no-shell + Phase-1-shell paths.
- Banner per state + null when healthy/outside shell: `SidecarStatusBanner.test.tsx`.
- **FR-007 token-send (verified, not added):** `useTranscribe.ts:74` already attaches
  `getLoopbackHeaders()` (`Authorization: Bearer <token>`) to the `POST /api/transcribe`.
  A browser tab sends no token (`getLoopbackToken()` → null → `{}` headers) → 401 by W1 auth.

## Confessions

### T-14: preload

- **Assumptions**: `import type { SidecarStatus }` from `../main/sidecar/state` is
  fully erased at build, so no main-process (`ipcMain`/`node:events`) runtime leaks
  into the sandboxed preload. Channel literals are duplicated (not imported) per the
  existing pattern.

### T-15: shell.ts

- **Shortcuts**: The new methods are **optional** on `PapiaElectronAPI` so a Phase-1
  shell (token only, no status methods) is handled — the wrappers `typeof`-guard
  each method and no-op when absent.

### T-16: banner + token-send

- **Deviations**: FR-007's "add it if missing" was a **no-op** — the Bearer attach
  already shipped in Phase 1's `useTranscribe`/`getLoopbackHeaders`. Verified, not
  re-added. Full in-shell-200-vs-browser-tab-401 round trip is exercised in Wave 4 (T-18).
- **Shortcuts**: Banner copy is provisional product prose; not design-reviewed.
  Split into a pure `SidecarStatusBannerView` for prop-driven testing without
  mocking the shell.

### T-17: tests

- **Shortcuts**: Used plain DOM assertions (`textContent`, `getAttribute`,
  `container.innerHTML`) rather than jest-dom matchers, which are not globally
  registered in this suite (`toHaveAttribute` threw "Invalid Chai property").

## Git state

- **Branch:** `docs/adr0027-phase2-design`
- **New:** `desktop-shell/src/main/sidecar-ipc.ts`;
  `skrebe-web/src/lib/desktop/use-sidecar-status.ts`;
  `skrebe-web/src/components/papia/SidecarStatusBanner.tsx` (+ test)
- **Modified:** `desktop-shell/{index.ts,preload/index.ts}`;
  `skrebe-web/{shell.ts,shell.test.ts,papia/index.ts,papia/page.tsx}`

## Next wave — Wave 4 (E2E verification + docs)

T-18 end-to-end verify (in-shell 200 vs browser-tab 401; zombie-free quit;
adopt-if-healthy; supervisor restart) · T-19 docs (CLAUDE.md, ADR-0027 OQ4/OQ5,
design-doc status) · T-20 finalize (spec → Complete, CHANGELOG, final wave context).

## Resume

```
/core:develop @arkhe/specs/055-adr0027-managed-sidecar/
```
