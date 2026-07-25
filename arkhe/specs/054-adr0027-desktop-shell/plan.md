# ADR-0027 Desktop Shell (Phase 1) Implementation Plan

**Spec:** 054-adr0027-desktop-shell
**Status:** In Progress
**Created:** 2026-06-11

---

## Selected Approach

**Modular thin shell in a new `packages/desktop-shell`, workspace-excluded (self-managed install).**

The shell is a distribution layer, not a fork (ADR §1). The main process is split into small,
unit-testable modules rather than one file. The new package is excluded from the pnpm workspace
globs exactly like the current `!packages/desktop`, so Electron never enters the root install graph
and the existing web CI / Vercel build stay 100% untouched. `skrebe-web` + `inference` changes are
additive and guarded (no-op outside the shell).

**Rejected — in-workspace (pnpm-managed):** cleaner DX but pulls Electron into root `pnpm install`
and forces the web pipeline to explicitly exclude the shell. Deferred to Phase 2 when the managed
sidecar makes unified tooling worthwhile.

---

## Technical Architecture

### Component map

```
packages/desktop-shell/                      (NEW, workspace-excluded)
├── package.json                             no zeromq; electron, electron-vite, electron-builder, fix-path, @electron-toolkit/utils
├── electron.vite.config.ts                  main + preload only (NO renderer entry)
├── electron-builder.yml                     mac arm64, ad-hoc/unsigned; extraResources stub (commented) for Phase 2
├── src/
│   ├── main/
│   │   ├── index.ts                         app lifecycle orchestration (whenReady, activate, quit)
│   │   ├── config.ts                        target-URL resolution (prod default / DESKTOP_DEV_URL override)
│   │   ├── token.ts                         crypto.randomBytes(32) loopback token, generated once per launch
│   │   ├── window.ts                        createWindow() → loadURL(target); hiddenInset; size/pos persistence
│   │   ├── tray.ts                          menu-bar icon + Show/Hide/Quit; hide-to-tray
│   │   ├── shortcuts.ts                     globalShortcut summon (Cmd+Shift+P default); unregister on quit
│   │   └── protocol.ts                      papia:// registration, single-instance lock, open-url routing
│   └── preload/
│       └── index.ts                         contextBridge → window.electronAPI.getLoopbackToken()
└── README.md                                run/build + unsigned Gatekeeper caveat
```

```
packages/skrebe-web/                         (ENHANCE — additive, guarded)
├── src/lib/desktop/shell.ts                 NEW: isDesktopShell() + getLoopbackToken() (memoized)
├── src/lib/asr/config.ts                    ADD getLoopbackHeaders(): Promise<HeadersInit>
├── src/hooks/useTranscribe.ts               spread await getLoopbackHeaders() into the POST fetch (L72)
└── next.config.ts                           add http://127.0.0.1:8000 to connect-src
```

```
packages/inference/                          (ENHANCE — security fix only)
└── src/http_server.py                       host 0.0.0.0 → 127.0.0.1; CORS += https://papia.studio
```

### Token handshake (Phase 1 plumbing; validation = Phase 2)

```
main/token.ts  ──(crypto.randomBytes(32).toString('base64url'))──> token (in-memory, per launch)
   │ ipcMain.handle('papia:getLoopbackToken', () => token)
   ▼
preload/index.ts  ──contextBridge.exposeInMainWorld('electronAPI', { getLoopbackToken })──>
   ▼
renderer (papia.studio) ── lib/desktop/shell.ts: getLoopbackToken() memoizes the invoke ──>
   ▼
lib/asr/config.ts: getLoopbackHeaders() → { Authorization: `Bearer ${token}` } | {}
   ▼
useTranscribe POST /api/transcribe  (header sent; Phase-1 sidecar ignores it; Phase-2 validates)
```

### Key design decisions

1. **webPreferences hardening (load-bearing security per ADR §3):**
   `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Preload exposes ONLY
   `getLoopbackToken` — no fs/process/shell surface. This is the entire XSS-blast-radius mitigation;
   do not widen it.

2. **No renderer bundle.** Unlike the old scaffold, `electron.vite.config.ts` has no renderer entry.
   `window.ts` calls `loadURL(target)`. The old `src/renderer/` tree is not ported.

3. **Target URL resolution (`config.ts`):** default = production deployment; `DESKTOP_DEV_URL`
   env (or `!app.isPackaged` + a default `http://localhost:3001`) overrides for local iteration.
   The exact production host is **verified in implementation** (see Risks — papia.studio vs Fly).

4. **CSP edit is one source, unconditional.** Append `http://127.0.0.1:8000` to the `connect-src`
   array so it lands in BOTH dev and prod output (the shell loads the prod build → prod CSP applies).
   `localhost` ≠ `127.0.0.1` as CSP origins, so this is additive to the existing dev `http://localhost:*`.
   No other directive touched. `X-Frame-Options: DENY` / `frame-ancestors 'none'` are irrelevant to
   Electron's top-level `loadURL` (not framing); `microphone=(self)` already permits ASR capture.

5. **Only the transcribe POST gets the header.** `checkBackendHealth()` (GET /api/health) stays
   unauthenticated — it's the Phase-2 pre-auth supervision target. `getLoopbackHeaders()` is async
   (IPC invoke), so `useTranscribe` awaits it just before the POST.

6. **`getLoopbackHeaders()` returns `{}` off-shell** → non-shell ASR requests are byte-identical to
   today. This is the invariance guarantee; a unit test pins both branches.

7. **Single-instance lock** (`app.requestSingleInstanceLock()`) so a `papia://` deep link focuses the
   existing window instead of spawning a second shell.

### Data flow (ASR in the shell, Phase 1)

`papia/` route → `useTranscribe.transcribe(blob)` → `checkBackendHealth()` (no header) → if healthy,
`POST getTranscribeUrl()` with `{ ...getLoopbackHeaders() }` → user-run `localhost:8000` sidecar
(ignores header in Phase 1) → `TranscribeResponse`. Cloud mode (Modal) unaffected.

---

## Implementation Phases (waves)

**Wave 1 — Coordinated web + sidecar changes (independently shippable, no Electron needed).**

- `inference/http_server.py`: `127.0.0.1` bind + CORS `https://papia.studio` (+ keep dev origins).
- `skrebe-web/lib/desktop/shell.ts`: `isDesktopShell()` + memoized `getLoopbackToken()`.
- `skrebe-web/lib/asr/config.ts`: `getLoopbackHeaders()`.
- `skrebe-web/hooks/useTranscribe.ts`: spread headers into POST.
- `skrebe-web/next.config.ts`: CSP `connect-src += http://127.0.0.1:8000`.
- Unit tests: shell-detect both branches; `getLoopbackHeaders` shell/no-shell; CSP string contains loopback; pytest for inference bind/CORS if a server test exists.
- _Rationale:_ this wave is the ADR's "coordinated change" half; it lands value + invariance guarantees before any Electron code and can merge even if the shell slips.

**Wave 2 — Electron shell package skeleton.**

- Scaffold `packages/desktop-shell` (excluded from `pnpm-workspace.yaml`), `package.json` (no zeromq), `electron.vite.config.ts` (main+preload), tsconfig, eslint.
- `main/index.ts` lifecycle + `main/config.ts` URL resolution + `main/window.ts` (`loadURL`, hiddenInset, hardened webPreferences) + `main/token.ts` + `preload/index.ts` (`getLoopbackToken`).
- Verify: shell launches against `DESKTOP_DEV_URL=http://localhost:3001`, renderer can read the token, ASR POST carries the header.

**Wave 3 — Native capability layer.**

- `main/tray.ts` (menu-bar icon, Show/Hide/Quit, hide-to-tray), `main/shortcuts.ts` (global summon), `main/protocol.ts` (`papia://` + single-instance + open-url routing), window size/pos persistence.

**Wave 4 — Packaging + docs + ADR close.**

- `electron-builder.yml` (mac arm64, unsigned), `pnpm` build script producing a launchable `.app`; `extraResources` Phase-2 stub commented.
- README (run/build + unsigned right-click-open caveat); update root `CLAUDE.md` (desktop-shell package note); flip ADR-0027 Status Proposed → Accepted (Phase 1) with an implementation pointer; CHANGELOG `[Unreleased]`.

---

## Dependencies & Risks

- **Risk: production host identity.** CSP references `clerk.papia.studio`, but the deploy target may be Fly.io (memory notes Fly + Vercel deploy specs). **Mitigation:** Wave 1 verifies the live host; the shell's `config.ts` default URL + the CSP origin must match wherever the prod build is served. If `papia.studio` isn't live, dev iterates against `localhost:3001` and the CSP/host are parameterized.
- **Risk: token sent-but-ignored in Phase 1.** Intentional forward-compat; documented in spec. No security regression (a user-run server simply ignores an unknown header; CORS already gates origins).
- **Risk: `0.0.0.0`→`127.0.0.1` breaks an existing LAN/dev workflow.** Low — dev uses `localhost`/`127.0.0.1` which still resolve loopback. Calls go to loopback regardless; only LAN reachability is removed (the intended security fix). Note in CHANGELOG.
- **Risk: macOS unsigned Gatekeeper friction.** Expected; documented as right-click-open caveat. Full notarization deferred to Phase 3.
- **Dependency:** `electron`, `electron-vite`, `electron-builder`, `fix-path`, `@electron-toolkit/utils` (self-managed install inside the package).

## Out of Scope (Phase 2/3)

Managed/spawned sidecar, token **validation**, supervision loop, Python bundling, model download,
Windows/Linux, Job Objects, auto-update, full notarization, packaged offline Next.js build.

## Testing Strategy

- **skrebe-web (Vitest):** shell-detect branches; `getLoopbackHeaders` shell vs browser; CSP contains `http://127.0.0.1:8000`; `useTranscribe` sends header only in-shell, health call never carries it.
- **inference (pytest):** bind host assertion (if testable) + CORS allowlist includes `https://papia.studio`, excludes `*`.
- **desktop-shell:** unit-test pure modules (`config.ts` URL resolution, `token.ts` shape/uniqueness). Electron e2e is manual in Phase 1 (launch, read token in devtools, run ASR).
- **Manual smoke:** launch shell vs dev server → token readable, tray works, global hotkey summons, `papia://` focuses single instance, ASR POST carries `Authorization`.

## ADR / Decision artifacts

No new ADR — this spec _implements_ ADR-0027 Phase 1. Wave 4 flips ADR-0027 to Accepted (Phase 1
scope) with a pointer to this spec, and records the resolved scope decisions (macOS-only, unsigned,
new excluded package). Open Question 1 resolved here: new `packages/desktop-shell`, not a revival.
