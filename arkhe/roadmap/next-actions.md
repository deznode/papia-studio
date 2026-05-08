---
generated: 2026-05-08
commit: 45fc0ef
source: /roadmap next --force
---

## Recommended Next Actions

1. **Harden production health endpoint + rate limiter** — _(carried from 2026-04-27, ⚠️ 11 days old — still relevant?)_ Two Medium-severity risks open in production: (a) `/api/health` is a static no-op returning `{status:"ok"}` with no Clerk/Gemini/DB checks — Fly.io health checks always pass even when downstreams are broken; (b) rate limiter is module-scoped `Map` in `rate-limit.ts`, wiped on every Fly.io cold start (min 0 machines), so the 50 req/day demo limit is not enforced across restarts. Decision needed: migrate rate limiter to Upstash Redis + add real downstream pings to `/api/health`, OR explicitly document the scaling boundary and accept the risk. With `PAPIA_LOCAL_MODE=1` bypassing rate-limit on dev (commit `1b31c16`) and `!FLY_APP_NAME && !VERCEL` defense-in-depth (commit `6368f95`), production rate-limit behavior is more isolated and the migration is safer to schedule.

2. **Publish `@papia/text-cli` v0.1.0 to npm** — Medium. Implementation shipped 2026-05-05 in PR #70 (spec 034); spec 036 W5 added project-glossary plumbing. Package is currently `"private": true` and consumed via `pnpm exec papia` from the workspace. Promoted from Parked now that ADR-0012 P1 + P5 have shipped and the IDE-first surface is "feature-complete" sans the npm-distributable CLI. Publish ceremony: flip `private` to public, register scoped `@papia` org on npm + 2FA, README polish, decide sideload-vs-npm-only model for vscode-papia. Un-park trigger met: spec 036 closed, no remaining workspace-internal blockers.

### Candidates (not in priority order; surfaced 2026-05-05 during /core:discuss)

- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator.** ~12–20h combined; biggest unknown is auth strategy (public + IP rate-limit at Modal vs proxy through skrebe-web vs JWT). Doesn't improve quality, only enables demo URLs without local Python install. Status doc lists this as P3 Deferred ("Cloud ASR deprioritized; local FastAPI sufficient for now"). Sized in conversation 2026-05-05.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu — Parked 2026-05-05.** Effort estimate: ~120–195h coding + 6–10 weeks elapsed + ~$130–350 GPU rental + native-speaker eval coordination + community license framework + Theme 4 audio data pipeline as a hard prerequisite (also 0% built). The "no Kriolu-specific model" risk stays Open at Medium impact; this is honest acknowledgement, not new debt. Trigger conditions for un-parking and full effort breakdown: [`docs/papia-asr/roadmap.md#parked-themes`](../../docs/papia-asr/roadmap.md#parked-themes).

### User-Added

_(no open user-added items — apostrophe-elision rule shipped 2026-05-02 in `scripts/audit/classify-variants.mjs:91,133` as part of PR #54; recorded here for posterity, removed from active list during 2026-05-08 reconciliation)_

### Recently Closed (carry-overs cleared 2026-05-08)

- **ADR-0011 PR2 + needs-review surfacing.** Closed by PR #55 (`8e5fa9b`, 2026-05-02). ADR-0011 flipped to Accepted, confidence:0 entries surfaced via virtual `needs-review` flag, eval verification shipped.
- **Theme 3 glossary UX — GLO-001/002/003/004.** Inline source highlighting, target autocomplete, and global glossary all shipped (`packages/skrebe-web/src/lib/editor/glossary-decorations.ts`, `glossary-completion.ts`, `hooks/useEffectiveGlossary.ts`). GLO-002 (add-from-selection / `Cmd+Shift+K`) was wired in PR #32 but silently broken by CodeMirror's default `deleteLine` binding (data-loss footgun: pressing the chord with a selection deleted the line and prefilled an empty form). Fixed 2026-05-08 by binding the chord inside CM's keymap at `Prec.highest` (`packages/skrebe-web/src/lib/editor/extensions.ts`) so it overrides `deleteLine` and reads the live selection from the focused view.
- **ADR-0012 phases P0–P2 + P4.** `vscode-papia` v0.2.0 shipped; spec 035 (filesystem mode); spec 036 (multi-file project + project glossary). Remaining: P2.5 (`text-server`), P3 (LSP) — not currently scheduled.
