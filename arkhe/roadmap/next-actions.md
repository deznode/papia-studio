---
generated: 2026-04-27
commit: 08799b9
source: /roadmap next
---

## Recommended Next Actions

1. **Write specs for Phase 4 remainder (eval runner + TM gutter)** — Gating item. Both eval harness and TM per-segment indicators are listed as Phase 4 work but lack acceptance criteria in `arkhe/specs/`. Without specs, scope creep risk and no clear "done" definition. Reference `arkhe/roadmap/theme1-tm-eval-harness.md` Phase E + Phase 5 for foundational design. Unblocks items 2 and 5 below.

2. **Complete eval harness (Phase 4 closure)** — Foundation already exists: `alupec-score` scoring lives in `packages/text-core/src/eval/`, 18 golden pairs in `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`. Remaining: standalone batch runner (CLI or Vitest harness), result persistence (JSON snapshots in `arkhe/eval/`), regression tracking across model/prompt versions. Closes the "TM + Eval" phase that is currently the only In Progress phase.

3. **Quality Sprint Phase 3: Dialect consistency** — Plan documented in `docs/skrebe/quality-sprint-plan.md`. Concrete steps: write Node script to promote ~1,098 Sanpajudu variants to dedicated entries; add `packages/text-core/src/dialect/mapping.test.ts` covering `variantToPreference` / `preferenceToWordlistDialects` / `filterByDialect` / `isDialectCompatible`; verify `filterByDialect(entries, 'barlavento')` returns >0 sanpajudu entries end-to-end. Closes the gap between dialect code paths and dialect data.

4. **Harden production health endpoint + rate limiter** — Two open Medium-severity risks in production today: (a) `/api/health` is a static no-op returning `{status:"ok"}` with no Clerk/Gemini/DB checks — Fly.io health checks always pass even when downstreams are broken; (b) rate limiter is module-scoped `Map` in `rate-limit.ts`, wiped on every Fly.io cold start (min 0 machines), so the 50 req/day demo limit is not enforced across restarts. Decision needed: migrate rate limiter to Upstash Redis + add real downstream pings to `/api/health`, OR explicitly document the scaling boundary in `docs/skrebe/architecture.md` and move the risks to "accepted" status.

5. **TM per-segment match indicators (UX surface)** — Core TM engine works (storage, lookup, fuzzy matching, pre-translate substitution, TMX export, segment approval ingestion) but is largely invisible to users today — only surfaces during pre-translate via toast. Building gutter indicators per segment (e.g., 100% match icon, 75-99% fuzzy match icon, no-match) closes the user-facing loop and demonstrates TM value. Note Risk: `tmLookupFuzzy` does a full table scan on the main thread; OK at current scale but instrument it now.

