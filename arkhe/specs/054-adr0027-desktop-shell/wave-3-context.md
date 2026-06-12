# Wave 3 Context — ADR-0027 Desktop Shell (Phase 1)

**Spec:** 054-adr0027-desktop-shell
**Wave:** 3 of 4 — Native capability layer
**Branch:** `feat/adr0027-desktop-shell` (worktree)
**Date:** 2026-06-11

---

## Feature summary

Wave 3 adds the native OS layer on top of the Wave 2 shell skeleton: a menu-bar tray with
hide-to-tray, a global summon hotkey, `papia://` deep links with a single-instance lock, and
best-effort window size/position persistence. The hardened renderer surface is unchanged — deep links
route through main-process `loadURL`, so the preload still exposes exactly `getLoopbackToken`.

## Architecture (this wave)

- **`main/lifecycle.ts`** (new) — shared `markQuitting()`/`isQuitting()` real-quit flag. Distinguishes
  a close-to-hide from a genuine quit; set by the tray Quit item and `before-quit`.
- **`main/tray.ts`** (new, FR-006) — `Tray` from a `*-Template` `nativeImage` (`setTemplateImage(true)`);
  menu Show/Hide + Quit; tray click toggles visibility. `destroyTray()` on `will-quit`.
- **`main/shortcuts.ts`** (new, FR-007) — `globalShortcut.register('CommandOrControl+Shift+P', showMainWindow)`;
  failure logged + non-fatal; `unregisterAll()` on `will-quit`.
- **`main/protocol.ts`** (new, FR-008) — `setAsDefaultProtocolClient('papia')`,
  `requestSingleInstanceLock()`, `open-url` (macOS) + `second-instance` (Win/Linux argv) routing, and a
  `pendingDeepLink` cold-start buffer. **Deep-link contract:** `papia://<path>` → same-origin route on
  the loaded app. `routeDeepLink` strips the scheme + all leading slashes, prepends `/`, and does
  `new URL('/' + rest, getTargetUrl())` — pinning the result to the target ORIGIN (a deep link can't
  navigate the shell off-origin), inside a try/catch (a malformed link is logged + ignored, never crashes).
- **`main/window.ts`** (rewritten, FR-006/FR-009/T-14) — close-to-hide (preventDefault + `hide()` unless
  `isQuitting()`); bounds persisted to `window-state.json` under `app.getPath('userData')` on
  `resized`/`moved`/close, restored on launch; size clamped to the 640×480 minimum and off-screen
  positions dropped via `screen.getDisplayMatching`; `showMainWindow()` helper (restore+show+focus,
  recreate if destroyed).
- **`main/index.ts`** (rewritten) — single-instance lock acquired at top level (2nd instance → `app.quit()`);
  `whenReady` wires token handler + window + tray + shortcuts + flushes any pending deep link; `activate`
  re-shows (or recreates) the window; **`before-quit` → `markQuitting()`**, **`will-quit` →
  `unregisterShortcuts()` + `destroyTray()`** (the teardown hook deferred in Wave 2, now real).
- **`build/tray-Template.png`** + **`build/make-tray-icon.mjs`** — a reproducible 22×22 monochrome
  placeholder dot (black with alpha; macOS recolors templates for light/dark menu bars).

## Completed tasks

| Task | Title                                   | Status    |
| ---- | --------------------------------------- | --------- |
| T-11 | System tray + hide-to-tray              | COMPLETED |
| T-12 | Global hotkey (summon)                  | COMPLETED |
| T-13 | `papia://` deep links + single-instance | COMPLETED |
| T-14 | Window size/position persistence        | COMPLETED |

## Files changed

```
A packages/desktop-shell/src/main/lifecycle.ts        (NEW)
A packages/desktop-shell/src/main/tray.ts             (NEW)
A packages/desktop-shell/src/main/shortcuts.ts        (NEW)
A packages/desktop-shell/src/main/protocol.ts         (NEW)
M packages/desktop-shell/src/main/window.ts           (close-to-hide + bounds persistence + clamp)
M packages/desktop-shell/src/main/index.ts            (single-instance, native wiring, teardown)
A packages/desktop-shell/build/tray-Template.png      (NEW — generated 22×22 asset)
A packages/desktop-shell/build/make-tray-icon.mjs     (NEW — icon generator)
```

## Quality gates (fresh evidence)

- **Build:** `electron-vite build` → `out/main/index.js` (9.03 kB) + `out/preload/index.js` (0.35 kB), no renderer.
- **Typecheck:** `tsc --noEmit -p tsconfig.json` → clean.
- **Lint:** `eslint src` → clean.
- **Placeholders:** `grep TODO|FIXME|NotImplementedError src` → 0.
- **AC greps:** `new Tray`/`Template` in tray.ts ✓; `globalShortcut` in shortcuts.ts ✓;
  `setAsDefaultProtocolClient` + `requestSingleInstanceLock` + `open-url` in protocol.ts ✓;
  `getPath('userData')` + `getBounds` in window.ts ✓; `before-quit`/`will-quit` in index.ts ✓.
- **Asset:** `tray-Template.png` validated — 22×22 8-bit RGBA, PNG signature OK.

## Confessions — Wave 3

### T-11: Tray

- **Shortcuts**: None.
- **Assumptions**: Dev tray-icon path `../../build/tray-Template.png` resolves from `out/main` → package
  `build/`. Packaged-app resource path is a Wave 4 (`extraResources`) concern.
- **Uncertainties**: None.
- **Deviations**: Added `build/make-tray-icon.mjs` generator (extra file beyond T-11's listed Files) so
  the committed binary is reproducible/reviewable. Icon is a placeholder dot, not a designed glyph.

### T-12: Global hotkey

- **Shortcuts**: None. **Assumptions**: `Cmd+Shift+P` may collide with another app; handled (logged,
  non-fatal). **Uncertainties**: None. **Deviations**: None.

### T-13: Deep links + single-instance

- **Shortcuts**: None.
- **Assumptions**: Deep links map to **same-origin** routes; full `loadURL` navigation (not postMessage)
  keeps the preload surface at exactly `getLoopbackToken` (no new IPC). README contract is Wave 4 (T-16).
- **Uncertainties**: Full reload on a deep link is heavier than an SPA soft-nav — see Wave 4 note.
- **Deviations**: None. (Origin guard + malformed-URL try/catch hardened per review.)

### T-14: Window state

- **Shortcuts**: None.
- **Assumptions**: Per-user `userData` dir is writable.
- **Uncertainties**: None.
- **Deviations**: Beyond "best-effort", added min-size clamp + off-screen-position drop (review
  Important fixes) so corrupt/stale state can't open an invisible or unreachable window.

## Wave Review Result

Single focused two-lens (security) review, agent `core:code-reviewer`.
Verdict: **deep-link origin guard PASSES (no security issue), 0 Critical, 2 Important (both fixed),
preload surface unchanged.**

- **Security (passed):** reviewer traced `papia://evil.com`, `////evil.com`, `../../`, `@evil.com`,
  percent-encoded, and backslash payloads — all pinned to the target origin by the `'/' + rest` +
  `new URL(path, base)` construction. `contextIsolation/nodeIntegration/sandbox` unchanged; no new IPC.
- **Important (fixed):** `new URL()` in `routeDeepLink` could throw uncaught from a hand-crafted
  Win/Linux argv link → wrapped in try/catch (log + ignore).
- **Important (fixed):** restored window state bypassed `minWidth/minHeight` (corrupt 1×1 → invisible
  window) and had no off-screen clamp → min-size clamp + `screen.getDisplayMatching` off-screen drop.
- **Confessions validated:** `activate`→`showMainWindow` correct (hidden ≠ destroyed); full-`loadURL`
  forwarding acceptable for Phase 1 (soft-nav via IPC = optional Wave 4 enhancement); tray packaged path
  - generated asset both fine.

## Carry-forward into Wave 4 (Packaging + docs + ADR close)

- **T-15 (electron-builder):** `extraResources`/`files` must include `build/tray-Template.png` so the
  tray icon resolves in the packaged `.app` (dev path is `out/main/../../build`). mac arm64, `identity: null`.
- **T-16 (README/CLAUDE.md):** document the `papia://<path>` → same-origin route deep-link contract; the
  exposed `electronAPI.getLoopbackToken` surface; unsigned right-click-open Gatekeeper caveat;
  `pnpm install --ignore-workspace` + `pnpm approve-builds electron` install notes.
- **T-17 (ADR/CHANGELOG):** flip ADR-0027 → Accepted (Phase 1); record macOS-only/unsigned scope +
  new excluded `desktop-shell`; CHANGELOG `127.0.0.1` bind behavior-change note.
- **Optional enhancement (not a Phase-1 requirement):** a `papia:navigate` IPC + preload listener for
  SPA soft-navigation on deep links instead of full `loadURL` reload.
- **Still open:** prod host identity (`papia.studio` vs Fly.io) — MUST verify before the T-15 packaged
  build, since `config.ts` `PROD_TARGET_URL` + the skrebe-web CSP origin must match the real deploy.
- **Backlog:** deferred `token.ts`/`config.ts` pure-function unit tests; consider `src/shared/channels.ts`.

## Next wave (Wave 4 — Packaging + docs + ADR close)

SELECTED: T-15 (electron-builder unsigned macOS build), T-16 (README + CLAUDE.md),
T-17 (ADR-0027 status + CHANGELOG). T-15 depends on T-10 (the manual smoke — still user-pending).

## Resume

```
/core:develop @arkhe/specs/054-adr0027-desktop-shell/
```

Worktree: `.claude/worktrees/adr0027-desktop-shell` (branch `feat/adr0027-desktop-shell`).
Note: Waves 1–3 are not yet committed. T-10 GUI smoke (Wave 2) still user-pending.
