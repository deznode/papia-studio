# @papia/desktop-shell

A thin **Electron shell** over the hosted Skrebe / Papia web app — ADR-0027 **Phase 1**
(the "native shell" half). It is a distribution + native-capability layer, **not** a fork:
the shell `loadURL()`s the canonical web app and adds OS-native affordances (tray, global
hotkey, deep links, a chromeless window) plus the loopback-token plumbing a managed sidecar
will use in Phase 2.

> **Scope (Phase 1):** macOS only (Apple Silicon), unsigned dev build. The shell does **not**
> spawn or supervise the FastAPI ASR sidecar yet, and the loopback token is sent-but-not-validated
> (forward-compat plumbing). ASR runs via cloud mode or a user-run local server. See
> [ADR-0027](../../docs/adr/0027-desktop-shell-managed-localhost-agent.md) and
> [spec 054](../../arkhe/specs/054-adr0027-desktop-shell/).

## Workspace note

This package is **excluded from the pnpm workspace** (like the old `packages/desktop`) so Electron
never enters the root install graph — the web CI / Vercel build stay untouched. It is **self-managed**:
run install/build commands from inside `packages/desktop-shell` with `--ignore-workspace`.

## Install

```bash
cd packages/desktop-shell
pnpm install --ignore-workspace      # standalone install (bare `pnpm install` resolves to the repo root)
```

`--ignore-workspace` is required because the package is workspace-excluded — a bare `pnpm install`
resolves up to the repo root and skips it. The Electron binary is fetched automatically: the package's
own `pnpm.onlyBuiltDependencies` allows Electron's postinstall to run during the standalone install.

## Develop

Point the shell at the local Next.js dev server:

```bash
# Terminal A (repo root): start the web app
pnpm dev:web                         # http://localhost:3001

# Terminal B (repo root, optional — only for ASR): start the FastAPI sidecar
pnpm dev:inference                   # http://127.0.0.1:8000

# Terminal C (packages/desktop-shell): launch the shell against the dev server
DESKTOP_DEV_URL=http://localhost:3001 pnpm dev
```

**Target-URL resolution** (`src/main/config.ts`): `DESKTOP_DEV_URL` (trimmed) → `http://localhost:3001`
when unpackaged → `https://papia.studio` (prod default). The prod host is currently a placeholder —
verify the real deployment origin before cutting a packaged build (it must match the `skrebe-web` CSP
`connect-src` origin).

## Build & package (unsigned macOS)

```bash
pnpm build                           # electron-vite → out/main + out/preload (no renderer bundle)
pnpm dist                            # electron-vite build + electron-builder → dist/*.dmg (mac arm64)
```

### Unsigned build — first-run Gatekeeper caveat

The build is **ad-hoc / unsigned** (`identity: null`; Developer ID notarization is deferred to ADR
Phase 3). macOS Gatekeeper will block the first launch with "cannot be opened because the developer
cannot be verified." To run it:

> **Right-click (or Control-click) the app → Open → Open**, once. macOS remembers the exception.

## Architecture

```
src/main/
├── index.ts       app lifecycle — single-instance lock, whenReady wiring, before-quit/will-quit teardown
├── config.ts      target-URL resolution (DESKTOP_DEV_URL → localhost:3001 → papia.studio)
├── token.ts       per-launch 256-bit loopback token; ipcMain.handle('papia:getLoopbackToken')
├── window.ts      hardened chromeless BrowserWindow; close-to-tray; size/position persistence
├── tray.ts        menu-bar template icon; Show/Hide + Quit
├── shortcuts.ts   global summon hotkey (Cmd/Ctrl+Shift+P)
└── protocol.ts    papia:// deep links + single-instance routing
src/preload/
└── index.ts       contextBridge → window.electronAPI.getLoopbackToken  (the ONLY exposed method)
build/
├── tray-Template.png      menu-bar icon (generated)
└── make-tray-icon.mjs     icon generator (node build/make-tray-icon.mjs)
```

### Security posture (load-bearing — do not widen)

The window uses `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. The preload
exposes **exactly one** method — `getLoopbackToken` — and nothing else (no fs / process / shell /
`ipcRenderer.on`). This narrow surface is the entire XSS-on-`papia.studio` blast-radius mitigation
(ADR §3 threat model).

### Renderer-facing API (`window.electronAPI`)

| Method               | Returns           | Purpose                                                                                                                                                                           |
| -------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getLoopbackToken()` | `Promise<string>` | The per-launch 256-bit base64url loopback token. The web app (`skrebe-web`) feature-detects the shell and attaches it as `Authorization: Bearer <token>` on ASR sidecar requests. |

The renderer contract lives in `packages/skrebe-web/src/lib/desktop/shell.ts`. In a normal browser
tab `window.electronAPI` is absent, so ASR requests are byte-identical to the non-shell behavior.

### `papia://` deep-link contract

The path after the scheme maps to a **same-origin route** on the loaded web app:

```
papia://editor/123   →   <target-origin>/editor/123
papia://papia        →   <target-origin>/papia
```

Routing is done in the main process via `loadURL` (so the preload surface stays at exactly
`getLoopbackToken` — no extra IPC). The path is forced onto the target origin, so a deep link can
never navigate the shell off-origin; malformed links are logged and ignored. A `papia://` link to an
already-running shell focuses the existing window (single-instance lock) instead of opening a second.

## Out of scope (ADR Phase 2/3)

Managed/spawned sidecar, token **validation**, supervision loop, Python runtime bundling, model
download, Windows/Linux, auto-update, Developer ID notarization, packaged offline Next.js build.
