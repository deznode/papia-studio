# ADR-0027 Desktop Shell (Phase 1 — Native Shell) Specification

**Spec ID:** 054-adr0027-desktop-shell
**Status:** Complete (code-complete; two user-run GUI smokes pending — T-10, T-15 launch)
**Created:** 2026-06-11
**Source:** [ADR-0027](../../../docs/adr/0027-desktop-shell-managed-localhost-agent.md)

---

## Summary

Ship **Phase 1** of ADR-0027: a thin Electron shell over the canonical `skrebe-web` app
(loaded from the hosted deployment), the coordinated `skrebe-web` changes that make a managed
localhost sidecar viable (feature-detect + `Authorization` header + CSP), and the security fix
to the FastAPI sidecar (`127.0.0.1` bind + CORS allowlist).

**Explicitly out of scope (deferred to ADR Phase 2/3):** the shell spawning/supervising the
sidecar, sidecar token _validation_, Python runtime bundling, model download, Windows Job
Objects, auto-update, and full Developer ID notarization.

### Scope decisions (Phase 0/1 checkpoints)

| Decision           | Value                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| ADR phase coverage | Phase 1 (Native shell) only                                                                       |
| Target platform    | **macOS only (Apple Silicon)** for v0                                                             |
| Code signing       | **Dev/unsigned (ad-hoc)** build now; Developer ID notarization deferred to ADR Phase 3            |
| Package identity   | **New `packages/desktop-shell`** (ADR Open Question 1 lean; old `packages/desktop` is ZeroMQ-era) |
| Sidecar management | **NOT in Phase 1** — ASR runs via cloud mode or a user-run local server                           |

---

## Functional Requirements

### FR-001: Electron shell loads the canonical web app

**Description:** A new `packages/desktop-shell` Electron app whose main window loads the
Skrebe/Papia web app via `loadURL()`. No renderer UI is rebuilt — the hosted app is the canonical
product. A configurable target URL allows pointing at the local dev server during development.
**Acceptance Criteria:**

- [ ] `packages/desktop-shell` exists, excluded from the pnpm workspace like the old `desktop` pkg OR added as a managed package (decided in Phase 2 architecture); has NO `zeromq` dependency
- [ ] Main window calls `loadURL(<target>)` where target resolves to the production deployment by default and a dev URL (e.g. `http://localhost:3001`) when a dev env flag is set
- [ ] `pnpm` script launches the shell against the dev server for local iteration
- [ ] App quits cleanly on `window-all-closed` (macOS dock-stays convention) and `before-quit`

### FR-002: Secure renderer context + loopback-token bridge

**Description:** The main process generates a 256-bit CSPRNG loopback token at launch and exposes
it to the renderer through a `contextBridge` API under hardened webPreferences. The token is
forward-compat plumbing — in Phase 1 no shell-spawned sidecar validates it yet (a user-run server
ignores it), but the contract must be in place for Phase 2.
**Acceptance Criteria:**

- [ ] `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`
- [ ] Token generated via Node `crypto.randomBytes(32)` (hex/base64url) once per launch
- [ ] Preload exposes `window.electronAPI.getLoopbackToken(): Promise<string>` via `contextBridge.exposeInMainWorld` + `ipcRenderer.invoke`; no other Node surface leaks to the renderer
- [ ] Token is never written to logs, disk, or the page DOM

### FR-003: `skrebe-web` feature-detects the shell and sends the Authorization header

**Description:** The web app detects when it runs inside the shell and attaches
`Authorization: Bearer <token>` to sidecar (FastAPI ASR) requests. When not in the shell, behavior
is byte-identical to today (no header).
**Acceptance Criteria:**

- [ ] A feature-detect helper mirrors the `lib/storage/feature-detect.ts` pattern: true only when `window.electronAPI?.getLoopbackToken` is a function
- [ ] `lib/asr/config.ts` gains a `getLoopbackHeaders(): Promise<HeadersInit>` (or equivalent) returning `{ Authorization: "Bearer <token>" }` in-shell, `{}` otherwise
- [ ] `useTranscribe.ts` sidecar `fetch` (currently `:72`) spreads those headers
- [ ] Non-shell (browser) path sends no new header — existing ASR requests unchanged
- [ ] Unit test covers both branches (shell present → header; absent → no header)

### FR-004: CSP permits the loopback sidecar

**Description:** The hosted app's `connect-src` CSP must allow `http://127.0.0.1:8000` so the
renderer may call the sidecar. This is baked into the Next.js build (`next.config.ts`), not Vercel
config.
**Acceptance Criteria:**

- [ ] `next.config.ts` `connect-src` includes `http://127.0.0.1:8000` in production output (not dev-gated)
- [ ] `localhost` vs `127.0.0.1` distinction is respected (the shell + sidecar use `127.0.0.1`)
- [ ] No other CSP directive is loosened; existing Clerk/Modal/raw.githubusercontent allowances preserved
- [ ] Mixed-content note documented: Chromium treats `127.0.0.0/8` as a potentially-trustworthy secure context, so HTTPS-page → HTTP-loopback is permitted

### FR-005: Sidecar security fix — loopback bind + CORS allowlist

**Description:** `packages/inference/src/http_server.py` must bind `127.0.0.1` (not `0.0.0.0`) and
add the hosted origin to its CORS allowlist. Token _validation_ is deferred to Phase 2.
**Acceptance Criteria:**

- [ ] `uvicorn.run(... host="127.0.0.1" ...)` (was `0.0.0.0`) — sidecar unreachable from LAN
- [ ] CORS `allow_origins` adds `https://papia.studio` (keeps existing localhost dev origins); no `*`
- [ ] `allow_credentials=True` retained; `OPTIONS` preflight for the `Authorization` header succeeds
- [ ] `GET /api/health` stays unauthenticated (pre-auth supervision target for Phase 2)
- [ ] Existing local-dev ASR flow (`localhost:3001` → `localhost:8000`) still works

### FR-006: System tray

**Description:** A persistent macOS menu-bar (tray) icon with a minimal menu (Show/Hide window,
Quit) as the "always one keystroke away" entry point.
**Acceptance Criteria:**

- [ ] Tray icon appears in the macOS menu bar on launch with a template (monochrome) image
- [ ] Menu offers Show/Hide main window and Quit
- [ ] Closing the window hides to tray rather than quitting (macOS convention); Quit fully exits

### FR-007: Global hotkey (summon)

**Description:** A process-wide global shortcut that summons/focuses the shell window from any app.
**Acceptance Criteria:**

- [ ] A default global accelerator (e.g. `Cmd+Shift+P`, configurable in code) registered via `globalShortcut`
- [ ] Pressing it focuses + shows the window when hidden/backgrounded
- [ ] Shortcut unregistered on `will-quit`; registration failure (already taken) is logged, not fatal

### FR-008: `papia://` deep-link handler

**Description:** Register the `papia://` custom protocol so OS-level deep links route into the shell.
**Acceptance Criteria:**

- [ ] App registers as default handler for `papia://` via `setAsDefaultProtocolClient`
- [ ] `open-url` (macOS) routed to the running instance; single-instance lock prevents a second window
- [ ] A deep link focuses the window and forwards the URL/path into the loaded web app (navigation or postMessage); exact in-app routing contract documented in plan.md

### FR-009: Chromeless focused window

**Description:** A minimal-chrome window (hidden title bar / inset traffic lights) for a focused,
content-first feel consistent with the Obsidian-Light/Linear design philosophy.
**Acceptance Criteria:**

- [ ] Window uses `titleBarStyle: "hiddenInset"` (or `hidden` with overlay) — native traffic lights retained, no full title bar
- [ ] Window is draggable where expected; web-app content is not obscured by the traffic lights
- [ ] Reasonable default size + min size; position/size persisted across launches (best-effort)

### FR-010: Runnable dev build (macOS, unsigned)

**Description:** Produce a runnable macOS app via electron-builder configured for an ad-hoc/unsigned
build. Full Developer ID signing + notarization is deferred to ADR Phase 3.
**Acceptance Criteria:**

- [ ] `electron-builder` config targets macOS (arm64), ad-hoc/unsigned
- [ ] A `pnpm` script produces a launchable `.app` (or dev-run via `electron-vite`) on Apple Silicon
- [ ] `extraResources` config shape is stubbed/commented for the Phase 2 Python runtime (no runtime bundled now)
- [ ] README documents the "unsigned → Gatekeeper right-click-open" first-run caveat

---

## Constraints

- **Security posture (load-bearing):** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; renderer gets ONLY `getLoopbackToken` — no filesystem/process/credential surface (keeps the XSS-on-papia.studio blast radius narrow per ADR §3 threat model).
- **Prompt-cache / behavior invariance:** `skrebe-web` changes must be no-ops outside the shell — non-shell ASR requests byte-identical to pre-spec; CSP change adds exactly one `connect-src` source.
- **No ZeroMQ:** ADR-0003 stays superseded; sidecar speaks HTTP/REST over loopback only.
- **`PAPIA_LOCAL_MODE` untouched:** orthogonal server-side Clerk bypass; not the desktop mechanism.
- **Loopback-only:** sidecar bound to `127.0.0.1`; CORS allowlist explicit (`https://papia.studio` + existing dev origins), never `*`, never `!origin → allow`.
- **macOS-only v0:** no Windows/Linux packaging, no Job Objects (Phase 2 concern anyway).
- **No managed sidecar:** shell does not spawn/supervise the FastAPI server in Phase 1.

## Assumptions

- The hosted deployment (`papia.studio` or current Vercel/Fly target) exists and can serve the updated CSP; if not yet live, the shell points at a preview deploy or `localhost:3001` for development. **Verify deployment target in Phase 2.**
- Phase-1 token plumbing is forward-compat: with no shell-spawned sidecar, a user-run server won't possess the token, so the `Authorization` header is sent-but-ignored until Phase 2 wires validation. This is intentional.
- ASR in Phase 1 works via cloud (Modal) mode by default, or a user-manually-started local server.

## Out of Scope (ADR Phase 2/3)

- Shell spawning/supervising the sidecar; lifecycle (port collision, graceful shutdown, supervision loop); sidecar token **validation**.
- `python-build-standalone` bundling; model weight download-on-demand; Windows Job Objects.
- Auto-update channel; per-platform CI; full Developer ID notarization; packaged offline Next.js build.

## UI Work Detection

`ui_work_detected = false` (native OS chrome only — tray/window/hotkey). No app screens are
designed; the shell loads the canonical web app verbatim (ADR §1). Design-route menu intentionally
skipped.

---

_Requirements complete. Architecture in Phase 2._
