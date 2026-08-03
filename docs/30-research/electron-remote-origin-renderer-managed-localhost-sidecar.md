---
title: "Electron Desktop Shell — Remote-Origin Renderer + Managed Localhost Sidecar"
version: "1.0.0"
status: Published
created: 2026-06-05
last_updated: 2026-06-05
slug: electron-remote-origin-renderer-managed-localhost-sidecar
aliases:
  [
    "electron-figma-agent-pattern",
    "electron-remote-https-sidecar",
    "electron-managed-localhost-agent",
  ]
tags:
  [
    "electron",
    "desktop",
    "sidecar",
    "localhost",
    "security",
    "python",
    "pwa",
    "architecture",
  ]
promoted_at: 2026-06-05T22:54:57.040134Z
last_refreshed: 2026-06-05T22:52:36.729135+00:00
sources: []
---

## <!-- AUTO-GENERATED: Start -->

slug: electron-remote-origin-renderer-managed-localhost-sidecar
title: Electron Desktop Shell — Remote-Origin Renderer + Managed Localhost Sidecar
aliases:

- electron-figma-agent-pattern
- electron-remote-https-sidecar
- electron-managed-localhost-agent
  tags:
- electron
- desktop
- sidecar
- localhost
- security
- python
- pwa
- architecture
  researched_at: 2026-06-05T00:00:00Z
  expires_at: 2026-07-05T00:00:00Z
  sources:
- url: https://electronjs.org/docs/latest/tutorial/security
  title: Electron Security Tutorial
- url: https://w3c.github.io/webappsec-secure-contexts/
  title: W3C Secure Contexts Specification
- url: https://www.w3.org/TR/mixed-content/
  title: W3C Mixed Content Specification
- url: https://chromium.googlesource.com/chromium/src.git/+/130ee686f
  title: Chromium commit — Stop blocking http://127.0.0.1 as mixed content (2016)
- url: https://help.figma.com/hc/en-us/articles/5601429983767-Guide-to-the-Figma-desktop-app
  title: Figma Desktop App / FigmaAgent documentation
- url: https://agentseal.org/mcp/figma-console-mcp/exploit-report
  title: AgentSeal — Figma MCP Server exploit report (origin-only check weakness)
- url: https://github.com/electron/electron/issues/15448
  title: Electron issue — unsafely-treat-insecure-origin-as-secure
- url: https://github.com/electron/electron/pull/30885
  title: Electron PR — suppress insecure resource warning for 127.0.0.1 / [::1]
- url: https://groups.google.com/a/chromium.org/g/blink-dev/c/RC9dSw-O3fE/m/E3_0XaT0BAAJ
  title: Blink intent — Treat http://localhost as secure context
- url: https://github.com/electron/electron/security/advisories/GHSA-p7v2-p9m8-qqg7
  title: Electron security advisory — context isolation bypass (CVE-2023-29198)
- url: https://astral.sh/blog/python-build-standalone
  title: Astral — python-build-standalone new home announcement (2024)
- url: https://til.simonwillison.net/electron/python-inside-electron
  title: Simon Willison TIL — Bundling Python inside Electron
- url: https://developer.chrome.com/docs/iwa/introduction
  title: Chrome for Developers — Isolated Web Apps introduction
- url: https://github.com/frumu-ai/tandem/blob/main/docs/ENGINE_COMMUNICATION.md
  title: Tandem — engine sidecar lifecycle documentation
- url: https://takazudomodular.com/pj/zudo-tauri/docs/architecture/process-lifecycle/
  title: Tauri sidecar process lifecycle patterns
- url: https://libraries.io/npm/electron-job-addon
  title: electron-job-addon — Windows Job Objects for Electron
- url: https://devblogs.microsoft.com/oldnewthing/20131209-00/?p=2433
  title: Raymond Chen — Destroying child processes with Windows Job Objects
- url: https://github.com/WICG/local-network-access/blob/main/index.bs
  title: WICG Local Network Access explainer

---

# Electron Desktop Shell — Remote-Origin Renderer + Managed Localhost Sidecar

## Overview

The pattern of shipping an Electron desktop app that loads a remote HTTPS web app (not a packaged `app://` bundle) in the main BrowserWindow, while also spawning and supervising a managed localhost HTTP sidecar, is now production-proven by Figma (FigmaAgent), Notion (offline cache), and Anthropic's Claude desktop (MCP connector servers). It is sometimes called the "thin shell + managed agent" pattern.

The fundamental architectural insight is that the browser's mixed-content and secure-context rules treat `http://127.0.0.1` and `http://localhost` as "potentially trustworthy" origins by spec (W3C Secure Contexts §5, Chromium commit 130ee686f from 2016). An HTTPS page loaded in Electron can therefore `fetch()` a plain-HTTP localhost sidecar without triggering mixed-content blocking — provided the sidecar's port is listed in the page's CSP `connect-src`. This is the hard technical prerequisite that makes the pattern possible.

The five most consequential design questions this pattern opens are: (1) how to authenticate the renderer to the sidecar without creating a token the XSS attack surface can steal, (2) exactly which CSP directives are needed and what their limits are, (3) how to manage sidecar process lifecycle reliably, (4) how to distribute a Python runtime, and (5) whether a PWA would have been sufficient.

## Key Concepts

**Potentially Trustworthy Origins (W3C):** The W3C Secure Contexts spec defines `http://127.0.0.0/8` (full CIDR block) and `http://[::1]` as "potentially trustworthy." This means `http://127.0.0.1:<port>` is treated as a secure context equivalent for the purposes of mixed-content checks and API access. The spec was updated in 2016 and Chromium aligned with it in commit 130ee686f (June 2016). `localhost` also qualifies but only when the resolver guarantees it maps to a loopback address — Chromium enforces this. Electron's PR #30885 (2021) extended the development warning suppression to `127.0.0.1` and `[::1]` explicitly.

**FigmaAgent Pattern:** FigmaAgent runs an HTTP (and HTTPS) server bound to `127.0.0.1`, accepts connections only from `figma.com` by checking the `Origin` request header, and exposes locally installed fonts to the hosted web app. This is purely an origin-allowlist posture — there is no per-launch token. The font API is low-sensitivity data (only font names, no file system access). This posture is weaker than a per-launch token but sufficient for the font-service use case.

**Per-Launch Token Pattern:** The alternative, used where the sidecar exposes sensitive capabilities (e.g., file system, ML inference), is for the Electron main process to: (1) generate a cryptographically random token at startup, (2) pass it to the sidecar via environment variable or `--arg`, (3) inject it into the renderer page via `contextBridge`, and (4) require it as an `Authorization: Bearer <token>` header on every sidecar request. This is the pattern the Claude desktop / MCP pattern uses for connector servers.

**Mixed Content Exemption for Loopback:** The MDN Mixed Content spec page (2025) explicitly states: "Local resources are considered to be from secure origins, just like HTTPS origins. This includes `file:` URLs, and content accessed from loopback addresses such as `http://127.0.0.1/` or `http://localhost/`." The WICG Local Network Access proposal extends this reasoning to RFC-1918 addresses but requires a permission prompt — loopback remains unconditionally exempt.

**CSP `connect-src`:** Even though loopback is not blocked as mixed content, the page's own CSP still gates what URLs the renderer can connect to. When the HTTPS page (e.g., `papia.studio`) serves its own CSP headers, those headers govern what `fetch()` calls succeed. A CSP of `connect-src 'self'` will block `http://127.0.0.1:8000` because `'self'` only matches the page origin. The hosted site must include `connect-src http://127.0.0.1:8000` (or `http://127.0.0.1:*`) in its CSP to allow sidecar communication.

## Patterns and Best Practices

### Q1: Loopback Auth Pattern for Hosted-App + Sidecar Boundary

**The threat:** When the renderer loads a remote HTTPS origin (`papia.studio`), the renderer JavaScript is controlled by whatever that server sends. If the server is XSS-compromised, any credential exposed to the renderer world is available to attackers. Unlike a packaged `app://` build where the JavaScript is trusted application code, a remote-origin renderer is formally untrusted from the shell's perspective.

**Four candidate patterns ranked:**

1. **Per-launch token via contextBridge (recommended for sensitive APIs):**
   - Electron main process generates a 256-bit CSPRNG token at app startup (`crypto.randomBytes(32).toString('hex')`).
   - Token is passed to the sidecar via `--api-key <token>` or `SIDECAR_API_KEY=<token>` in the subprocess environment.
   - Main process exposes a single read-once `getSidecarToken()` function via `contextBridge`.
   - Renderer calls `window.papiaAPI.getSidecarToken()` once on load, stores in a JavaScript closure (not `window`, not `localStorage`), sends as `Authorization: Bearer <token>` on all sidecar requests.
   - The token must have no persistent value — it lives only for the lifetime of the process. The sidecar rejects all requests without the valid token.
   - **Weakness:** The contextBridge exposes the token to the renderer world. XSS on `papia.studio` can read it. The correct mental model is that the token does not prevent an XSS attacker from using the sidecar; it only prevents an _external_ website (non-XSS) from probing the sidecar. The token is a defense-in-depth measure, not a strong boundary against renderer compromise.

2. **Origin-only filtering (FigmaAgent pattern, weaker):**
   - Sidecar checks `Origin` request header against an allowlist (`papia.studio`, `localhost:3001` for dev). Reject all others with 403.
   - Also check `Sec-Fetch-Site: same-origin` or `same-site` if set.
   - **Weakness 1:** A same-origin XSS on `papia.studio` bypasses this entirely — the attacker IS the allowed origin.
   - **Weakness 2:** The AgentSeal exploit report (2025) demonstrates that the FigmaAgent MCP bridge accepted connections when `Origin` was absent (`!origin` was truthy), meaning any local process (Python script, CLI tool) could connect with no authentication at all. Never check `if (!origin) return true` — that is backwards.
   - **Weakness 3:** `Sec-Fetch-Site` is only reliable in modern browsers and is absent in Node `fetch()` / cURL / non-browser HTTP clients.
   - Origin filtering is appropriate only for very low-sensitivity data (fonts, locale info). Not appropriate for inference, file system, or any capability that could be misused.

3. **mTLS / per-session certificate:**
   - Electron generates a self-signed CA and client cert at install, signs a server cert for the sidecar.
   - The sidecar requires the client cert; the browser uses it.
   - In practice this requires `https://127.0.0.1` (not `http://`), which introduces the `--allow-insecure-localhost` Chromium flag or a custom certificate trust store. This is feasible but significantly more engineering complexity for modest benefit. Used by some enterprise proxies but not typical consumer desktop apps. Skip for v0.

4. **WebSocket with token handshake:**
   - WS upgrade sends the token in the URL path or a subprotocol header.
   - Semantically equivalent to per-launch token on HTTP — the transport is WS but the authentication still relies on a secret in the renderer.
   - Appropriate when the sidecar needs bidirectional streaming (e.g., real-time transcription results). For REST-only APIs, regular HTTP with the bearer token is simpler.

**Recommended posture (defense-in-depth stack):**

- Per-launch token as `Authorization: Bearer` (mitigates cross-site probing)
- `Origin` allowlist check as secondary layer (logs origin mismatches)
- Sidecar bound only to `127.0.0.1` (not `0.0.0.0` — prevents LAN exposure)
- CORS on the sidecar set to the allowed origin only (`papia.studio` + `localhost:3001`)
- No `Access-Control-Allow-Origin: *` on any sidecar endpoint

**What the ADR should make explicit:** The per-launch token does NOT protect against XSS on `papia.studio`. The defense against XSS + token exfiltration is: (a) the token enables nothing beyond what the hosted web app could already do, (b) the sidecar does not expose privileged OS capabilities (no shell exec, no arbitrary FS access), and (c) the sidecar's API surface area is kept minimal.

### Q2: Mixed-Content / Secure-Context for HTTPS → http://127.0.0.1

**Definitive answer: `http://127.0.0.1` is NOT blocked as mixed content from an HTTPS page in Chromium/Electron.** The W3C Secure Contexts spec (§4.1) and the W3C Mixed Content spec (updated 2016, current 2023 revision) both classify `127.0.0.0/8` and `[::1]` as "potentially trustworthy." The Chromium source change (commit 130ee686f, June 2016) implemented this: "Stop blocking 'http://127.0.0.1/' as mixed content."

**What IS still required:**

1. **CSP `connect-src`** must explicitly allow `http://127.0.0.1:<port>`. `'self'` does not cover it. The HTTPS page at `papia.studio` must serve a response header: `Content-Security-Policy: connect-src 'self' http://127.0.0.1:8000`. If a dynamic/ephemeral port is used: `connect-src 'self' http://127.0.0.1:*`. This CSP modification must be done on the server (Vercel deployment) — Electron's `webRequest.onHeadersReceived` can inject this header for local testing but cannot be relied upon in production when the page is loaded from a remote origin.

2. **`localhost` vs `127.0.0.1`:** Both are exempt per spec and Chromium implementation (Electron PR #30885 confirmed this for 127.0.0.1 in 2021). Use `127.0.0.1` in both the sidecar bind address and the CSP directive for consistency — some older Electron versions treated them differently.

3. **Electron `allowRunningInsecureContent`** is NOT the correct solution and must NOT be set to `true`. This flag bypasses mixed content checks for all origins, not just loopback. It is a security downgrade.

4. **CORS preflight:** Non-simple requests (JSON body, custom headers like `Authorization`) trigger a CORS preflight (`OPTIONS`). The sidecar must respond to `OPTIONS` with appropriate `Access-Control-Allow-Origin`, `Access-Control-Allow-Headers`, and `Access-Control-Allow-Methods` headers. FastAPI with `fastapi.middleware.cors.CORSMiddleware` handles this correctly. The allowed origin list must not use wildcard `*` when credentials are involved.

5. **Platform caveats:** No known platform-specific regressions on macOS, Windows, or Linux for the loopback exemption. The exemption is in the Chromium engine and Electron inherits it uniformly. The Electron dev-server warning suppression (PR #30885) is cosmetic (reduces a console warning) rather than functional.

6. **Local Network Access (WICG proposal):** A WICG proposal aims to add permission prompts for non-loopback local network access (RFC-1918 addresses). This does NOT apply to loopback (`127.0.0.0/8`). It only affects `192.168.*`, `10.*`, `172.16-31.*`. Papia's sidecar bound to `127.0.0.1` is unaffected by this proposal even if it ships.

### Q3: Electron Managed-Sidecar Lifecycle Best Practices (2025–2026)

**Port collision handling:**

Three strategies, in preference order:

1. **Fixed port with startup collision detection:** Attempt to bind the fixed port. If `EADDRINUSE`, check if the existing listener is _this app's_ sidecar (health-check `GET /health` and verify a known response). If yes, adopt it (dev-mode scenario). If no, attempt to kill the stale process (look up PID on the port), then retry after 500ms. If still busy after N retries, fall back to ephemeral.
2. **Ephemeral port (`:0`) with IPC discovery:** The sidecar binds to `127.0.0.1:0`, the OS assigns a port. The sidecar writes the assigned port to stdout or a known temp file. The main process reads it and injects the port into the renderer via `contextBridge`. This eliminates port collisions entirely at the cost of a more complex port-discovery flow. Used by the Tandem engine (stored as `TANDEM_ENGINE_PORT`), and the daintree OAuth loopback flow.
3. **Fixed port + retry with exponential backoff:** Simple but slow. Max 3 retries with 1s / 2s / 4s backoff is a reasonable cap (total: ~7s). Beyond that, show an error dialog.

**Zombie / orphan process prevention:**

- **macOS/Linux:** Set the sidecar subprocess's process group (`{detached: false}` in `child_process.spawn` or use `utilityProcess`). On Electron crash / SIGKILL, the OS delivers SIGHUP to the child if `detached: false`. Additionally, implement a parent-PID watchdog inside the sidecar: poll `kill(ppid, 0)` every few seconds; if `ESRCH`, self-exit.
- **Windows:** Windows does not have Unix parent-child process relationships. The correct solution is **Windows Job Objects** with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`. Add the sidecar PID to a Job Object immediately after spawning; when the Electron main process exits (even via crash), the OS closes the Job Object handle and kills all member processes. Use `electron-job-addon` or implement via `ffi-napi`. Electron itself uses this pattern for its own renderer processes since Electron 6. This is not optional on Windows for production-quality zombie prevention.
- **Auto-update race:** When Electron auto-updates and restarts, it closes the old Job Object, killing the sidecar. The new instance spawns a new sidecar. The sidecar kill before restart is required to prevent port conflict. Pattern from the Tandem reference implementation: kill sidecar → poll `/health` until it stops responding (5s deadline) → restart app.

**Graceful shutdown ordering:**

1. App receives close/quit event.
2. Send SIGTERM to sidecar process group (Unix: `process.kill(-pid, 'SIGTERM')`; Windows: `TerminateJobObject`).
3. Wait up to 3s for sidecar to exit cleanly (drain in-flight requests).
4. If still alive after timeout: SIGKILL (Unix) / `TerminateProcess` (Windows).
5. `wait()` / `waitpid()` to reap zombie (critical on Unix — without this, the process table entry persists).

**Supervision loop:**

- After sidecar launches, poll `GET /health` every 200ms with a 15s overall timeout for "ready" state before showing the window. Show a loading/splash screen during this window.
- After ready: poll `/health` every 10–30s to detect crashes.
- On crash detected: exponential backoff restart (1s, 2s, 4s, max 3 retries). After all retries exhausted: show an in-app banner "Agent offline — click to restart" rather than crashing the whole app.
- Emit sidecar status events to renderer via IPC so UI can show offline/degraded state.

**Startup latency masking:**

- Python + FastAPI cold start on a clean venv: 2–5s typical, up to 10s on first run with dependency import (mlx-whisper particularly slow).
- Strategy: Show app UI immediately from the hosted web app. Sidecar-dependent features (ASR, inference) show a loading/skeleton state until health check passes. Do NOT block window creation on sidecar ready.

**Windows console suppression:**

- On Windows, spawning a Python process with `child_process.spawn()` may flash a console window. Use `windowsHide: true` in spawn options: `spawn(cmd, args, { windowsHide: true })`. Also use `stdio: ['ignore', 'pipe', 'pipe']` (not `'inherit'`) to prevent the console window from inheriting the parent's console.

### Q4: Python Sidecar Packaging Trade-offs (2025–2026)

**Bundled-in-installer approaches:**

1. **PyInstaller (`-F` one-file mode):** Single executable, offline-ready, no Python prerequisite. Cons: slow build (1–5 min per platform), build must run on target OS (no cross-compilation), antivirus false positives common (UPX-compressed executable), `--onefile` uses a temp directory for extraction on each run (slow startup 3–10s). On macOS, code-signing the resulting binary requires signing each bundled `.so` / `.dylib` file individually, which is labor-intensive. Used by: TryNudge/desktop (Windows-only sidecar), dieharders example Tauri app, early Continue.dev prototypes.

2. **python-build-standalone (now maintained by Astral, 2024-):** Provides a complete, statically-linked, relocatable Python interpreter as a `.tar.gz`. Download the `install_only_stripped` variant for the target platform (~15–25 MB compressed per platform). Bundle it in the Electron `extraResources`. At runtime, use the bundled Python binary to run the sidecar Python files directly (no freezing needed). This is what Simon Willison's Datasette.app uses, and what AutoApply uses (per the packaging documentation). Significantly simpler than PyInstaller: just `pip install -r requirements.txt` into the bundled Python at build time. Good cross-platform story since Astral took stewardship. Supports macOS Apple Silicon + Intel, Windows x64/arm64, Linux x64/arm64.

3. **Nuitka:** Compiles Python to C, produces smaller binaries than PyInstaller with better startup time. Less common in Electron apps; more suitable for performance-critical CLI tools.

**Download-on-first-use approaches:**

4. **uv / uvx:** `uv` is now the canonical Python toolchain manager (developed by Astral, fast, cross-platform). `uv run app.py` auto-creates an isolated venv and installs dependencies on first run. For Electron: ship a bundled `uv` binary (single static binary, ~10 MB) in `extraResources`. On first "enable local mode": spawn `uv run --python 3.11 fastapi_sidecar.py`. uv downloads Python and dependencies if absent. Pros: the Electron installer stays small; uv itself is a static binary requiring no install. Cons: first-run requires internet; uv binary must itself be integrity-checked and versioned; adds a download UX problem to solve.

5. **uvbox / pyfuze (online mode):** Newer wrappers around uv that produce a small cross-platform launcher binary that downloads and caches everything at first run. Still experimental / low adoption.

**What shipping apps actually do (2025):**

- **Jan.ai:** Uses Tauri + llama.cpp plugin. Downloads model files on first use. The inference engine (llama.cpp) is bundled as a native binary per platform. No PyInstaller.
- **Continue.dev:** Originally tried PyInstaller, moved to TypeScript/esbuild for config, now has a TypeScript-based proxy instead of a Python sidecar.
- **Cursor:** Uses a bundled Node.js "bridge" binary (`cursor-sdk-bridge`), not Python. AI inference is remote (cloud).
- **Open WebUI:** Docker-based, not a packaged Electron app.
- **AutoApply:** Uses `python-build-standalone` bundled into `extraResources` — this is the closest analog to what Papia needs (FastAPI + ML inference in Electron).

**Recommendation for Papia Phase 2:**

Use `python-build-standalone` (Astral-maintained, stable release cadence) bundled in `extraResources` as the Phase 2 approach. It avoids PyInstaller's AV false-positive problem and supports all three platforms from a single build pipeline. mlx-whisper (Apple Silicon only) can be added as a conditional `pip install` at bundle-time. Integrity verification: SHA-256 checksum the downloaded python-build-standalone tarball against the `.sha256` files Astral publishes alongside each release; verify at build time, not at runtime.

**Size estimate:** python-build-standalone `install_only_stripped` for one platform is ~15–20 MB compressed. Add FastAPI + uvicorn + numpy/torch + mlx-whisper: ~500 MB – 2 GB depending on model inclusion. This confirms the ADR's Phase 2 lean toward download-on-demand for the model weights, with only the Python runtime + sidecar code bundled.

**uv as Phase 3 upgrade path:** Once the `python-build-standalone` bundling is working, the uv-managed approach can replace the bundled runtime to reduce installer size, but adds download-on-first-use complexity. Treat as a Phase 3 optimization.

### Q5: PWA vs. Electron in 2025–2026

**What PWAs can do (as of 2025):**

- Installable to dock/taskbar/start-menu via Web App Manifest.
- Window Controls Overlay: custom titlebar area with web content.
- File System Access API: read/write arbitrary files with user permission (no sandboxing) — covers the same FS use case as ADR-0012 FS mode.
- Badging API: app icon badges (macOS/Windows).
- Background Sync, Periodic Background Sync: background task scheduling (limited).
- Protocol handler registration: `navigator.registerProtocolHandler()` covers simple `web+papia://` links.
- Offline via service worker caching.
- Web Share / Web Share Target.
- Local Font Access API (stable in Chrome 103+).

**What PWAs definitively CANNOT do in 2025–2026:**

- **Global hotkey** (keyboard shortcut active when app is backgrounded): No web API. The Keyboard API is limited to `keydown` while the page has focus. There is no `registerHotkey()` API for PWAs. This is the primary gap.
- **System tray / menu bar extra**: No Web API. The Badging API adds a badge to the app icon but does not add a tray icon with its own menu. Electron's `Tray` API is the only reliable cross-platform solution.
- **Spawn and supervise a child process**: No web API. The Compute Pressure API reads system pressure but cannot spawn processes. This is the sidecar gap.
- **Deep OS integration**: No app-level notification actions beyond what the Notifications API exposes, no widget API outside ChromeOS, no App Intents.

**Isolated Web Apps (IWAs):**

IWAs are a Chrome-only origin trial that provides a high-trust web application model using the `isolated-app://` protocol. They can get access to elevated permissions (screen monitoring, direct socket access, etc.) but are:

- Chrome-only (not Firefox, not Safari, not macOS Safari-based browsers)
- Enterprise-targeted (deployed via enterprise policies)
- Not equivalent to a conventional desktop app distribution model

IWAs do not solve the global hotkey or system tray gap for consumer desktop apps. They are not a practical alternative to Electron for Papia's use case.

**PWA + Electron comparison (2025):**

| Capability            | PWA               | Electron               |
| --------------------- | ----------------- | ---------------------- |
| Dock/taskbar icon     | Yes               | Yes                    |
| Offline (IndexedDB)   | Yes               | Yes                    |
| File System Access    | Yes               | Yes                    |
| Global hotkey         | No                | Yes                    |
| System tray           | No                | Yes                    |
| Spawn sidecar process | No                | Yes                    |
| Installer size        | ~0 MB             | 80–150 MB base         |
| Memory overhead       | ~50 MB            | ~150–250 MB (Chromium) |
| Cross-platform parity | Browser-dependent | Uniform Chromium       |

**Verdict:** For Papia's stated load-bearing requirements (global hotkey for "summon and dictate" + system tray + managed localhost sidecar), PWA is insufficient in 2025–2026. The ADR's rejection of PWA-as-primary is correct. A PWA manifest can be shipped as a secondary low-cost surface (the ADR notes this) but cannot replace the shell.

## Trade-offs and Considerations

**Where the ADR is correct:**

- The core premise — Electron as a thin shell over the hosted web app — is the right pattern for 2025–2026, consistent with Figma, Notion, and Claude desktop.
- The loopback-HTTP choice for sidecar communication (per ADR-0007) is correct; no need for ZeroMQ.
- The per-launch token approach is the right direction for sidecar auth when Phase 1 loads `papia.studio` directly.
- The ADR correctly identifies sidecar lifecycle failure modes (port collision, zombies, startup latency, supervision loop) as real engineering in "Negative consequences."
- The decision to keep ASR cloud-default, making the Python sidecar optional, is correct for keeping the base installer small.
- Tauri rejection for v0 is reasonable; the main process is deliberately thin enough to swap later.

**Where the ADR is thin or incorrect:**

1. **Token threat model is incomplete.** The ADR says "the per-launch loopback token introduces a small but real attack surface" but does not articulate the fundamental point: the token does not protect against XSS on `papia.studio`. The security property the token provides is defense against external websites probing the sidecar, not defense against renderer compromise. Phase 2 must document this clearly, and the sidecar's API surface should be limited accordingly (no shell exec, no arbitrary FS access).

2. **CSP `connect-src` is a server-side concern.** The ADR mentions "the shell-to-sidecar boundary uses a per-launch loopback token" but does not address that `papia.studio`'s CSP headers (served by Vercel) must explicitly allow `http://127.0.0.1:<port>`. This is not in the Electron shell's control — it requires a change to the production web app deployment. This must be planned for Phase 1. Without this, the renderer cannot `fetch()` the sidecar at all.

3. **Origin filtering is described ambiguously.** Open Question 4 asks "should the sidecar additionally enforce an origin / Sec-Fetch-Site posture similar to Figma's?" — but the FigmaAgent exploit report shows that origin-only filtering with the FigmaAgent MCP bridge had a critical vulnerability (`!origin` check that passed for non-browser clients). The answer to Open Question 4 is: yes, add origin filtering as a secondary layer, but do NOT rely on it as the primary security measure. The per-launch token is primary; origin filtering is belt-and-suspenders.

4. **Phase 2 effort is underestimated.** "Moderate" is too optimistic. Phase 2 requires: Windows Job Objects for orphan prevention, ephemeral-port discovery or collision handling logic, SIGTERM/SIGKILL shutdown sequencing, health-check supervision loop with restart, startup latency masking UI, Python runtime bundling with code signing on macOS (each `.dylib` in python-build-standalone must be individually signed for notarization), and the token auth design. This is 4–8 developer-weeks, not "moderate."

5. **macOS quarantine for bundled binaries.** Any binary downloaded or bundled that is not signed by the distributing app's Developer ID will be quarantined by macOS Gatekeeper. The python-build-standalone tarball and all its `.so` / `.dylib` files must be signed with the app's Developer ID certificate during the build, or they will be blocked at runtime. The Electron builder signing step must cover `extraResources` explicitly.

6. **Windows console window on Python spawn.** Not mentioned in the ADR. Must use `windowsHide: true` in spawn options.

7. **`text-server` vs FastAPI scope ambiguity.** The Author's Notes flag this: "does the managed sidecar also host `text-server`?" This should be resolved before Phase 2 spec is written. Running two separate sidecar processes adds port management complexity; running them as one combined sidecar requires understanding whether `text-server` is Node.js or Python.

## ADR-0027 Verdict and Specific Tightenings

### What the ADR has right

The strategic direction is sound and the reference app pattern (Figma/Notion/Claude) is appropriate. The key technical choices — loopback HTTP, per-launch token, cloud-default base installer — are all defensible. The phased plan and the honest enumeration of negative consequences are well-reasoned.

### What is thin or wrong

The ADR has three material gaps and several smaller ones:

**Material gap 1 — CSP is unplanned.** The ADR does not name `connect-src` at all. Before Phase 1 ships, the `papia.studio` Vercel deployment must serve `Content-Security-Policy: connect-src 'self' http://127.0.0.1:<port>` (or `http://127.0.0.1:*` if using ephemeral ports). This is a server-side change, not a shell-side change, and must be coordinated.

**Material gap 2 — Token threat model is incomplete.** The per-launch token does not protect against XSS on `papia.studio`. The correct claim is: the token prevents cross-site probing from external origins, not renderer compromise. Phase 2 design must document this and ensure the sidecar API surface is limited (no privileged OS operations).

**Material gap 3 — Windows orphan prevention is unspecified.** On Windows, `child_process.spawn()` children survive Electron crashes without Windows Job Objects. This is not optional for a production-quality Phase 2.

### Specific tightenings before flipping to Accepted

1. **Add a CSP `connect-src` decision.** State explicitly: "The `papia.studio` Vercel deployment must serve `connect-src http://127.0.0.1:<port>` alongside existing CSP headers. This is a prerequisite for Phase 1 loading the hosted app with sidecar communication. The port range (fixed vs ephemeral) must be decided before this header is written."

2. **Correct the token threat model.** Replace "introduces a small but real attack surface" with: "The per-launch token protects against external websites probing the sidecar but does NOT protect against XSS on `papia.studio`. The sidecar's API surface must be limited to operations the hosted web app could legitimately request; no shell exec, no arbitrary file system access."

3. **Add Windows Job Object requirement to Phase 2 scope.** Add to Negative consequences or Phase 2 scope: "Windows orphan prevention requires Windows Job Objects with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`; Unix parent-watchdog pattern for macOS/Linux."

4. **Resolve the sidecar scope ambiguity.** Add a note to Open Question 5 (or create a new open question): "Does the managed sidecar also host `text-server`, or only the FastAPI inference server? Two separate sidecar processes add port management complexity. Decide before Phase 2 spec."

5. **Revise Phase 2 effort estimate.** Change "Moderate" to "Significant (estimated 4–8 developer-weeks)" in the phased plan table, reflecting: Python bundling + code signing, Windows Job Objects, SIGTERM/SIGKILL lifecycle, health-check supervision, token auth design, startup latency masking UI.

6. **Add macOS quarantine handling.** Note in Phase 2 scope: "python-build-standalone `.dylib` / `.so` files must be individually signed with the app's Developer ID before notarization. The electron-builder signing config must explicitly include `extraResources`."

7. **Add origin filtering as a secondary defense.** Add to Decision §3: "The sidecar additionally checks the `Origin` request header against an allowlist (`https://papia.studio`, `http://localhost:3001` in dev). Origin filtering is belt-and-suspenders; the per-launch token is the primary authentication mechanism. Do not implement a `!origin → allow` bypass — any missing-origin request must be rejected."

## References

- W3C Secure Contexts spec §4.1 — http://127.0.0.0/8 and [::1] are "potentially trustworthy": https://w3c.github.io/webappsec-secure-contexts/
- W3C Mixed Content spec — loopback is exempt: https://www.w3.org/TR/mixed-content/
- MDN Mixed Content docs (2025): https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content
- Chromium commit 130ee686f — Stop blocking http://127.0.0.1 as mixed content (June 2016): https://chromium.googlesource.com/chromium/src.git/+/130ee686f
- Electron PR #30885 — suppress insecure resource warning for 127.0.0.1, [::1] (2021): https://github.com/electron/electron/pull/30885
- Electron security tutorial: https://electronjs.org/docs/latest/tutorial/security
- Electron security advisory CVE-2023-29198 — context isolation bypass: https://github.com/electron/electron/security/advisories/GHSA-p7v2-p9m8-qqg7
- Figma desktop app / FigmaAgent docs: https://help.figma.com/hc/en-us/articles/5601429983767-Guide-to-the-Figma-desktop-app
- AgentSeal exploit — FigmaAgent MCP bridge origin-check bypass (2025): https://agentseal.org/mcp/figma-console-mcp/exploit-report
- Tandem engine sidecar lifecycle: https://github.com/frumu-ai/tandem/blob/main/docs/ENGINE_COMMUNICATION.md
- Tauri sidecar process lifecycle patterns: https://takazudomodular.com/pj/zudo-tauri/docs/architecture/process-lifecycle/
- electron-job-addon — Windows Job Objects: https://libraries.io/npm/electron-job-addon
- Raymond Chen (Microsoft) — Destroying child processes with Job Objects: https://devblogs.microsoft.com/oldnewthing/20131209-00/?p=2433
- Electron PR #17802 — launch child processes in a job (2019): https://github.com/electron/electron/pull/17802
- python-build-standalone (Astral, 2024 stewardship): https://astral.sh/blog/python-build-standalone
- Simon Willison TIL — bundling Python inside Electron: https://til.simonwillison.net/electron/python-inside-electron
- AutoApply distribution/packaging docs — python-build-standalone in Electron
- Isolated Web Apps introduction: https://developer.chrome.com/docs/iwa/introduction
- WICG Local Network Access explainer: https://github.com/WICG/local-network-access/blob/main/index.bs
- Blink intent — Treat http://localhost as secure context: https://groups.google.com/a/chromium.org/g/blink-dev/c/RC9dSw-O3fE/m/E3_0XaT0BAAJ
- hora Calendar blog — Native vs Electron vs PWA (April 2026): https://horacal.app/blog/2026-04-14-native-app-vs-electron-pwa/
- DeepChat openExternal RCE via XSS in Electron (SecureLayer7, 2026): https://blog.securelayer7.net/deepchat-openexternal-rce-via-xss-in-electron/

<!-- AUTO-GENERATED: End -->

<!-- TEAM-NOTES: Start -->

## Team Context

_Add project-specific notes, implementation references, and team knowledge here._

<!-- TEAM-NOTES: End -->
