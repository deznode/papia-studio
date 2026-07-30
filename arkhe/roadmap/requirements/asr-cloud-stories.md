# User Stories: Priority 3 — Ship ASR Cloud Path

_Author: product-manager agent | Date: 2026-02-22_

## Overview

These stories close the gap between the existing local ASR infrastructure and a fully working cloud-backed speech recognition path. Phase 1 (local FastAPI + `/papia` UI) is complete. Phase 2 requires three specific deliverables:

1. A live Modal serverless endpoint (`modal_app.py`)
2. A real Modal URL wired into the `BackendToggle`
3. A visible, polling connection status indicator in the UI

The persona for all stories is the **Kriolu linguist** — a researcher, translator, or community contributor working with Cape Verdean Kriolu speech material who may not have a local Python environment available.

---

## Stories

---

### P3-001: Deploy Modal Serverless ASR Endpoint

**Priority within group:** 1 (blocks P3-002 and P3-003)
**Complexity:** L

**As a** Kriolu linguist
**I want to** transcribe speech directly from the browser without installing or running any software locally
**So that** I can use Papia ASR on any machine, including ones where I have no developer tooling

### Acceptance Criteria

- [ ] `packages/inference/modal_app.py` exists and defines a Modal `App` with a web endpoint
- [ ] The endpoint accepts `POST /api/transcribe` with `multipart/form-data` containing an `audio` field (WebM, WAV, MP3, OGG, FLAC, or M4A)
- [ ] The endpoint returns `{"text": "...", "language": "pt", "duration": ...}` — matching the schema of the local FastAPI server (`TranscribeResponse` in `http_server.py`)
- [ ] The endpoint accepts `GET /api/health` and returns `{"status": "ok", "model": "...", "device": "...", "version": "..."}`
- [ ] The Modal app uses `faster-whisper` with `large-v3` model on a T4 or A10G GPU
- [ ] The language token is set to `pt` (Portuguese, the closest token to Kriolu), consistent with `transcriber.py`
- [ ] The model is loaded at container startup (not per-request) to minimize per-request overhead
- [ ] Cold start time is documented in a code comment (expected: 10-15s)
- [ ] CORS allows requests from the Fly.io production origin (`https://skrebe.fly.dev`) and `localhost:3001`
- [ ] `modal deploy packages/inference/modal_app.py` completes without error
- [ ] The deployed endpoint URL is a stable Modal web endpoint URL (not an ephemeral preview URL)
- [ ] A smoke test (e.g., `curl -X POST <endpoint>/api/transcribe -F "audio=@test.wav"`) returns a valid JSON transcript

### Constraints

- **Dependencies:** Modal account created and `modal token new` run; `modal` Python package added to `packages/inference` dependencies
- **Phase:** ADR-0007 Phase 2 (Cloud Inference + Backend Toggle)

### Notes

The response contract must be identical to the local FastAPI server so `useTranscribe.ts` needs no changes. The `modal_app.py` should reuse `transcriber.py`'s `transcribe_bytes` function if possible, or inline equivalent logic if Modal's container environment makes imports awkward.

Authentication strategy [NEEDS VALIDATION]: the plan notes "Modal token or API key header." Decide before P3-002 whether the endpoint is public (no auth) or requires a header token, as this affects the `useTranscribe` hook.

---

### P3-002: Wire BackendToggle to Real Modal Endpoint URL

**Priority within group:** 2 (depends on P3-001)
**Complexity:** S

**As a** Kriolu linguist
**I want to** switch to cloud transcription with a single click in the browser
**So that** I can use Papia ASR immediately without running a local server

### Acceptance Criteria

- [ ] `packages/skrebe-web/src/lib/asr/config.ts` has the `cloud` URL in `BACKEND_URLS` updated from the placeholder (`https://papia-asr.modal.run`) to the real deployed Modal endpoint URL
- [ ] Selecting "Cloud" in `BackendToggle` and submitting audio results in a successful transcription via the Modal endpoint
- [ ] Selecting "Local" in `BackendToggle` continues to route requests to `http://localhost:8000` — no regression
- [ ] The cloud URL is driven by an environment variable (`NEXT_PUBLIC_MODAL_ASR_URL`) so it can be updated without a code change, with the hardcoded URL as a fallback
- [ ] If Modal requires an API key header, `useTranscribe.ts` or `config.ts` includes the key (sourced from `NEXT_PUBLIC_MODAL_ASR_KEY` or proxied via a Next.js API route to keep the key server-side)
- [ ] The `BackendToggle` default remains `local` for privacy-first behavior [NEEDS VALIDATION: confirm whether cloud should be default for the deployed Fly.io app]
- [ ] The toggle persists the user's choice in `localStorage` across page reloads (existing behavior preserved)
- [ ] A manual end-to-end test passes: open `https://skrebe.fly.dev/papia`, select Cloud, record audio, receive transcript

### Constraints

- **Dependencies:** P3-001 (Modal endpoint must be deployed and returning a stable URL)
- **Phase:** ADR-0007 Phase 2

### Notes

`config.ts` currently has `'https://papia-asr.modal.run'` as a comment-tagged placeholder. This story replaces that string with the real URL and introduces the env-var override pattern. If the endpoint is public, no auth changes to the hook are needed. If auth is required, the simplest approach is a Next.js API proxy route (`/api/asr-proxy`) that holds the secret server-side and forwards audio to Modal — this avoids exposing the key in client-side bundles.

---

### P3-003: Add Backend Connection Status Indicator

**Priority within group:** 3 (depends on P3-001 for cloud health check to be meaningful)
**Complexity:** M

**As a** Kriolu linguist
**I want to** see at a glance whether the selected backend is reachable before I record
**So that** I am not surprised by a failure mid-session after speaking

### Acceptance Criteria

- [ ] A status indicator is visible in the `/papia` page header, adjacent to or within the `BackendToggle` component
- [ ] The indicator shows three states:
  - Green dot + "Connected" (or "Ready") when the health check returns HTTP 200
  - Red dot + "Unavailable" when the health check fails or times out
  - Gray dot + "Checking..." during the initial health check or after switching backends
- [ ] The health check is triggered immediately on page load
- [ ] The health check is re-triggered when the user switches backends via `BackendToggle`
- [ ] The health check re-runs on a polling interval of 30 seconds while the page is in the foreground; polling pauses when the tab is backgrounded (use `document.visibilitychange`)
- [ ] The health check uses the existing `checkBackendHealth()` function in `config.ts` (no new network call pattern)
- [ ] The indicator is keyboard accessible: it has an `aria-label` that describes the current status (e.g., "Backend status: connected")
- [ ] The indicator is screen-reader friendly: status changes are announced via an `aria-live` region or by updating an existing one (the `RecordingInterface` already has a `role="status"` region that can be extended)
- [ ] In local mode, when the backend is unavailable the indicator does not duplicate the `ErrorState` panel — the indicator is a pre-flight signal, not an error replacement
- [ ] In cloud mode, a cold-start caveat is shown when the indicator transitions from "Unavailable" to "Checking..." after the user selects Cloud for the first time in a session (e.g., a tooltip: "Cloud backend may take 10-15 seconds to warm up")
- [ ] The indicator component follows the Skrebe design system: uses `--success`, `--destructive`, and `--foreground-muted` semantic tokens; no inline hex colors

### Constraints

- **Dependencies:** P3-001 (cloud health endpoint must exist); P3-002 (cloud URL must be real for cloud status to be meaningful)
- **Phase:** ADR-0007 Phase 2, with UX polish described in Phase 3 of `web-first-plan.md`

### Notes

The polling interval of 30 seconds is a starting point [NEEDS VALIDATION]. For local mode this is unambiguous. For cloud mode, the health check also warms the container, which has a useful side effect of reducing perceived cold-start latency when the user eventually records. However, this means the cloud endpoint will receive periodic health pings even from users who never record — consider whether this has cost implications on Modal's per-request billing model.

A new hook `useBackendStatus` (returning `{ status: 'connected' | 'unavailable' | 'checking', latencyMs?: number }`) is the recommended implementation pattern. It should live alongside the other ASR hooks in `packages/skrebe-web/src/hooks/`.

The visual indicator placement [NEEDS VALIDATION]: the design currently shows `BackendToggle` in the top-right header. Embedding the dot directly inside the toggle label (e.g., "Cloud" with a green dot) is compact and contextual. An alternative is a separate pill below the toggle. Confirm placement matches the Obsidian Light + Linear design philosophy — minimal chrome, no redundant chrome.

---

## Story Dependencies

```
P3-001: Deploy Modal endpoint
    |
    +---> P3-002: Wire real URL into BackendToggle
    |         (cloud transcription path becomes live)
    |
    +---> P3-003: Connection status indicator
              (cloud health check endpoint must exist)
              (also depends on P3-002 for the URL to be non-placeholder)
```

P3-001 is the critical path blocker. P3-002 and P3-003 can be developed in parallel once the Modal endpoint is deployed, but P3-003's cloud status indicator is only meaningful after P3-002 wires the real URL.

---

## Open Questions

| #   | Question                                                                                       | Owner       | Impact                                             |
| --- | ---------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------- |
| 1   | Is the Modal endpoint public (no auth) or does it require an API key?                          | Engineering | Affects P3-002 scope (proxy route vs. direct call) |
| 2   | Should cloud mode be the default on the Fly.io deployment?                                     | Product     | Affects P3-002 acceptance criteria                 |
| 3   | What is the per-request cost on Modal for a 30-second audio clip?                              | Engineering | Affects P3-003 health check polling strategy       |
| 4   | Where does the connection status indicator live visually — inside `BackendToggle` or separate? | Design      | Affects P3-003 implementation                      |
| 5   | Should the `/papia` page show a cold-start warning for cloud mode on first load?               | Product     | Affects P3-003 UX copy                             |
