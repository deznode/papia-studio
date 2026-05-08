---
generated: 2026-05-07
commit: 4692a97
source: /roadmap next
---

## Recommended Next Actions

1. **Harden production health endpoint + rate limiter** — _(carried from 2026-04-27, ⚠️ 10 days old — still relevant?)_ Two Medium-severity risks open in production: (a) `/api/health` is a static no-op returning `{status:"ok"}` with no Clerk/Gemini/DB checks — Fly.io health checks always pass even when downstreams are broken; (b) rate limiter is module-scoped `Map` in `rate-limit.ts`, wiped on every Fly.io cold start (min 0 machines), so the 50 req/day demo limit is not enforced across restarts. Decision needed: migrate rate limiter to Upstash Redis + add real downstream pings to `/api/health`, OR explicitly document the scaling boundary and accept the risk. With `PAPIA_LOCAL_MODE=1` bypassing rate-limit on dev (commit `1b31c16`) and `!FLY_APP_NAME && !VERCEL` defense-in-depth (commit `6368f95`), production rate-limit behavior is more isolated and the migration is safer to schedule.

2. **Publish `@papia/text-cli` v0.1.0 to npm** — Medium. Implementation shipped 2026-05-05 in PR #70 (spec 034); spec 036 W5 added project-glossary plumbing. Package is currently `"private": true` and consumed via `pnpm exec papia` from the workspace. Promoted from Parked now that ADR-0012 P1 + P5 have shipped and the IDE-first surface is "feature-complete" sans the npm-distributable CLI. Publish ceremony: flip `private` to public, register scoped `@papia` org on npm + 2FA, README polish, decide sideload-vs-npm-only model for vscode-papia. Un-park trigger met: spec 036 closed, no remaining workspace-internal blockers.

3. **Backfill CHANGELOG `[Unreleased]` with spec 037 entry + cut next umbrella release (`v0.11.0`)** — Low-Medium. Verified: `[Unreleased]` currently captures only the Theme 6 ASR handoff (PR #76) and the phantom FS-mode reload fix (`d48fd0b`). Spec 037 (PR #77) added user-facing marketing landing + route restructure (Skrebe moved to `/skrebe` under new `(app)` route group) — must be in CHANGELOG before triggering `release.yml`. Once filled, post-v0.10.0 work (spec 037 + Theme 6 + phantom-FS fix + `4857ee3` test simplification) is ready to bundle into v0.11.0. Same release ceremony pattern as v0.8.0 / v0.9.0 / v0.10.0.

4. **Documentation debt sweep — flip 10 stale spec `Status:` headers to Complete** — Low. PROJECT-STATUS.md flags 10 specs whose `Status:` headers don't reflect actual delivery: 000-trust-guards, 04-mvp-enhancement-sprint, 06-sidebar-collapse, 011-review-log-approvals, 019-p2-test-coverage, 024-glossary-gap-detection (all "Complete" but header says otherwise), 027-docling-table-structure (Draft → Reverted), 029-adr0012-target-optional (In Progress → Complete), 035-adr0012-filesystem-mode (Draft → Complete), 037-papia-studio-landing (In Progress → Complete). PROJECT-STATUS.md remains the source of truth, so this is hygiene, not a blocker. Single-pass sweep: 5–10 minutes.

### Candidates (not in priority order; surfaced 2026-05-05 during /core:discuss)

- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator.** ~12–20h combined; biggest unknown is auth strategy (public + IP rate-limit at Modal vs proxy through skrebe-web vs JWT). Doesn't improve quality, only enables demo URLs without local Python install. Status doc lists this as P3 Deferred ("Cloud ASR deprioritized; local FastAPI sufficient for now"). Sized in conversation 2026-05-05.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu — Parked 2026-05-05.** Effort estimate: ~120–195h coding + 6–10 weeks elapsed + ~$130–350 GPU rental + native-speaker eval coordination + community license framework + Theme 4 audio data pipeline as a hard prerequisite (also 0% built). The "no Kriolu-specific model" risk stays Open at Medium impact; this is honest acknowledgement, not new debt. Trigger conditions for un-parking and full effort breakdown: [`docs/papia-asr/roadmap.md#parked-themes`](../../docs/papia-asr/roadmap.md#parked-themes).

### User-Added

- **Classifier follow-up: apostrophe-elision rule missing (2026-05-02).** Validation sample row 40 in `arkhe/audit/variant-validation-sample.csv` (`rubera/r'bera`, "Canyon") was misclassified as `noise @ 0.20` but the verdict notes confirm it's a real `dialect_variant` — *"apostrophe-elision rule should catch this but classifier kept it as noise"*. The current rule set in `scripts/audit/classify-variants.mjs` lacks an apostrophe-elision phonological rule, causing real Sotavento-style elision pairs (parent → `r'bera`-shape variant) to fall into the noise bucket and be excluded from `dialect_variants.sanpajudu` at wordlist regen. **Impact**: silent false-negatives in the noise bucket (1/11 in the validation sample = ~9%, but the validation sample is small; true rate unknown). Not a PR1/PR2 blocker — current wordlist still passes the precision AC for kept entries; this is about *recall*, not *precision*. **Next classifier iteration**: add an apostrophe-elision rule (parent V1CV2 → V1'CV2 with C ∈ {b,d,g,k,r,t} or similar) alongside the existing `final:drop-i`/`final:drop-u`/`final:i<->e` rules, regenerate `variant-classification.csv`, re-run a fresh validation sample focused on noise-bucket re-classification, and propagate kept entries into `dialect-residual-curated.csv`.
