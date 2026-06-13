---
title: "ADR-0027 Phase 2 — Managed Agent Design: Sidecar API-Surface Inventory, Threat Model & Hardening"
version: "1.0.0"
status: Adopted
created: 2026-06-13
last_updated: 2026-06-13
slug: adr0027-phase2-managed-agent-design
tags:
  [
    "adr-0027",
    "desktop-shell",
    "sidecar",
    "security",
    "threat-model",
    "fastapi",
    "asr",
    "phase-2",
  ]
---

# ADR-0027 Phase 2 — Managed Agent Design

> **Status: Adopted — implemented in spec 055.** This is the design groundwork ADR-0027's
> Author's Notes required **before** Phase 2 cut code (the "narrow sidecar API surface
> inventory" shortcut). It resolves Open Questions 4 (origin hardening) and the threat-model
> half of Open Question 5 (token scope), and specifies the sidecar's auth + hardening
> contract. §3 (auth rule) + §4 P0 (hardening) were lifted verbatim into
> [`arkhe/specs/055-adr0027-managed-sidecar`](../../arkhe/specs/055-adr0027-managed-sidecar/);
> the §4 P1/P2 robustness items remain follow-ups.

**Source ADR:** [ADR-0027](../adr/0027-desktop-shell-managed-localhost-agent.md) §3.
**Companion research (sourced):** [Securing a Managed Localhost Sidecar](electron-localhost-sidecar-hardening.md) ·
[Electron Remote-Origin Renderer + Managed Localhost Sidecar (Phase 1)](electron-remote-origin-renderer-managed-localhost-sidecar.md).
**Code under design:** [`packages/inference/src/http_server.py`](../../packages/inference/src/http_server.py).

---

## 0. Threat model in one paragraph (the load-bearing frame)

The per-launch 256-bit loopback token defends against **cross-origin probing of the sidecar
by other apps / scripts / malware on the host** (the Figma `FigmaAgent` / Claude-desktop-MCP
threat). It does **NOT** defend against XSS in the renderer: any JavaScript running on
`papia.studio` can read the token via `window.electronAPI.getLoopbackToken()`. The token is
therefore **not** a capability boundary against a compromised renderer. Two consequences drive
this entire document:

1. **Against renderer-XSS**, the only defense is keeping the sidecar's reachable surface so
   narrow that "make the victim transcribe audio" is the worst an attacker can do (§1–§2).
2. **Against cross-origin probing + DNS rebinding**, the token is necessary but **insufficient**
   — after a DNS rebind the browser faithfully forwards `Authorization: Bearer <token>` to the
   rebound address, so only **Origin + Host header validation** stops the confused-deputy (§3).

---

## Decisions resolved (summary)

| #   | Decision                                      | Resolution                                                                                                     | Strongest support                                                                                                             |
| --- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| D1  | Health endpoint auth                          | **Contentless open liveness** (`200 {"status":"ok"}`, no detail) + **token-gated** model/device/version detail | `claude-local-bridge` pattern; Ollama root returns only `"Ollama is running"`; AgentSeal leaked model/version via open health |
| D2  | Transcribe concurrency                        | **Single-flight `threading.Semaphore(1)`**, immediate **HTTP 429** when held (never block)                     | WhisperX-FastAPI `MAX_CONCURRENT_GPU_TASKS=1`; fast-fast-whisper `=1`→429                                                     |
| D3  | Origin enforcement                            | **Strict: Origin AND token both required; missing/null Origin → 403**                                          | MCP Streamable-HTTP spec normative MUST; MCP Inspector PR#1161 fail-open fix                                                  |
| D4  | Host-header validation _(new, from research)_ | **Exact-match allowlist** `{127.0.0.1:8000, localhost:8000}`, never suffix-match                               | CVE-2024-28224 (Ollama `.localhost` suffix bypass, CVSS 8.8); CVE-2025-66414/66416                                            |
| D5  | Token compare                                 | **`hmac.compare_digest`**; fail-closed at boot if `PAPIA_SIDECAR_TOKEN` unset                                  | Python stdlib guidance; loopback timing attacks demonstrably feasible                                                         |

---

## 1. Endpoint inventory (XSS-safe classification)

"XSS-safe" means: **even if an attacker fully controls the renderer (and therefore holds the
token), calling this endpoint grants no capability beyond the app's intended ASR function.** It
is _not_ "auth protects it" — the token cannot stop renderer XSS by design (§0).

| Endpoint                                                | Method | Auth (Phase 2)             | XSS-safe?                         | Worst-case blast radius (token-bearing renderer-XSS attacker)                                                                                                                                                                                                         | Verdict                                           |
| ------------------------------------------------------- | ------ | -------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| `/api/health`                                           | GET    | **open, contentless** (D1) | Yes                               | None new for XSS. For a cross-origin prober: a contentless `200` only confirms liveness (already observable via raw TCP connect). The rich `{model,device,version}` body — an Apple-Silicon fingerprint + CVE-targeting version — is **moved behind the token** (D1). | Keep, split open/authed                           |
| `/api/transcribe`                                       | POST   | required                   | Mostly (bounded to compute abuse) | **No data theft, no RCE.** Takes uploaded _bytes_, not a host path → no host-data ingress. Output returns to the renderer the attacker already owns → no new exfil channel. Residual = **resource exhaustion**: pin CPU/GPU, drain battery/thermal = local DoS.       | Keep, harden (§4)                                 |
| `/api/models` (list)                                    | GET    | required                   | Yes                               | Fingerprint / info-disclosure (which models installed). No escalation.                                                                                                                                                                                                | Allowed if needed                                 |
| `/api/models/download` **(trigger w/ source param)**    | POST   | required                   | **NO**                            | If it accepts a URL / arbitrary source → **SSRF + arbitrary-host egress + write-to-disk**; if size/repeat → disk-fill DoS. The one proposed addition that breaks the invariant.                                                                                       | **FORBID in sidecar; gate in Electron main (§2)** |
| `/api/models/download-progress` (poll, no source param) | GET    | required                   | Yes                               | Progress of an _internally-initiated_ download. No escalation.                                                                                                                                                                                                        | Allowed (poll only)                               |
| `/api/jobs/{id}/cancel`                                 | POST   | required                   | Yes                               | Cancel victim's in-flight job = annoyance DoS. No escalation.                                                                                                                                                                                                         | Allowed                                           |
| `/api/jobs/{id}` (status)                               | GET    | required                   | Yes                               | Job state / partial text the attacker already supplied. No escalation.                                                                                                                                                                                                | Allowed                                           |

**Interpretation.** Every _legitimate_ sidecar endpoint reduces to either **(a)** read-only
fingerprint/status (info-disclosure only) or **(b)** compute on attacker-_supplied_ bytes
(DoS only) — neither yields file theft or RCE. That is exactly why "keep the surface narrow"
is a _sufficient_ XSS mitigation, not hand-waving. The single dangerous proposal is a
**model-download _trigger_ that accepts a source** (URL / arbitrary id): a progress _poll_ is
fine, but the _trigger-with-a-source_ converts renderer-XSS into SSRF + disk writes and must
not live in the sidecar (§2, category 6).

---

## 2. The narrow-surface invariant (review guardrail)

**Forbidden categories — none may ever be added to the sidecar request surface:**

1. **Filesystem READ of a host path** — _lives instead in:_ the browser File System Access
   API (user-gesture-gated, per-handle — `FsAdapter`, ADR-0023) **or** Electron main behind
   `contextBridge` with explicit dialog/handle checks.
2. **Filesystem WRITE / create / delete by path** — _lives instead in:_ browser FS Access API
   or Electron main with a save dialog. Never the sidecar.
3. **Any parameter that NAMES a host resource — a path, even read-only, even "just to load
   audio from disk"** — _lives instead in:_ nowhere as a sidecar input. The renderer reads the
   file via the FS Access API / file picker and **uploads opaque bytes**; the sidecar never
   sees a path. _(This is the gateway category — the moment `transcribe` accepts `path=`
   instead of bytes, XSS → arbitrary file read.)_
4. **Process spawn / subprocess / shell exec** — _lives instead in:_ the Electron main process
   only, and only for supervising the sidecar itself (ADR-0027 lifecycle), never parameterized
   by renderer input. The sidecar is a spawn-_ee_, never a spawn-_er_.
5. **Credential / secret / token access** (read keychain, read env secrets, echo
   `PAPIA_SIDECAR_TOKEN`, return BYOK keys) — _lives instead in:_ nowhere reachable by the
   renderer; BYOK keys live in the web app's own storage + the Next.js `api/translate` /
   `api/proofread` routes. The sidecar must never echo its own token or any secret.
6. **Network egress to a caller-supplied host** (URL param, webhook, fetch-on-behalf) — _lives
   instead in:_ nowhere for arbitrary hosts. Curated outbound (e.g. model-weight download) uses
   a **hardcoded source allowlist orchestrated by Electron main**, never an arbitrary URL param
   on a sidecar endpoint. _(SSRF / DNS-rebinding-adjacent guard; cf. CVE-2024-28224.)_
7. **Anything interpreted from input** (eval, dynamic import, format-string into a shell,
   pickle-load of uploaded bytes, free-string model id) — _lives instead in:_ nowhere. Model
   selection is a **closed enum**, not a free string.

**Invariant (positive form):**

> The sidecar's request surface accepts **ONLY** opaque media bytes plus closed-enum
> parameters, and returns **ONLY** transcription text and non-sensitive runtime status — it
> never accepts a host path, command, URL, or secret, and never performs filesystem, process,
> or arbitrary-network operations. Any feature needing those capabilities lives in the Electron
> main process behind `contextBridge` (with its own user-gesture / allowlist checks) or in the
> browser's own sandboxed storage APIs.

**Reviewer's one-question test:**

> _Does this endpoint take input that names a host resource (path / URL / command), OR return
> something the renderer couldn't already supply itself (host data / a secret)?_
> If **yes** → it does not belong in the sidecar.

Applying this makes "could renderer XSS turn this into RCE or file theft?" answerable as a
hard **NO by construction**.

---

## 3. Auth rule: token + Origin + Host (Phase 2 server-side)

The sidecar validates three things, **in this order**, on every authed endpoint. Order matters:
cheap header checks (Origin, Host) reject DNS-rebinding before the constant-time token compare.

### 3.1 Origin check (DNS-rebinding defense, D3)

- **Both required:** a request must carry a valid `Origin` **AND** a valid token. Never
  Origin-only (Origin is spoofable from non-browser clients and absent on raw sockets) and, in
  Phase 2, never token-only (token alone does not stop rebinding — §0).
- **Missing or `null` Origin → 403 DENY** (closed). This explicitly inverts the
  `!origin → allow` fail-open footgun that was the literal root cause of MCP Inspector PR#1161
  and the AgentSeal `figma-console-mcp` exploit. The only legitimate caller is the renderer,
  which **always** sends an Origin — so deny-on-missing costs nothing legitimate.
- **Allowlist = exact-match** against the same 5 origins already in CORS
  (`https://papia.studio` + the 4 dev origins). `Origin: null` (sandboxed iframe) is **not** on
  the allowlist → denied.
- **Status 403, not 401**, on Origin/Host failure — deny without revealing that auth is
  required (per the research's recommended posture).

### 3.2 Host-header check (D4 — new, do not skip)

- Validate `Host` **independently** of Origin, **exact-match** against
  `{"127.0.0.1:8000", "localhost:8000"}`.
- **Never suffix-match.** `HasSuffix(host, ".localhost")` is exactly CVE-2024-28224 (Ollama,
  CVSS 8.8) — `evil.localhost` passes it. `.local` / `.internal` are likewise
  attacker-controllable DNS.

### 3.3 Token check (D5)

- Parse `Authorization: Bearer <tok>`; reject malformed / missing scheme **before** comparison.
- Compare `<tok>` against env-injected `PAPIA_SIDECAR_TOKEN` with **`hmac.compare_digest`**
  (constant-time). The token is 256-bit per-launch, so this is belt-and-suspenders against a
  loopback timing oracle — but it is one function call and free.
- **Fail closed at boot:** if `PAPIA_SIDECAR_TOKEN` is unset, refuse to serve authed endpoints
  rather than run open. _(Phase 1 sends-not-validates; Phase 2 flips this on.)_

### 3.4 Failure semantics

- **Origin/Host failure → 403**, minimal generic body, no distinction between "missing" and
  "wrong".
- **Token failure → 401**, minimal generic JSON (`{"error":"unauthorized"}`), **no** distinction
  between "bad token" and "no token". Chosen over a silent socket drop for renderer-fetch
  ergonomics (a dropped socket surfaces as opaque `TypeError: Failed to fetch`, indistinguishable
  from "sidecar down"); CORS + the secret token already defeat the blind prober, so the marginal
  leak of a 401 is acceptable.

### 3.5 Per-endpoint auth matrix

| Endpoint                                             | Origin+Host  | Token            | Notes                                                                                                                           |
| ---------------------------------------------------- | ------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health` (liveness)                         | not required | **not required** | Contentless `200 {"status":"ok"}`. Lets the Phase-2 supervisor `/health`-poll without threading the token through the watchdog. |
| `GET /api/health?detail=1` (or `/api/health/ready`)  | required     | required         | Returns `{model,device,version}` only when authed.                                                                              |
| `POST /api/transcribe`, `/api/models*`, `/api/jobs*` | required     | required         | Full stack.                                                                                                                     |

> **CORS note (carries over from Phase 1):** the CORS middleware whitelists the 5 origins (not
> `*`), `allow_credentials=True`, `allow_headers=["Authorization","Content-Type"]`. CORS and the
> §3.1 Origin check are **complementary, not redundant**: CORS governs what the _browser_ will
> expose to JS; the server-side Origin/Host check governs what the _server_ will act on
> (DNS-rebinding requests still reach the server even when CORS would hide the response).

---

## 4. `/api/transcribe` hardening list (ranked)

### P0 — ship with Phase 2 (the real blast-radius reducers)

1. **Single-flight concurrency cap (D2).** `threading.Semaphore(1)` (the Whisper call runs in a
   worker thread via `anyio.to_thread.run_sync`, so `threading`, not `asyncio`). If the slot is
   held → **return HTTP 429 immediately, never block** (a large adversarial upload holding the
   slot while requests pile up is itself the DoS). Highest-impact single item: resource
   exhaustion is the _only_ real blast radius of transcribe (§1).
2. **Dual upload-size cap.** Reject early on declared `Content-Length` > limit (~25 MB
   placeholder), **and** bound bytes during a streaming read (chunked, abort at cap) so a
   lying/absent `Content-Length` can't bypass it. `await audio.read()` is unbounded today → OOM.
   `Content-Length` is attacker-controlled (Starlette maintainer, issue #2155: "a safeguard …
   should never depend on a client-specified header … the only reliable way is to count received
   bytes"; cf. CVE-2024-47874).
3. **Stop leaking `str(e)` in the 500 body** ([`http_server.py:146`](../../packages/inference/src/http_server.py)).
   Return a generic `transcription_failed`; log the real exception server-side. `str(e)` can leak
   host paths, lib versions, input fragments — info-disclosure that breaks the narrow-surface
   posture. Trivial, high value.

### P1 — robustness

4. **Decoded-duration bomb guard (CWE-409).** A small compressed file (FLAC/Opus/OGG) can decode
   to hours of audio, and Whisper runtime is ~linear in duration — byte caps don't catch this.
   Read container metadata duration **before** decode (`soundfile.info().duration` / `ffprobe`)
   and reject > N minutes; cap decoded samples (`sf.read(..., stop=MAX_SAMPLES)`). Note metadata
   can itself be spoofed (CVE-2025-14369, dr_flac declaring `UINT64_MAX` frames) — so the
   duration cap pairs with, and does not replace, the byte cap + the bounded read.
5. **Real content gating, not `content_type.startswith("audio/")`.** The multipart content-type
   ([`http_server.py:106-107`](../../packages/inference/src/http_server.py)) is attacker-controlled
   and meaningless as a security boundary (OWASP File Upload Cheat Sheet: content-type "cannot be
   relied upon for security"; ASVS §5.2.2 wants magic bytes). Gate on **magic bytes**
   (`RIFF`/`fLaC`/`OggS`/`ID3`/`\xff\xfb`…) + a bounded decode that must succeed; the content-type
   string is at most a cheap pre-filter.

### P2 — polish

6. **Per-request wall-clock timeout / cancellation** so a pathological decode can't hold the
   single-flight slot forever (tie to the duration bound).
7. **Disable `uvicorn reload=True`** ([`http_server.py:160`](../../packages/inference/src/http_server.py))
   in the supervised Phase-2 launch — dev-only convenience; reload watchers are needless footgun
   surface under the managed shell.
8. **Per-connection cooldown** as a backstop against rapid 429-retry storms (optional; the
   concurrency cap already bounds the main risk).

---

## 5. What this resolves, and what's still open for Phase 2

**Resolved here (lift into the Phase-2 spec verbatim):** §1 inventory, §2 invariant + reviewer
test, §3 auth rule (token + Origin + Host, missing-Origin=deny, exact Host match, 401/403
semantics), §4 hardening list. This closes ADR-0027 **Open Question 4** (origin hardening: yes,
strict, plus Host) and the **threat-model half of Open Question 5**.

**Still open — for the Phase-2 spec / implementation, not this doc:**

- **Token scope & lifetime (OQ5, the scheduling half).** This doc assumes one token for the
  shell-process lifetime. Rotation on idle / sleep / sidecar-restart is **unmodelled** and is a
  separate design decision (the next artifact in the Phase-2 groundwork).
- **Sidecar distribution split (OQ2).** Bundled `python-build-standalone` runtime vs
  weights-download-on-first-use — orthogonal to this security surface; its own artifact.
- **Lifecycle engineering (design-settled, implement in spec, do not re-litigate):** spawn /
  supervise, port-collision + adopt-if-healthy, SIGTERM→3s→SIGKILL shutdown, `/health`
  supervision loop, Windows Job Objects (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`). The §3.5 matrix
  deliberately keeps liveness `/health` unauthenticated so the supervisor loop stays simple.
- **Numeric thresholds are placeholders.** The ~25 MB size cap and the duration bound must be
  calibrated against real Kriolu narration clip lengths — the MFA-spike corpus
  (`packages/asr-data-pipeline`) is the obvious source. Structure is settled; exact numbers are not.

---

## References

- [ADR-0027](../adr/0027-desktop-shell-managed-localhost-agent.md) — Desktop Shell with Managed Localhost Agent (§3 auth, Author's Notes "narrow API surface" shortcut, Open Questions 2/4/5)
- [Securing a Managed Localhost Sidecar — research (sourced)](electron-localhost-sidecar-hardening.md) — MCP spec Origin MUST; CVE-2024-28224 / CVE-2025-66414 / 66416 / 47874 / 14369; Starlette #2155; OWASP File Upload; Whisper single-flight precedents
- [Electron Remote-Origin Renderer + Managed Localhost Sidecar — Phase 1 research](electron-remote-origin-renderer-managed-localhost-sidecar.md)
- Code under design: [`packages/inference/src/http_server.py`](../../packages/inference/src/http_server.py)
