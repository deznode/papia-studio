---
generated: 2026-07-29
commit: b2a100a
source: /roadmap next
---

<!-- 2026-07-29 freshness pass: re-verified every open item against `main` @ b2a100a. Removed items now shipped: PR #124 docs content merged, TM segmentation PR #155 merged. -->

## Recommended Next Actions

1. **Sweep open Dependabot PRs** — Medium. 6 open PRs (oldest #47 from 2026-04-29 — now 91 days). New PRs #163 and #164 added. Suggested order: dev groups (#148), then GitHub Actions majors (#82, #81), `@eslint/js` major (#47) last. Bundle safe merges into a single follow-up.
2. **Flip `deznode/papia-studio` repo public** — High. _(carried from 2026-05-23, 67 days ago — still relevant?)_ Re-verified PRIVATE. Blocks: npm provenance attestations on `@papia/text-cli` (v0.4.1), ADR cross-links, spec dirs invisible to external indexers. Flip command: `gh repo edit deznode/papia-studio --visibility public --accept-visibility-change-consequences`. Mostly-irreversible. Post-flip follow-up: re-enable provenance, restore repository in `package.json`, cut `@papia/text-cli@0.4.2`.
3. **Live-smoke spec 058's bilingual AI-Draft per-hunk inline diff** — Medium. _(carried from 2026-07-06)_ The bilingual AI-Draft path needs BYOK Gemini key for live-smoke. The proposal-building is unit-tested and page wiring type-checks, but manual smoke is missing. Also close the axe baseline-diff rigor gap (color-contrast, etc.).
4. **Wire `strictSpec` into `lint.ts` so `info`-severity `AND_NP_NUDGE` is reachable via CLI** — Low-Medium. _(carried from 2026-05-26, 64 days ago — still relevant?)_ `strictSpec` toggle not wired in CLI entry point `packages/text-cli/src/commands/lint.ts`. Deferred from `feat/047-kriolu-reporter`. ~1.5h.

### Candidates (not in priority order)

- **S12 Step 3 — the suggest-to-save feedback loop (now unblocked)** — Spec 058 shipped S12 Steps 1-2, and Spec 059 partially addressed this by capturing review events (accept/ignore/reject-all). Remaining work: the suggest UI loop.
- **Sync the `kriolu-proofread` consumer (skola.dev) for the #150 overcorrection critic** — `[NEEDS VALIDATION]`. Validate whether downstream consumer needs a bump.
- **Gemini 2.5 family sunset watch — hard shutdown 2026-10-16.** Mitigated by default model move to `gemini-3.1-flash-lite`, but watch for pinned keys.
- **ADR-0027 deferred follow-ups — Windows Job Objects + bundled Python runtime + token rotation** — Distributable desktop build enablers.
- **Multi-clip MFA batch confirmation pass + Theme 5 un-park decision** — task #1197 pending.
- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator** — ~12-20h combined.
- **Spec 041 field-retrospective P1/P2/P3 follow-up roadmap** — P1/P2/P3 unsequenced.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu** — Un-park gate conditionally satisfied.
- **Deep-link non-goals** — deferred from PR #85 spec.

### User-Added

_(no open user-added items)_

### Recently Closed (verified 2026-07-29 — do not re-suggest)

- **Merge open PR #124 — spec 052 P0 user-facing docs content** — Shipped in PR #124 (`71fa983`, 2026-07-26).
- **TM: sentence-level segmentation (G2)** — Shipped in PR #155 (`39a5af8`, 2026-07-12).
