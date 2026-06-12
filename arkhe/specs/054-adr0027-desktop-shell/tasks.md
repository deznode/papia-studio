# ADR-0027 Desktop Shell (Phase 1) — Task Breakdown

**Spec:** 054-adr0027-desktop-shell
**Created:** 2026-06-11

---

## Dependency Diagram

```mermaid
graph LR
  subgraph Wave1[Wave 1 — Web + sidecar coordination]
    T01[T-01: inference 127.0.0.1 + CORS]
    T02[T-02: lib/desktop/shell.ts]
    T03[T-03: getLoopbackHeaders]
    T04[T-04: useTranscribe header]
    T05[T-05: CSP connect-src]
    T06[T-06: Wave1 unit tests]
  end
  subgraph Wave2[Wave 2 — Shell skeleton]
    T07[T-07: scaffold package]
    T08[T-08: token + config + window]
    T09[T-09: preload bridge]
    T10[T-10: launch + token verify]
  end
  subgraph Wave3[Wave 3 — Native layer]
    T11[T-11: tray]
    T12[T-12: global hotkey]
    T13[T-13: papia:// + single-instance]
    T14[T-14: window state persist]
  end
  subgraph Wave4[Wave 4 — Packaging + docs]
    T15[T-15: electron-builder unsigned]
    T16[T-16: README + CLAUDE.md]
    T17[T-17: ADR + CHANGELOG]
  end
  T02 --> T03 --> T04
  T02 --> T06
  T03 --> T06
  T07 --> T08 --> T09 --> T10
  T03 --> T10
  T08 --> T11
  T08 --> T12
  T08 --> T13
  T08 --> T14
  T10 --> T15 --> T16 --> T17
```

---

## Wave 1 — Web + sidecar coordination (no Electron required)

## T-01: Sidecar loopback bind + CORS allowlist

**Type**: task | **Priority**: P0 | **Effort**: S | **Dependencies**: none | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/inference/src/http_server.py`

### Description

Bind the FastAPI sidecar to `127.0.0.1` (was `0.0.0.0`) and add `https://papia.studio` to the CORS allowlist. Token validation stays out (Phase 2).

### Acceptance Criteria

- [x] `uvicorn.run(... host="127.0.0.1" ...)` (no `0.0.0.0`)
- [x] CORS `allow_origins` includes `https://papia.studio` and retains the 4 existing dev origins; no `*`
- [x] `allow_credentials=True` retained; `allow_methods` unchanged; `allow_headers` narrowed to `["Authorization", "Content-Type"]` (least-privilege, review fix); preflight for `Authorization` works
- [x] `GET /api/health` remains unauthenticated
- [x] `ruff` clean

### Technical Notes

Bind is in `main()` `uvicorn.run(...)` (~L153); CORS is the `add_middleware(CORSMiddleware, ...)` block (L63–74).

### Verification

```bash
cd packages/inference && grep -n '127.0.0.1' src/http_server.py && grep -n 'papia.studio' src/http_server.py && uv run ruff check src/http_server.py
```

**Expected:** both greps match; ruff passes.

---

## T-02: Desktop shell-detect + token accessor (skrebe-web)

**Type**: feature | **Priority**: P0 | **Effort**: S | **Dependencies**: none | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/lib/desktop/shell.ts` (new)

### Description

Create the feature-detect + token-accessor module mirroring `lib/storage/feature-detect.ts`.

### Acceptance Criteria

- [x] `isDesktopShell(): boolean` — true only when `typeof window !== "undefined" && typeof window.electronAPI?.getLoopbackToken === "function"`; SSR-safe (false when no window)
- [x] `getLoopbackToken(): Promise<string | null>` — memoizes the `window.electronAPI.getLoopbackToken()` promise; returns null off-shell
- [x] A `window.electronAPI` ambient type declared (e.g. `src/types/electron.d.ts` or inline)
- [x] No import of any Electron package (pure renderer-side feature detect)

### Technical Notes

Memoize at module scope so repeated transcribe calls don't re-invoke IPC. Pattern parallels `isFilesystemModeAvailable()`.

### Verification

```bash
cd packages/skrebe-web && pnpm exec tsc --noEmit -p tsconfig.json 2>&1 | head -5
```

**Expected:** no new type errors.

---

## T-03: getLoopbackHeaders in asr/config

**Type**: feature | **Priority**: P0 | **Effort**: S | **Dependencies**: [T-02] | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/lib/asr/config.ts`, `packages/skrebe-web/src/lib/asr/index.ts`

### Description

Add `getLoopbackHeaders(): Promise<HeadersInit>` returning `{ Authorization: "Bearer <token>" }` in-shell, `{}` otherwise. Export it.

### Acceptance Criteria

- [x] In-shell → `{ Authorization: \`Bearer ${token}\` }`; off-shell or null token → `{}`
- [x] Exported from `lib/asr` barrel
- [x] Uses `getLoopbackToken()` from `lib/desktop/shell.ts`

### Verification

```bash
cd packages/skrebe-web && grep -n 'getLoopbackHeaders' src/lib/asr/config.ts src/lib/asr/index.ts
```

**Expected:** defined + exported.

---

## T-04: Send Authorization header on transcribe POST

**Type**: feature | **Priority**: P0 | **Effort**: S | **Dependencies**: [T-03] | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/hooks/useTranscribe.ts`

### Description

Await `getLoopbackHeaders()` and spread into the transcribe POST `fetch`. Leave `checkBackendHealth()` (GET /api/health) header-free.

### Acceptance Criteria

- [x] POST `fetch(getTranscribeUrl(), { method, body, headers: { ...await getLoopbackHeaders() } })`
- [x] Health check unchanged (no header)
- [x] `FormData` body unchanged (no manual `Content-Type` — preserves multipart boundary)

### Verification

```bash
cd packages/skrebe-web && grep -n 'getLoopbackHeaders' src/hooks/useTranscribe.ts
```

**Expected:** header spread present at the POST call only.

---

## T-05: CSP connect-src allows loopback sidecar

**Type**: task | **Priority**: P0 | **Effort**: S | **Dependencies**: none | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/skrebe-web/next.config.ts`

### Description

Append `http://127.0.0.1:8000` to the `connect-src` directive so it appears in production output (shell loads prod build).

### Acceptance Criteria

- [x] `connect-src` includes `http://127.0.0.1:8000` in prod (not dev-gated)
- [x] No other directive changed; existing Clerk/Modal/raw.githubusercontent allowances intact
- [x] Dev `http://localhost:*` retained

### Verification

```bash
cd packages/skrebe-web && grep -n '127.0.0.1:8000' next.config.ts
```

**Expected:** match inside `connect-src`.

---

## T-06: Wave 1 unit tests

**Type**: test | **Priority**: P1 | **Effort**: M | **Dependencies**: [T-02, T-03, T-04] | **Wave**: 1 | **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/lib/desktop/shell.test.ts`, `src/lib/asr/config.test.ts` (or co-located)

### Description

Pin the invariance + branch behavior.

### Acceptance Criteria

- [x] `isDesktopShell()` true with mocked `window.electronAPI.getLoopbackToken`, false without
- [x] `getLoopbackHeaders()` → `{Authorization: "Bearer ..."}` in-shell, `{}` off-shell
- [x] `getLoopbackToken()` memoization: one IPC invoke across repeated calls
- [x] (optional) CSP assertion: importing the directives string contains `http://127.0.0.1:8000`

### Verification

```bash
cd packages/skrebe-web && pnpm test:web -- shell config 2>&1 | tail -20
```

**Expected:** new tests pass.

---

## Wave 2 — Electron shell skeleton

## T-07: Scaffold packages/desktop-shell (workspace-excluded)

**Type**: feature | **Priority**: P0 | **Effort**: M | **Dependencies**: none | **Wave**: 2 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/{package.json,electron.vite.config.ts,tsconfig.json,eslint.config.mjs,.gitignore}`, `pnpm-workspace.yaml`

### Description

Create the new package skeleton; exclude from the pnpm workspace like `!packages/desktop`.

### Acceptance Criteria

- [x] `pnpm-workspace.yaml` adds `- "!packages/desktop-shell"`
- [x] `package.json`: name `@papia/desktop-shell`, private, deps `@electron-toolkit/utils` + `fix-path`, devDeps `electron` + `electron-vite` + `electron-builder` + `typescript`; **no `zeromq`** (electron in devDeps not deps — see confession: electron-builder convention)
- [x] `electron.vite.config.ts` declares **main + preload only** (no renderer entry), `externalizeDepsPlugin`
- [x] `scripts`: `dev` (electron-vite dev), `build`, `start` (electron-vite preview)
- [x] standalone `pnpm install --ignore-workspace` succeeds; `.gitignore` covers `node_modules`, `out`, `dist`

### Technical Notes

Mirror the old `packages/desktop` config shapes (electron-vite, tsconfig) but drop renderer + zeromq.

### Verification

```bash
cd packages/desktop-shell && pnpm install >/dev/null 2>&1 && pnpm exec electron-vite build 2>&1 | tail -5
```

**Expected:** main+preload build artifacts produced, no renderer.

---

## T-08: Main process — token + config + window

**Type**: feature | **Priority**: P0 | **Effort**: M | **Dependencies**: [T-07] | **Wave**: 2 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/{index.ts,token.ts,config.ts,window.ts}`

### Description

Lifecycle orchestration, loopback token generation, target-URL resolution, hardened window that `loadURL`s the app.

### Acceptance Criteria

- [x] `token.ts`: `crypto.randomBytes(32).toString("base64url")` once per launch; `ipcMain.handle("papia:getLoopbackToken", () => token)`
- [x] `config.ts`: `resolveTargetUrl()` → `DESKTOP_DEV_URL` (or `http://localhost:3001` when `!app.isPackaged`) else prod default
- [x] `window.ts`: `BrowserWindow` with `contextIsolation: true, nodeIntegration: false, sandbox: true`, `titleBarStyle: "hiddenInset"`, preload path; `loadURL(getTargetUrl()→resolveTargetUrl())`
- [x] `index.ts`: `fix-path` on darwin, `whenReady` → createWindow, `activate` re-create, `window-all-closed` quit hook (`before-quit` cleanup deferred to Wave 3 — nothing to tear down yet; see confession)
- [x] No renderer file loaded (`loadFile` absent — verified in built `out/main/index.js`)

### Verification

```bash
cd packages/desktop-shell && grep -rn 'randomBytes(32)\|sandbox: true\|getLoopbackToken' src/main
```

**Expected:** all three present.

---

## T-09: Preload contextBridge

**Type**: feature | **Priority**: P0 | **Effort**: S | **Dependencies**: [T-08] | **Wave**: 2 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/preload/index.ts`

### Description

Expose only `getLoopbackToken` to the renderer.

### Acceptance Criteria

- [x] `contextBridge.exposeInMainWorld("electronAPI", { getLoopbackToken: () => ipcRenderer.invoke("papia:getLoopbackToken") })`
- [x] No other API exposed; no Node globals leaked
- [x] Channel name matches `token.ts` handler (`papia:getLoopbackToken`)

### Verification

```bash
cd packages/desktop-shell && grep -n 'exposeInMainWorld\|getLoopbackToken' src/preload/index.ts
```

**Expected:** single exposed method.

---

## T-10: Launch + end-to-end token verification (manual smoke)

**Type**: task | **Priority**: P1 | **Effort**: S | **Dependencies**: [T-09, T-03] | **Wave**: 2 | **Status**: PENDING-MANUAL
**Files**: — (manual; GUI smoke — see wave-2-context.md "T-10 manual smoke")

### Description

Run the shell against the local dev server; confirm token reaches the renderer and the ASR POST carries it.
Wiring is verified programmatically below; the three GUI observations require a desktop session
(and `pnpm approve-builds electron` to fetch the Electron binary, skipped by the sandboxed install).

### Acceptance Criteria

- [ ] `DESKTOP_DEV_URL=http://localhost:3001 pnpm dev` opens a chromeless window loading Skrebe — **GUI, user-run**
- [ ] In devtools, `await window.electronAPI.getLoopbackToken()` returns a 43-char base64url string — **GUI, user-run** (token shape pre-verified: `randomBytes(32).toString("base64url")` = 43 chars, URL-safe)
- [ ] ASR transcribe POST shows `Authorization: Bearer …` in the network panel (against a running `:8000`) — **GUI, user-run** (Wave 1 `useTranscribe` already spreads `getLoopbackHeaders()`)
- [x] Handshake wiring verified in built output: `out/main/index.js` registers `ipcMain.handle("papia:getLoopbackToken")`; `out/preload/index.js` exposes `electronAPI.getLoopbackToken`; channel matches renderer `shell.ts`

### Verification

```bash
echo "manual: launch shell, read token in devtools, inspect transcribe request headers"
```

**Expected:** documented in wave-2-context.md with evidence.

---

## Wave 3 — Native capability layer

## T-11: System tray

**Type**: feature | **Priority**: P1 | **Effort**: M | **Dependencies**: [T-08] | **Wave**: 3 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/tray.ts`, `index.ts`, `build/tray-Template.png` (asset; `build/make-tray-icon.mjs` generator)

### Acceptance Criteria

- [x] Menu-bar template (monochrome) icon on launch (`nativeImage` + `setTemplateImage(true)`; 22×22 RGBA asset)
- [x] Menu: Show/Hide window, Quit
- [x] Closing the window hides to tray (macOS, `window.ts` close→hide); Quit fully exits via `markQuitting()` real-quit flag in `lifecycle.ts`

### Verification

```bash
cd packages/desktop-shell && grep -n 'new Tray\|Template' src/main/tray.ts
```

**Expected:** Tray + template image wired.

---

## T-12: Global hotkey (summon)

**Type**: feature | **Priority**: P1 | **Effort**: S | **Dependencies**: [T-08] | **Wave**: 3 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/shortcuts.ts`, `index.ts`

### Acceptance Criteria

- [x] `globalShortcut.register` default `CommandOrControl+Shift+P` → `showMainWindow()` (show + focus)
- [x] Registration failure (already taken) logged via `console.error`, non-fatal
- [x] `globalShortcut.unregisterAll()` on `will-quit` (via `unregisterShortcuts()`)

### Verification

```bash
cd packages/desktop-shell && grep -n 'globalShortcut' src/main/shortcuts.ts
```

**Expected:** register + unregister present.

---

## T-13: papia:// deep links + single-instance

**Type**: feature | **Priority**: P1 | **Effort**: M | **Dependencies**: [T-08] | **Wave**: 3 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/protocol.ts`, `index.ts`

### Acceptance Criteria

- [x] `setAsDefaultProtocolClient("papia")` (guarded by `isDefaultProtocolClient`)
- [x] `app.requestSingleInstanceLock()`; `second-instance` focuses existing window
- [x] macOS `open-url` + `second-instance` routed; deep-link path forwarded via same-origin `loadURL` navigation (`papia://editor/123` → `<origin>/editor/123`). README contract = Wave 4 (T-16) — noted in wave-3-context.md
- [x] Failure to acquire lock → `app.quit()` on the second instance (top-level guard in `index.ts`)

### Verification

```bash
cd packages/desktop-shell && grep -n 'setAsDefaultProtocolClient\|requestSingleInstanceLock\|open-url' src/main/protocol.ts src/main/index.ts
```

**Expected:** all three present.

---

## T-14: Window size/position persistence

**Type**: feature | **Priority**: P2 | **Effort**: S | **Dependencies**: [T-08] | **Wave**: 3 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/window.ts`

### Acceptance Criteria

- [x] Window bounds persisted to `window-state.json` in `app.getPath("userData")` (saved on `resized`/`moved`/close-to-hide) and restored on launch
- [x] Sensible default (1200×800) + min size (640×480) when no/corrupt saved state

### Verification

```bash
cd packages/desktop-shell && grep -n 'getPath(\x27userData\x27)\|getBounds\|setBounds' src/main/window.ts
```

**Expected:** persistence wired.

---

## Wave 4 — Packaging + docs + ADR close

## T-15: electron-builder unsigned macOS build

**Type**: feature | **Priority**: P1 | **Effort**: M | **Dependencies**: [T-10] | **Wave**: 4 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/electron-builder.yml`, `package.json`

### Acceptance Criteria

- [x] `electron-builder.yml`: mac target dmg arm64, `identity: null` (ad-hoc/unsigned), appId `studio.papia.desktop` (verified: Info.plist `CFBundleIdentifier=studio.papia.desktop`; builder logged "skipped macOS code signing reason=identity explicitly is set to null")
- [x] `pnpm dist` produced `dist/Papia Studio-0.1.0-arm64.dmg` (94 MB) + `dist/mac-arm64/Papia Studio.app` on Apple Silicon; `build/tray-Template.png` packed into `app.asar` at the runtime path
- [x] `extraResources` block present but commented as a Phase-2 Python-runtime stub
- [ ] App **launches** and loads the target URL — **GUI, user-run** (build structurally valid; same manual caveat as T-10)

### Verification

```bash
cd packages/desktop-shell && pnpm build >/dev/null 2>&1 && pnpm dist 2>&1 | tail -10
```

**Expected:** dist artifact produced (or documented manual run).

---

## T-16: README + CLAUDE.md

**Type**: task | **Priority**: P2 | **Effort**: S | **Dependencies**: [T-15] | **Wave**: 4 | **Status**: COMPLETED
**Files**: `packages/desktop-shell/README.md`, `CLAUDE.md`

### Acceptance Criteria

- [x] README: dev run (`DESKTOP_DEV_URL` + `--ignore-workspace`/`approve-builds`), build/dist, unsigned right-click-open Gatekeeper caveat, `papia://` same-origin contract, exposed `electronAPI` surface table, security posture
- [x] Root `CLAUDE.md` Key Packages: added `packages/desktop-shell` (item 1b — Phase-1 shell; workspace-excluded; loads hosted app; loopback-token bridge)

### Verification

```bash
test -f packages/desktop-shell/README.md && grep -n 'desktop-shell' CLAUDE.md
```

**Expected:** both present.

---

## T-17: ADR-0027 status + CHANGELOG

**Type**: task | **Priority**: P2 | **Effort**: S | **Dependencies**: [T-16] | **Wave**: 4 | **Status**: COMPLETED
**Files**: `docs/adr/0027-desktop-shell-managed-localhost-agent.md`, `CHANGELOG.md`

### Acceptance Criteria

- [x] ADR-0027 Status: Proposed → "Accepted (Phase 1 implemented in spec 054)"; Implementation pointer → spec 054 / `packages/desktop-shell`; Open Question 1 struck through + resolved (clean excluded `desktop-shell`, no zeromq/renderer)
- [x] Resolved scope recorded (Open Questions footer): macOS-only Apple Silicon, ad-hoc/unsigned, token sent-not-validated
- [x] CHANGELOG `[Unreleased]`: `@papia/desktop-shell` Phase 1 + `@papia/inference` `127.0.0.1` bind note (behavior change: no longer LAN-reachable)

### Verification

```bash
grep -n 'Accepted (Phase 1' docs/adr/0027-desktop-shell-managed-localhost-agent.md && grep -n 'desktop' CHANGELOG.md | head -3
```

**Expected:** both updated.

---

## Summary

| Wave | Tasks     | Focus                                    | Effort     |
| ---- | --------- | ---------------------------------------- | ---------- |
| 1    | T-01…T-06 | Web + sidecar coordination (no Electron) | ~S×5 + M   |
| 2    | T-07…T-10 | Shell skeleton + token e2e               | ~M×3 + S   |
| 3    | T-11…T-14 | Tray, hotkey, deep links, window state   | ~M×2 + S×2 |
| 4    | T-15…T-17 | Packaging + docs + ADR close             | ~M + S×2   |

**Total:** 17 tasks. Wave 1 is independently shippable. Waves 3 tasks (T-11..T-14) are mutually
parallel (all depend only on T-08).

**Status legend:** all tasks `Status: SELECTED` by default.
