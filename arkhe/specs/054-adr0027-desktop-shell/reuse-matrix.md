# Reuse Matrix — ADR-0027 Desktop Shell

**Spec:** 054-adr0027-desktop-shell
**Created:** 2026-06-11
**Source analysis:** Phase 0 code-explorer

---

## Classifications

| Area                       | File(s)                                                                   | Decision                              | Justification                                                                                                                                                                                                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Electron scaffold          | `packages/desktop/`                                                       | **CREATE** (`packages/desktop-shell`) | Old scaffold carries ZeroMQ-era DNA: `zeromq` dep, `PYTHON_PORT=5555`, spawns dead `src.server`, bespoke renderer tree (dead in Phase 1 — shell `loadURL()`s the hosted app). Open Question 1 lean confirmed. Port the `fix-path` pattern, lifecycle hooks, `contextBridge` shape, and `extraResources` config — don't inherit the package.  |
| FastAPI sidecar            | `packages/inference/src/http_server.py`                                   | **ENHANCE**                           | Binds `0.0.0.0:8000` today → **must** become `127.0.0.1` (ADR §3, security-blocking). CORS allowlist (`localhost:3001/3000`) needs `https://papia.studio` added. `GET /api/health` exists (unauthenticated — correct for pre-auth supervision poll). No token auth today → Phase 2 adds `PAPIA_SIDECAR_TOKEN` env + `Depends(verify_token)`. |
| Browser→sidecar calls      | `packages/skrebe-web/src/lib/asr/config.ts`, `src/hooks/useTranscribe.ts` | **ENHANCE**                           | `BACKEND_URLS.local = "http://localhost:8000"` is the single URL source. `useTranscribe.ts:72` is the only `fetch` to sidecar — inject `Authorization: Bearer` here when shell present. Cleanly isolated to `lib/asr/`.                                                                                                                      |
| CSP / headers              | `packages/skrebe-web/next.config.ts` (`connect-src`, L12)                 | **ENHANCE**                           | Prod `connect-src` lacks `http://127.0.0.1:*`. Must add `http://127.0.0.1:8000` (note: `localhost` ≠ `127.0.0.1` as CSP origins). Baked into Next build, not Vercel config. No `middleware.ts` / `vercel.json` header override exists.                                                                                                       |
| Shell feature-detect       | (none — `skrebe-web/src`)                                                 | **CREATE**                            | Zero existing `electronAPI`/`isElectron` logic. Contract `window.electronAPI?.getLoopbackToken?.()` is net-new.                                                                                                                                                                                                                              |
| Platform-adapter precedent | `src/lib/storage/{adapter,feature-detect}.ts`                             | **REUSE** (as pattern)                | `feature-detect.ts` `"showDirectoryPicker" in window` gate is the exact model for shell detection. `useStorageAdapter()` hook pattern → analogous `getLoopbackHeaders()` / config branch.                                                                                                                                                    |
| `PAPIA_LOCAL_MODE`         | `src/lib/local-mode.ts`                                                   | **DO NOT TOUCH**                      | Server-side Clerk/rate-limit bypass for Next API routes only. Hard prod deny-list (`VERCEL=1`). Orthogonal to sidecar token. ADR §3 explicitly says it is NOT the desktop mechanism.                                                                                                                                                         |

## Key files to read before designing

- `packages/skrebe-web/next.config.ts` — exact CSP string to edit
- `packages/skrebe-web/src/lib/asr/config.ts` — sidecar URL + header injection point
- `packages/skrebe-web/src/hooks/useTranscribe.ts` — only sidecar `fetch` call site
- `packages/skrebe-web/src/lib/storage/feature-detect.ts` — feature-detect model
- `packages/inference/src/http_server.py` — bind addr, CORS, health, token target
- `packages/desktop/src/{main,preload}/index.ts` — spawn/lifecycle/contextBridge to port
- `docs/30-research/electron-remote-origin-renderer-managed-localhost-sidecar.md` — backing research
