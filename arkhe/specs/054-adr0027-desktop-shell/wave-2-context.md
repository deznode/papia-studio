# Wave 2 Context — ADR-0027 Desktop Shell (Phase 1)

**Spec:** 054-adr0027-desktop-shell
**Wave:** 2 of 4 — Electron shell skeleton
**Branch:** `feat/adr0027-desktop-shell` (worktree)
**Date:** 2026-06-11

---

## Feature summary

Wave 2 lands the Electron half of ADR-0027 Phase 1: a new workspace-excluded `packages/desktop-shell`
that `loadURL()`s the hosted Skrebe/Papia web app (no renderer bundle), generates a per-launch loopback
token, and exposes exactly one preload bridge — `window.electronAPI.getLoopbackToken()` — to the
renderer. This is the producer side of the contract Wave 1's `lib/desktop/shell.ts` already consumes.

## Architecture (this wave)

- **New package `packages/desktop-shell`**, excluded from `pnpm-workspace.yaml` like `!packages/desktop`.
  Self-managed install via `pnpm install --ignore-workspace` (Electron stays out of the root install
  graph → web CI / Vercel untouched). No `zeromq`.
- **`electron.vite.config.ts`** declares **main + preload only** (no `renderer` key), `externalizeDepsPlugin`.
- **`main/token.ts`** — `crypto.randomBytes(32).toString("base64url")` (43-char), lazy singleton per
  launch; `registerLoopbackTokenHandler()` does `ipcMain.handle("papia:getLoopbackToken", …)`
  (idempotent via `removeHandler` first). `generateLoopbackToken()` is pure/testable.
- **`main/config.ts`** — `resolveTargetUrl({isPackaged, devUrl})` (pure): `DESKTOP_DEV_URL` (trimmed) →
  `http://localhost:3001` when `!isPackaged` → `https://papia.studio`. `getTargetUrl()` wraps it with
  the live `app.isPackaged` + `process.env`.
- **`main/window.ts`** — hardened chromeless `BrowserWindow` (`contextIsolation:true`,
  `nodeIntegration:false`, `sandbox:true`, `titleBarStyle:"hiddenInset"`, 1200×800, min 640×480,
  show-on-`ready-to-show`), `loadURL(getTargetUrl())`. No `loadFile`.
- **`main/index.ts`** — `fix-path` on darwin (dynamic ESM import), `whenReady` → register handler +
  createWindow, `activate` re-create, `window-all-closed` quit (non-darwin).
- **`preload/index.ts`** — `contextBridge.exposeInMainWorld("electronAPI", { getLoopbackToken })`;
  channel literal duplicated (not imported from `token.ts`, which would pull `ipcMain` into preload).

## Completed tasks

| Task | Title                                                  | Status                                                  |
| ---- | ------------------------------------------------------ | ------------------------------------------------------- |
| T-07 | Scaffold `packages/desktop-shell` (workspace-excluded) | COMPLETED                                               |
| T-08 | Main: token + config + window                          | COMPLETED                                               |
| T-09 | Preload `getLoopbackToken` bridge                      | COMPLETED                                               |
| T-10 | Launch + token e2e smoke                               | PENDING-MANUAL (wiring verified; GUI launch = user-run) |

## Files changed

```
M pnpm-workspace.yaml                                  (+ "!packages/desktop-shell")
A packages/desktop-shell/package.json                  (NEW)
A packages/desktop-shell/electron.vite.config.ts       (NEW — main+preload only)
A packages/desktop-shell/tsconfig.json                 (NEW)
A packages/desktop-shell/eslint.config.mjs             (NEW)
A packages/desktop-shell/.gitignore                    (NEW)
A packages/desktop-shell/src/main/index.ts             (NEW)
A packages/desktop-shell/src/main/token.ts             (NEW)
A packages/desktop-shell/src/main/config.ts            (NEW)
A packages/desktop-shell/src/main/window.ts            (NEW)
A packages/desktop-shell/src/preload/index.ts          (NEW)
```

(Plus self-managed `packages/desktop-shell/node_modules` + `pnpm-lock.yaml`, gitignored / package-local.)

## Quality gates (fresh evidence)

- **Build:** `electron-vite build` → `out/main/index.js` (3.70 kB) + `out/preload/index.js` (0.35 kB),
  **no renderer bundle** ("renderer config is missing" is the expected info note).
- **Typecheck:** `tsc --noEmit -p tsconfig.json` → clean (exit 0).
- **Lint:** `eslint src` → clean (exit 0).
- **Placeholders:** `grep TODO|FIXME|NotImplementedError src` → 0.
- **Handshake wiring (built output):** `out/main/index.js` contains `ipcMain` + `randomBytes` +
  `papia:getLoopbackToken`; `out/preload/index.js` contains `exposeInMainWorld` + `electronAPI` +
  `papia:getLoopbackToken`. Channel matches Wave 1 renderer `shell.ts`. `loadFile` count = 0.
- **Token shape:** `randomBytes(32).toString("base64url")` → 43 chars, URL-safe (`^[A-Za-z0-9_-]+$`).

## Confessions — Wave 2

### T-07: Scaffold

- **Shortcuts**: None.
- **Assumptions**: Mirrored the old `packages/desktop` toolchain versions (electron ^33, electron-vite
  ^3, electron-builder ^25) for known-good compatibility rather than latest.
- **Uncertainties**: None.
- **Deviations**: **`electron` placed in `devDependencies`, not `dependencies`** (task AC said deps
  `electron`). electron-builder convention: it embeds the runtime itself and reads it from devDeps;
  electron in `dependencies` corrupts the packaged asar. Review confirmed this is the correct call.
  Standalone install requires `--ignore-workspace` (bare `pnpm install` resolves to the workspace root
  and skips the excluded package) — README/T-07 verification updated to reflect this.

### T-08: Main modules

- **Shortcuts**: None.
- **Assumptions**: Prod host `https://papia.studio` — **unverified** (papia.studio vs Fly.io; carried
  over from Wave 1, flagged in plan.md Risks). Dev iterates via `DESKTOP_DEV_URL`/localhost:3001, so the
  skeleton is unaffected; confirm before a packaged build (Wave 4).
- **Uncertainties**: None.
- **Deviations**: `before-quit` hook omitted — nothing to tear down in Phase 1 (tray/shortcut cleanup
  arrives Wave 3); a no-op stub would be dead code. Review agreed. Split `resolveTargetUrl` (pure) from
  `getTargetUrl` (Electron-bound) for testability — a structuring choice beyond the literal AC.

### T-09: Preload

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: Channel literal `'papia:getLoopbackToken'` duplicated in `preload/index.ts` rather
  than imported from `token.ts` (importing would bundle `ipcMain` into the preload). Review confirmed
  correct; suggested extracting `src/shared/channels.ts` only once channels proliferate (Wave 3).

### T-10: Manual smoke

- **Shortcuts**: GUI launch not executed in this environment (non-interactive shell; Electron binary
  postinstall was sandboxed off). Wiring verified programmatically in the built output instead.
- **Assumptions**: With Wave 1's `useTranscribe` already spreading `getLoopbackHeaders()`, a successful
  token round-trip implies the `Authorization` header reaches the ASR POST.
- **Uncertainties**: Actual on-screen chromeless window + devtools token read + network-panel header
  remain user-observed (see "T-10 manual smoke" below).
- **Deviations**: Unit tests for `token.ts`/`config.ts` pure functions deferred (plan Testing Strategy
  item) — package is workspace-excluded so root `pnpm test` won't reach it. Backlogged for Wave 3.

## Wave Review Result

Single focused two-lens review (security-sensitive Electron wave), agent `core:code-reviewer`.
Verdict: **0 Critical, 2 Important (both fixed), all 4 confessions validated as correct calls.**

- **Important (fixed):** `resolveTargetUrl` accepted a whitespace-only `DESKTOP_DEV_URL` → blank
  window. Fixed by trimming the override (`opts.devUrl?.trim()`).
- **Important (fixed):** `ipcMain.handle` throws on a second registration (HMR/`app.relaunch()`). Fixed
  by `ipcMain.removeHandler(channel)` before `handle` (idempotent).
- **Spec compliance:** all of FR-001/002/009 PASS; channel matches across main/preload/renderer.
- **Security posture:** clean — `webSecurity` not disabled, `sandbox:true`, preload exposes exactly one
  method (no `ipcRenderer.on/send`, no fs/process), preload type matches renderer `shell.ts` at compile.

## T-10 manual smoke (user-run, to close the wave)

```bash
cd packages/desktop-shell
pnpm install --ignore-workspace          # if not already installed
pnpm approve-builds electron             # fetch the Electron binary (postinstall was sandboxed)
# Terminal A — start the web dev server (from repo root):  pnpm dev:web   # localhost:3001
# Terminal B (optional, for the ASR header check):         pnpm dev:inference  # 127.0.0.1:8000
DESKTOP_DEV_URL=http://localhost:3001 pnpm dev
```

Then verify:

1. A chromeless window (inset traffic lights) opens loading Skrebe.
2. In devtools console: `await window.electronAPI.getLoopbackToken()` → a 43-char base64url string.
3. Trigger an ASR transcribe on `/papia`; the POST to `:8000` carries `Authorization: Bearer …` in the
   network panel (the health GET does not).

Record the result here when run.

## Next wave (Wave 3 — Native capability layer)

SELECTED: T-11 (system tray + hide-to-tray), T-12 (global hotkey summon), T-13 (`papia://` deep links +
single-instance lock), T-14 (window size/position persistence). All depend only on T-08. Wave 3 should
add the `before-quit`/`will-quit` cleanup (unregister shortcuts, destroy tray) deferred here, and is the
natural point to (a) extract `src/shared/channels.ts` if channels grow and (b) add the deferred
`token.ts`/`config.ts` unit tests.

## Resume

```
/core:develop @arkhe/specs/054-adr0027-desktop-shell/
```

Worktree: `.claude/worktrees/adr0027-desktop-shell` (branch `feat/adr0027-desktop-shell`).
Note: Wave 1 + Wave 2 changes are not yet committed.
