# ADR-0027: Desktop Shell with Managed Localhost Agent

## Status

Accepted (Phase 1 implemented in spec 054) — 2026-06-11. Originally Proposed 2026-06-05.

Builds on [ADR-0007](./0007-asr-web-first-hybrid.md) (Web-First Hybrid ASR) and [ADR-0012](./0012-ide-first-platform-architecture.md) (IDE-First Platform Architecture).
Does **not** revive [ADR-0003](./0003-zeromq-ipc.md) — sidecar IPC stays HTTP-over-localhost per ADR-0007.
Related: [ADR-0004](./0004-local-first-indexeddb.md) (Local-First with IndexedDB).
Implementation: **Phase 1** in [`arkhe/specs/054-adr0027-desktop-shell/`](../../arkhe/specs/054-adr0027-desktop-shell/) — new workspace-excluded `packages/desktop-shell` (web + sidecar coordination, Electron shell skeleton, native capability layer, unsigned macOS build). Phases 2–3 TBD.

## Context

ADR-0007 pivoted Papia ASR away from a heavy Electron + ZeroMQ + PyInstaller desktop app toward a web-first hybrid, leaving `packages/desktop` as deprecated scaffolding (excluded from the pnpm workspace). It explicitly left one door open: Electron may be revisited "if native features (system tray, global hotkeys) are needed."

ADR-0012 then delivered most of the capabilities a desktop app would traditionally justify — filesystem mode (File System Access API), the `vscode-papia` extension, `@papia/text-cli`, and a local-mode auth bypass (`PAPIA_LOCAL_MODE`) for a localhost-bound `text-server`. So the remaining gap is narrow: OS-native affordances the browser cannot reach (global hotkey, system tray, a focused chromeless window, deep links, frictionless local-server startup).

The motivating reframe: the desktop apps we want to emulate — **Notion, Figma, and the Claude desktop app** — are not native rewrites. They are the same web application running inside an Electron shell, with a thin native layer on top, and (critically) they do **not** bundle a heavy offline ML stack into the core download:

- **Figma** embeds the Figma web page in Electron and ships a small local helper (`FigmaAgent`) that runs an HTTP/HTTPS server bound to `127.0.0.1`, accepts connections only from `figma.com`, and exposes locally installed fonts to the web app. This is conceptually identical to our localhost `text-server` / FastAPI inference server.
- **Claude desktop** is an Electron shell with a global summon hotkey and managed local connector (MCP) servers.
- **Notion** is an Electron wrapper adding a system tray, deep links, and an offline cache.

The earlier objection (2 GB downloads, PyInstaller pain, code-signing burden) applied to the _offline-ML-bundled_ desktop model. It does not apply to the _web-app-shell + managed-localhost-agent_ model, because the base app stays light and the Python/model stack remains a managed sidecar rather than a bundled monolith.

## Decision

Ship a Papia Studio desktop app as a **thin native shell over the existing web app, plus a managed localhost agent** — the Figma `FigmaAgent` / Claude-MCP pattern. The web app (`skrebe-web`) remains the single canonical product; the desktop build is a distribution and native-capability layer, not a fork.

### 1. Shell over the canonical web app

Electron loads either the hosted app (`papia.studio`) or a packaged Next.js build. No UI is rebuilt; the "same app, two runtimes" design and platform adapters established for Skrebe make the editor side near-free to wrap.

### 2. Framework: Electron

Electron is chosen for parity with the reference apps, mature support for the sidecar/global-hotkey/auto-update patterns, and direct loading of the Next.js app. Tauri (smaller binaries, Rust shell) is noted as an alternative but rejected for v0 because it adds a second language to the shell and still requires us to manage the sidecar ourselves; revisit only if install size becomes a real constraint.

### 3. Managed localhost agent (the FigmaAgent equivalent)

The existing **FastAPI inference server** (bound to `127.0.0.1`) becomes the sidecar the shell spawns and supervises on launch. **`text-server` is NOT in scope for the desktop shell** — it remains a separate process for `vscode-papia` / `text-cli` per ADR-0012. Managing two heterogeneous runtimes (Node + Python) in the shell is explicitly rejected for v0; if `text-server` later needs in-shell management, that is a follow-up ADR. Communication with the FastAPI sidecar stays HTTP/REST over loopback per ADR-0007 — **ZeroMQ (ADR-0003) is not revived**.

**Auth: per-launch loopback token + secondary origin allowlist.** On launch the main process generates a 256-bit CSPRNG token, passes it to the sidecar as a startup env var (`PAPIA_SIDECAR_TOKEN`), and exposes it to the renderer via `contextBridge` (with `contextIsolation: true` and `nodeIntegration: false`) as `window.electronAPI.getLoopbackToken()`. The hosted `papia.studio` web app **feature-detects the shell** (`if (window.electronAPI?.getLoopbackToken)`) and sends the token as `Authorization: Bearer <token>` on every sidecar request. This requires a coordinated change in the `skrebe-web` codebase, not just the Electron shell — call it out in the Phase 1 spec. `PAPIA_LOCAL_MODE` is **not** the desktop auth mechanism (it short-circuits on `VERCEL=1`, which is set on the hosted deployment); it remains the `vscode-papia` / `text-cli` mechanism unchanged.

**Threat model the token does and does not cover.** The token defends against _cross-origin probing of the sidecar from other apps or scripts on the host_ — that is the FigmaAgent / Claude MCP threat. It does **not** defend against an XSS on `papia.studio`: any JavaScript running in the renderer can read the token. The mitigation is to keep the sidecar API surface narrow (ASR inference only — no shell-level filesystem, process, or credential operations). The sidecar additionally enforces an `Origin: https://papia.studio` allowlist as a secondary defense; **never `!origin → allow`** (the 2025 AgentSeal exploit of a Figma-adjacent MCP bridge collapsed exactly on that footgun).

**CSP coordination (Phase 1, server-side).** The hosted `papia.studio` Vercel deployment must serve `Content-Security-Policy: connect-src 'self' http://127.0.0.1:<port>` so the renderer is permitted to call the sidecar. This is a deployment change, not a shell change — without it the Phase 1 architecture silently fails. Mixed-content blocking is _not_ a concern: Chromium's W3C Secure Contexts implementation treats the entire `127.0.0.0/8` CIDR as potentially trustworthy, and Electron inherits this. The sidecar's CORS middleware must whitelist `https://papia.studio` (not `*`) and handle the `OPTIONS` preflight that the `Authorization` header triggers.

### 4. Phase 1 loads the hosted web app

Phase 1 loads `papia.studio` directly (Open Question 3, resolved). The packaged Next.js build is a Phase 3 offline upgrade. This keeps Phase 1 small and always-current, and matches the Figma/Notion/Claude desktop pattern. The auth design in §3 is what makes this viable — without the loopback token, hosted-app + managed sidecar would not compose.

### 5. Native capability layer

The shell adds: a global hotkey for quick capture/transcribe, a system tray icon, a chromeless focused window, a `papia://` deep-link handler, native file open/save (complementing the File System Access API from ADR-0012), and an offline editor cache.

### 6. Cloud-default, light base download

ASR cloud mode (Modal) remains the default so the base installer stays small. The Python/Whisper sidecar is an optional managed component, not a bundled prerequisite — avoiding the multi-GB installer that ADR-0007 rejected.

## Alternatives considered

- **Do nothing — keep web-first + VS Code + filesystem mode.** ADR-0012 already delivered filesystem persistence, the `vscode-papia` extension, and `@papia/text-cli`, so the remaining surface is small. Rejected because two concrete affordances — a process-wide global hotkey for "summon and dictate" and a persistent system-tray entry point — are reachable from neither a browser tab nor a VS Code extension, and they materially shape the "always one keystroke away" product feel the reference apps establish.
- **PWA install (`manifest.json` + service worker).** Cheapest path to a dock/start-menu icon, an installable window without browser chrome, and an offline editor cache for the IndexedDB-backed app. Rejected as the _primary_ surface because PWAs cannot register a global hotkey or a system-tray icon — the two affordances Section 5 names as load-bearing — and cannot supervise a localhost sidecar process. Kept as a _secondary_ low-cost surface; the Phase 1 shell does not preclude shipping a PWA manifest alongside.
- **Tauri (Rust shell, smaller binaries).** Rejected for v0 because it adds a second language (Rust) to the shell, still requires us to manage the Python sidecar ourselves, and trades a known Electron tooling stack for a less-mature one. Revisit if installer size becomes a real constraint; the shell layer is deliberately thin enough to swap.

## Phased Plan

| Phase                           | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                             | Approx. effort                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1 — Native shell**      | Electron shell loading the web app; `contextIsolation: true` + `contextBridge` exposing `getLoopbackToken`; `skrebe-web` feature-detects shell + sends `Authorization` header; CSP `connect-src http://127.0.0.1:<port>` on `papia.studio`; system tray; global hotkey; `papia://` deep links; chromeless window; signed builds. ASR via cloud mode or a user-run local server.                                                                   | ~1–2 focused weeks to a signed, shippable build (optimistic; first-time notarization can add 1 week per platform)                                          |
| **Phase 2 — Managed agent**     | Shell spawns and supervises the FastAPI sidecar; per-launch loopback token wired end-to-end; lifecycle (port collision + adopt-if-healthy); graceful shutdown (SIGTERM → 3s grace → SIGKILL); supervision loop (`GET /health` + restart); **Windows Job Objects with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`** for orphan prevention; `python-build-standalone` (Astral) bundled in `extraResources` (~50–100 MB), model weights download-on-demand. | **Significant (4–8 dev-weeks)** — sidecar lifecycle, Job Objects, runtime bundling, and per-platform notarization of the embedded Python are the real work |
| **Phase 3 — Polish (optional)** | Auto-update channel; per-platform CI; notarized releases for macOS/Windows/Linux; offline cache hardening; packaged Next.js build for offline editor.                                                                                                                                                                                                                                                                                             | One-time setup + ongoing maintenance                                                                                                                       |

`packages/desktop` (the deprecated ADR-0003 scaffold) is either revived in place or replaced with a fresh `packages/desktop-shell` package; the decision is deferred to the implementing spec.

## Consequences

### Positive

- **Reuses the canonical web app** — one codebase, no UI fork; the platform-adapter design pays off here.
- **Reconciles with ADR-0007** — this is the lighter Electron path that ADR explicitly left open, not a reversal; HTTP-over-loopback continuity is preserved.
- **Removes the terminal step** — Phase 2 has the shell start the sidecar, fixing the main ergonomic complaint about local mode.
- **Light base download** — cloud-default keeps the installer small; no bundled multi-GB model.
- **Native affordances** — global hotkey, tray, deep links, and a focused window deliver the Notion/Figma/Claude feel.
- **127.0.0.1 binding reuse** — the loopback transport from ADR-0012 carries over unchanged; only the auth handshake is new (per-launch loopback token, see Decision §3).

### Negative

- **A third runtime target** to maintain alongside web and the VS Code extension.
- **Code signing + notarization** are unavoidable one-time setup costs for any distributed desktop app (macOS notarization, Windows signing).
- **Auto-update infrastructure** must be built and maintained for a credible desktop product.
- **Sidecar lifecycle failure modes** — port collision when the user already has a server running, zombie processes on shell crash or update (mitigated on Windows by Job Objects with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`, on POSIX by a parent-PID watchdog inside the sidecar), startup latency between window-open and sidecar-ready, and the need for a "sidecar unhealthy → restart / show banner" supervision loop. These are well-known Electron sidecar problems and need real engineering in Phase 2, not just "spawn and supervise."
- **Sidecar distribution complexity (now reduced, not eliminated)** — Phase 2 bundles the Python _runtime_ (`python-build-standalone`, ~50–100 MB compressed in `extraResources`, precedent: Datasette.app, AutoApply); model _weights_ (500 MB – 2 GB) remain download-on-first-use with checksum verification. This avoids PyInstaller's AV-false-positive and extraction-latency tax, but adds a per-platform notarization burden (next bullet) and an integrity-checked weight downloader with resume / recovery on partial failures.
- **macOS notarization of embedded Python** — every `.dylib` and `.so` inside `python-build-standalone` must be individually signed with the app's Developer ID via an `electron-builder` `afterSign` hook covering `extraResources`. Skipping any one of them produces a Gatekeeper block at runtime that is hard to diagnose. This is one-time setup but unavoidable.
- **New auth boundary to design and secure** — the per-launch loopback token (Decision §3) introduces a small but real attack surface (token generation, transport from shell to renderer via `contextBridge`, scope/lifetime, the feature-detect contract with the hosted `skrebe-web` app, the origin-allowlist secondary check). Must be designed before Phase 2 ships. Threat model is bounded: token defends against cross-origin probing, not against XSS on `papia.studio` — the sidecar API surface must stay narrow accordingly.

### Neutral

- ADR-0003 (ZeroMQ IPC) remains superseded; this ADR does not change that — the sidecar speaks HTTP.
- Tauri remains a viable future migration if binary size matters; the shell layer is deliberately thin enough to swap.
- The desktop app and the `vscode-papia` extension are complementary surfaces, not competitors — both consume the same `@papia/text-core` and local-server contracts.

## Open Questions

1. ~~**Package identity** — revive `packages/desktop` or scaffold a clean `packages/desktop-shell`?~~ **Resolved (spec 054):** scaffolded a clean, workspace-excluded `packages/desktop-shell` with no `zeromq` and no renderer bundle; the old ZeroMQ-era `packages/desktop` scaffold stays deprecated.
2. **Sidecar distribution** — finalize the split between bundled and downloaded. Current lean (per the research doc, see References): **runtime bundled** (`python-build-standalone` via Astral, `install_only_stripped` variant, ~15–25 MB compressed per platform in `extraResources`), **weights download-on-first-use** with checksum verification. Precedent: Datasette.app, AutoApply. Decide before Phase 2 cuts code.
3. **Auto-update channel** — GitHub Releases + electron-updater, or a hosted update server? (Defer to Phase 3.)
4. ~~**Loopback hardening** — beyond the per-launch token in Decision §3, should the sidecar additionally enforce an origin / Sec-Fetch-Site posture similar to Figma's "accept only from the app origin"?~~ **Resolved (spec 055): yes — strict Origin + Host.** The sidecar validates `Origin` (exact-match against the 5-origin allowlist; missing/`null` → 403) **and** `Host` (exact-match `{127.0.0.1:8000, localhost:8000}`, never suffix-match — CVE-2024-28224) on top of the constant-time token compare, checked cheap→expensive. Design + rationale in [`docs/30-research/adr0027-phase2-managed-agent-design.md`](../30-research/adr0027-phase2-managed-agent-design.md) §3.
5. **Token scope and rotation** — **half-resolved (spec 055).** The threat-model half is settled: the per-launch token lives for the **lifetime of the shell process** and is re-injected unchanged on sidecar restart (design doc §0 + spec 055 Phase-0 decision). The **rotation** half (rotate on idle / sleep / restart) is **deferred by decision** — explicitly out of scope for spec 055, tracked for a follow-up (2b).

(Resolved in this ADR: hosted vs. packaged web app — Phase 1 loads `papia.studio` directly, per Decision §4.)

**Resolved in Phase 1 (spec 054):** Open Question 1 (clean `packages/desktop-shell`). Phase-1 scope locked to **macOS-only (Apple Silicon)** with an **ad-hoc/unsigned** build (Developer ID notarization → Phase 3). The loopback token is plumbed end-to-end but **sent-not-validated** (no shell-spawned sidecar in Phase 1); CSP `connect-src http://127.0.0.1:8000` and the `127.0.0.1` sidecar bind shipped with it. Open Questions 2–5 remained Phase-2/3.

**Resolved in Phase 2, slice 1 (spec 055):** the **lifecycle + auth** core of the Phase-2 row above — the shell spawns / supervises / shuts down the sidecar (SIGTERM → 3s → SIGKILL; adopt-if-healthy; restart loop), the loopback token is flipped from sent-not-validated to **enforced** (Origin + Host + token, fail-closed boot), and `/api/transcribe` ships the §4 P0 hardening (single-flight 429, dual size-cap 413, generic 500). Orphan prevention is the **POSIX parent-PID watchdog** (Windows Job Objects still deferred). **Still deferred to a follow-up (spec 2b) / Phase 3:** `python-build-standalone` runtime bundling + per-platform notarization, model-weights downloader, Windows Job Objects + cross-platform, token rotation (OQ5 scheduling half), auto-update (OQ3).

## Author's Notes

- **Assumption**: I'm asserting that global hotkey + system tray are concrete enough user value to justify a third runtime target, without user research. The "Notion/Figma/Claude feel" framing is product taste, not a measured gap. If the actual demand turns out to be just "an offline-capable editor," a PWA may be the better answer and this ADR is over-built. The Alternatives section partially mitigates this by allowing a PWA manifest to ship as a secondary surface alongside the shell.
- **Assumption**: The hosted `papia.studio` app will adopt the `window.electronAPI?.getLoopbackToken?.()` feature-detect contract and the CSP `connect-src http://127.0.0.1:<port>` header as part of Phase 1. These are coordinated changes in the `skrebe-web` codebase + the Vercel deployment config — not just the Electron shell. If either slips, Phase 1 ships without working sidecar auth.
- **Uncertainty**: Phase 1 effort ("1–2 focused weeks to a signed build") is gut-feel; first-time macOS notarization and Windows signing can each consume a week alone for a solo maintainer. The table now flags this inline. Treat as optimistic.
- **Uncertainty**: Token scope / lifetime is deferred to the Phase 2 spec (Open Question 5). The current sketch assumes one token for the lifetime of the shell process; rotation on idle / sleep / sidecar restart is unmodelled.
- **Shortcut**: The threat-model statement ("token does not defend against XSS on `papia.studio`") is correct but does not yet name _which_ sidecar endpoints would be unsafe to expose given that limit. Phase 2 should produce an explicit "narrow API surface" inventory before code is written.

## References

- [ADR-0003](./0003-zeromq-ipc.md) — ZeroMQ for Electron-Python IPC (superseded; not revived here)
- [ADR-0004](./0004-local-first-indexeddb.md) — Local-First with IndexedDB
- [ADR-0007](./0007-asr-web-first-hybrid.md) — Web-First Hybrid Architecture for ASR
- [ADR-0012](./0012-ide-first-platform-architecture.md) — IDE-First Platform Architecture
- Figma desktop font helper (`FigmaAgent`, localhost HTTP/HTTPS, figma.com-only): <https://help.figma.com/hc/en-us/articles/360039956894-Add-a-font-to-Figma>
- Electron auto-update: <https://www.electronjs.org/docs/latest/tutorial/updates>
- Tauri (alternative shell): <https://tauri.app/>
- Internal research: [`docs/30-research/electron-remote-origin-renderer-managed-localhost-sidecar.md`](../30-research/electron-remote-origin-renderer-managed-localhost-sidecar.md) — informed the loopback token + CSP + Windows Job Objects + `python-build-standalone` decisions in §3 and the Phase 2 effort estimate
