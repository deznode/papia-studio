# API Contract — Managed Sidecar (spec 055)

Sidecar base URL: `http://127.0.0.1:8000` (loopback only). Contract delta vs Phase 1
(accept-all) → Phase 2 (validate). Source: design doc §3.5 + §4.

## Auth model (every authed endpoint, ordered cheap→expensive)

1. **Origin** ∈ exact-match allowlist `{https://papia.studio, http://localhost:3001, http://localhost:3000, http://127.0.0.1:3001, http://127.0.0.1:3000}`. Missing/`null` → **403**.
2. **Host** ∈ exact-match `{127.0.0.1:8000, localhost:8000}` (never suffix-match). Fail → **403**.
3. **Authorization: Bearer `<tok>`** — `hmac.compare_digest` vs `PAPIA_SIDECAR_TOKEN`. Malformed/missing/wrong → **401**.

Boot: `PAPIA_SIDECAR_TOKEN` unset → authed endpoints fail closed.
Failure bodies: generic, no missing-vs-wrong distinction (403 `{}`-ish; 401 `{"error":"unauthorized"}`).

## Endpoints

| Method | Path                     | Origin+Host | Token    | Success                             | New failure codes                                                                                                     |
| ------ | ------------------------ | ----------- | -------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/health` (liveness) | —           | —        | `200 {"status":"ok"}` (contentless) | —                                                                                                                     |
| GET    | `/api/health?detail=1`   | required    | required | `200 {status,model,device,version}` | 403, 401                                                                                                              |
| POST   | `/api/transcribe`        | required    | required | `200 {text,language,duration?}`     | 403, 401, **429** (single-flight held), **413** (size cap), 400 (empty/invalid), 500 (generic `transcription_failed`) |

### `POST /api/transcribe` hardening (§4 P0)

- **Single-flight:** `Semaphore(1)`, non-blocking acquire; held → `429` immediately.
- **Dual size cap:** `Content-Length` > `MAX_UPLOAD_BYTES` (~25 MB placeholder) → `413`; **and** bounded streaming read aborts at the cap → `413` (don't trust the header).
- **500 body:** generic `{"error":"transcription_failed"}` — no `str(e)`, no paths/lib versions. Real exception logged server-side.

### Breaking-change notes

- `GET /api/health` body **shrinks** to `{"status":"ok"}`; consumers needing model/device/version must move to `?detail=1` (authed). Phase-1 supervisor only needs liveness → unaffected.
- Unauthenticated callers that worked in Phase 1 (sent-not-validated) now get `401`/`403`. The renderer already sends the Bearer token (Phase-1 contract); a plain browser tab is intentionally rejected.

## Renderer ↔ shell IPC (new)

| Channel                      | Direction              | Payload                  | Notes                                     |
| ---------------------------- | ---------------------- | ------------------------ | ----------------------------------------- |
| `papia:getSidecarStatus`     | renderer→main (invoke) | → `SidecarStatus` string | pull current state                        |
| `papia:sidecarStatusChanged` | main→renderer (send)   | `SidecarStatus` string   | push on transition; **no token/PID/path** |

`SidecarStatus = "starting" | "healthy" | "unmanaged" | "unhealthy" | "restarting" | "unavailable" | "stopped"`

Preload surface additions (contextBridge): `getSidecarStatus()`, `onSidecarStatus(cb) => unsubscribe`. Existing `getLoopbackToken()` unchanged.
