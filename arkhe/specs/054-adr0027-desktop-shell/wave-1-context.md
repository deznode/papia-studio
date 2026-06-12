# Wave 1 Context — ADR-0027 Desktop Shell (Phase 1)

**Spec:** 054-adr0027-desktop-shell
**Wave:** 1 of 4 — Web + sidecar coordination (no Electron)
**Branch:** `feat/adr0027-desktop-shell` (worktree)
**Date:** 2026-06-11

---

## Feature summary

Phase 1 of ADR-0027: a thin Electron shell over the hosted Skrebe/Papia web app + the coordinated
`skrebe-web`/`inference` changes that make a managed localhost sidecar viable. Wave 1 lands the
"coordinated change" half — independently shippable, no Electron code yet.

## Architecture (this wave)

- **Renderer feature-detect** (`lib/desktop/shell.ts`) mirrors `lib/storage/feature-detect.ts`: shell present ⟺ `window.electronAPI.getLoopbackToken` is a function. Token is memoized (single IPC invoke), with failure-reset so a failed invoke doesn't wedge the cache.
- **`getLoopbackHeaders()`** (`lib/asr/config.ts`) → `{ Authorization: Bearer <token> }` in-shell, `{}` in a browser tab (invariance).
- **`useTranscribe`** spreads those headers into the transcribe POST only; the health GET stays unauthenticated.
- **CSP** (`next.config.ts`) gains exactly one `connect-src` source: `http://127.0.0.1:8000`.
- **Sidecar** (`http_server.py`) binds `127.0.0.1` (was `0.0.0.0`), CORS adds `https://papia.studio`, `allow_headers` narrowed to `[Authorization, Content-Type]`.

## Completed tasks

| Task | Title                                   | Status    |
| ---- | --------------------------------------- | --------- |
| T-01 | Sidecar loopback bind + CORS allowlist  | COMPLETED |
| T-02 | Desktop shell-detect + token accessor   | COMPLETED |
| T-03 | `getLoopbackHeaders` in asr/config      | COMPLETED |
| T-04 | Authorization header on transcribe POST | COMPLETED |
| T-05 | CSP `connect-src` loopback              | COMPLETED |
| T-06 | Wave 1 unit tests                       | COMPLETED |

## Files changed

```
M packages/inference/src/http_server.py        (bind, CORS, allow_headers)
M packages/skrebe-web/next.config.ts           (CSP connect-src)
M packages/skrebe-web/src/hooks/useTranscribe.ts (auth header on POST)
M packages/skrebe-web/src/lib/asr/config.ts     (getLoopbackHeaders + 127.0.0.1 local URL)
A packages/skrebe-web/src/lib/desktop/shell.ts      (NEW)
A packages/skrebe-web/src/lib/desktop/shell.test.ts (NEW)
A packages/skrebe-web/src/lib/asr/config.test.ts    (NEW)
```

## Quality gates (fresh evidence)

- **Tests:** `vitest run shell.test.ts config.test.ts` → **9 passed / 9** (2 files).
- **Typecheck:** `tsc --noEmit` → clean (excluding pre-existing `@papia/skrebe-editor` resolution noise, resolved after `build:core` + skrebe-editor build).
- **Lint:** `eslint` on all changed TS → 0 problems.
- **Ruff:** `ruff check http_server.py` → All checks passed.
- **Placeholders:** `grep TODO|FIXME|NotImplementedError` on changed files → 0.

## Confessions — Wave 1

### T-01: Sidecar bind + CORS

- **Shortcuts**: None.
- **Assumptions**: The hosted origin is `https://papia.studio`. **Unverified** — CSP references `clerk.papia.studio` but the deploy may be Fly.io. Flagged in plan.md Risks; must confirm before the shell loads a real prod URL (Wave 2/4).
- **Uncertainties**: No pytest exists for `http_server` bind/CORS; verified by grep + ruff only. A server-level CORS test is a reasonable Phase-2 add.
- **Deviations**: Narrowed `allow_headers` from `["*"]` to `["Authorization","Content-Type"]` (review Improvement) — tighter than the original task AC, which has been updated to match.

### T-02: shell.ts

- **Shortcuts**: None.
- **Assumptions**: The shell exposes exactly `window.electronAPI.getLoopbackToken` (the Wave 2 preload must match this contract — channel `papia:getLoopbackToken`).
- **Uncertainties**: None.
- **Deviations**: Added `__resetLoopbackTokenCache()` test-only export to make memoization testable.

### T-03: getLoopbackHeaders

- **Shortcuts**: None. **Assumptions**: None. **Uncertainties**: None. **Deviations**: None.

### T-04: useTranscribe header

- **Shortcuts**: None.
- **Assumptions**: Spreading `{}` into `fetch` headers is a no-op (true). FormData multipart boundary preserved by not setting Content-Type manually.
- **Deviations**: None.

### T-05: CSP

- **Shortcuts**: Did not add an automated test that imports `next.config.ts` and asserts the directive (risk: `__dirname`/ESM import side-effects). Covered by the T-05 grep verification instead. **Deviations**: None.

### T-06: tests

- **Shortcuts**: CSP-string assertion (optional AC) deferred per above. **Deviations**: None.

## Wave Review Result

Single focused review (security-sensitive wave). Verdict: **1 Blocker + 1 Improvement, both fixed**, rest clean.

- **Blocker (fixed):** `BACKEND_URLS.local` was `http://localhost:8000` while the prod CSP only allows `http://127.0.0.1:8000` → transcribe fetch would be CSP-blocked in the shell (production build). Fixed by aligning the client URL to the `127.0.0.1` loopback literal (consistent with the sidecar bind + CORS).
- **Improvement (fixed):** `allow_headers=["*"]` → `["Authorization","Content-Type"]` (least-privilege before Phase-2 token validation).
- **Praise:** token memoization + failure-reset design and SSR guards confirmed correct; invariance (no header off-shell) verified by test.

## Next wave (Wave 2 — Electron shell skeleton)

SELECTED: T-07 (scaffold `packages/desktop-shell`, workspace-excluded), T-08 (main: token+config+window),
T-09 (preload `getLoopbackToken` bridge), T-10 (launch + token e2e smoke). Wave 2 must honor the
`papia:getLoopbackToken` channel + `window.electronAPI.getLoopbackToken` contract this wave assumes.

## Resume

```
/core:develop @arkhe/specs/054-adr0027-desktop-shell/
```

Worktree: `.claude/worktrees/adr0027-desktop-shell` (branch `feat/adr0027-desktop-shell`).
Note: Wave 1 changes are not yet committed.
