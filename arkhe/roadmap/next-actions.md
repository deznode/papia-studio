---
generated: 2026-05-06
commit: 16e3162
source: /roadmap next
---

## Recommended Next Actions

1. **Harden production health endpoint + rate limiter** — _(carried from 2026-04-27)_ Two Medium-severity risks open in production: (a) `/api/health` is a static no-op returning `{status:"ok"}` with no Clerk/Gemini/DB checks — Fly.io health checks always pass even when downstreams are broken; (b) rate limiter is module-scoped `Map` in `rate-limit.ts`, wiped on every Fly.io cold start (min 0 machines), so the 50 req/day demo limit is not enforced across restarts. Decision needed: migrate rate limiter to Upstash Redis + add real downstream pings to `/api/health`, OR explicitly document the scaling boundary and accept the risk. With `PAPIA_LOCAL_MODE=1` bypassing rate-limit on dev (commit `1b31c16`) and `!FLY_APP_NAME && !VERCEL` defense-in-depth (commit `6368f95`), production rate-limit behavior is more isolated and the migration is safer to schedule.

### Candidates (not in priority order; surfaced 2026-05-05 during /core:discuss)

- **Theme 6: ASR-Skrebe handoff — "Open in Editor" button on `TranscriptPanel`.** Adds a button to `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx` action row that calls a new `transcriptToBundle(text)` helper, creates a target-only `.papia.json` v0.3 bundle (already supported post-P0.5), and navigates to `/editor/[id]`. Audio blob discarded by default in v1 (existing "Download Audio" button still works). Effort: ~3–5h coding + tests + browser smoke. **Strategic value:** medium — closes the long-standing "ASR is a disconnected tool" feel and realizes the original "separate products, shared platform" vision from `merger-v0.md`. Does NOT improve transcription quality (same `pt`-token Whisper baseline). Source: [Papia ASR backlog Theme 6](../../docs/papia-asr/10-product/backlog.md#theme-6-asr-skrebe-handoff).

- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator.** ~12–20h combined; biggest unknown is auth strategy (public + IP rate-limit at Modal vs proxy through skrebe-web vs JWT). Doesn't improve quality, only enables demo URLs without local Python install. Sized in conversation 2026-05-05.

### Parked

- **Publish `@papia/text-cli` v0.1.0 to npm — Parked 2026-05-06.** Implementation shipped 2026-05-05 in PR #70 (spec 034); package is `"private": true` and consumed via `pnpm exec papia` from the workspace. Solo user / local-only at the moment — `pnpm exec` already covers the workflow, so the npm publish ceremony (flip `private`, scope on npm, 2FA, README polish, sideload-vs-npm decision) is deferred until there is a non-workspace consumer (e.g. external contributor, vscode-papia sideload model, or CI consuming the published artifact). Un-park trigger: a second user needs the CLI, OR vscode-papia decides to depend on the published binary instead of vendoring.

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu — Parked 2026-05-05.** Effort estimate: ~120–195h coding + 6–10 weeks elapsed + ~$130–350 GPU rental + native-speaker eval coordination + community license framework + Theme 4 audio data pipeline as a hard prerequisite (also 0% built). The "no Kriolu-specific model" risk stays Open at High impact; this is honest acknowledgement, not new debt. Trigger conditions for un-parking and full effort breakdown: [`docs/papia-asr/roadmap.md#parked-themes`](../../docs/papia-asr/roadmap.md#parked-themes).

### User-Added

- **Classifier follow-up: apostrophe-elision rule missing (2026-05-02).** Validation sample row 40 in `arkhe/audit/variant-validation-sample.csv` (`rubera/r'bera`, "Canyon") was misclassified as `noise @ 0.20` but the verdict notes confirm it's a real `dialect_variant` — *"apostrophe-elision rule should catch this but classifier kept it as noise"*. The current rule set in `scripts/audit/classify-variants.mjs` lacks an apostrophe-elision phonological rule, causing real Sotavento-style elision pairs (parent → `r'bera`-shape variant) to fall into the noise bucket and be excluded from `dialect_variants.sanpajudu` at wordlist regen. **Impact**: silent false-negatives in the noise bucket (1/11 in the validation sample = ~9%, but the validation sample is small; true rate unknown). Not a PR1/PR2 blocker — current wordlist still passes the precision AC for kept entries; this is about *recall*, not *precision*. **Next classifier iteration**: add an apostrophe-elision rule (parent V1CV2 → V1'CV2 with C ∈ {b,d,g,k,r,t} or similar) alongside the existing `final:drop-i`/`final:drop-u`/`final:i<->e` rules, regenerate `variant-classification.csv`, re-run a fresh validation sample focused on noise-bucket re-classification, and propagate kept entries into `dialect-residual-curated.csv`.
