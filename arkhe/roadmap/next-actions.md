---
generated: 2026-07-30
commit: 3e1ad92
source: /roadmap next --force
---

<!-- 2026-07-30 recalculation: post-spec-063 landing page & docs surfaces redesign + 2026-07-29 launch audit pass. -->

## Recommended Next Actions

1. **Sweep open Dependabot PRs** — Medium effort. 6 open PRs (oldest #47 from 2026-04-29 — 92 days). PRs #163 and #164 added recently. Suggested merge order: dev groups (#148), GitHub Actions majors (#81, #82), `@eslint/js` major (#47) last. Bundle safe merges to keep CI clean.
2. **Flip `deznode/papia-studio` repo public** — High impact. _(carried from 2026-05-23, 68 days ago — still relevant?)_ Re-verified PRIVATE. Unblocks npm provenance attestations on `@papia/text-cli` (v0.4.1), public ADR cross-links, and spec indexers. Command: `gh repo edit deznode/papia-studio --visibility public --accept-visibility-change-consequences`.
3. **Live-smoke spec 058's bilingual AI-Draft per-hunk inline diff** — Medium priority. _(carried from 2026-07-06)_ The bilingual AI-Draft per-hunk inline diff path needs a live BYOK Gemini key smoke pass. Proposal building and page wiring are unit-tested, but manual end-to-end smoke remains open.

### Candidates (not in priority order)

- **Glossary Curation & Easy Sharing UX (GLO-002 + Preset Sharing)** — Wire selection-aware "Add to Glossary" shortcut in VS Code & Skrebe, plus build 1-click preset export/import & URL/Gist sharing flow for community glossaries.
- **Standalone Language Server Daemon (`papia daemon`)** — Scaffold an LSP daemon mode in `@papia/text-cli` for real-time ALUPEC diagnostics and glossary checks in Neovim, Zed, Helix, and Cursor.
- **Bare-Verb Negation (`nau`) & Dialect Rule Toggles (Badiu / Sampadjudo)** — Extend `ka-negation.ts` to handle bare-verb `nau` cases (`bo nau sabi` → `bo ka sabi`) and enforce Badiu vs Sampadjudo dialect preferences.
- **100% Offline Local LLM Suggestions (Ollama / LocalAI)** — Add Ollama/LocalAI provider adapter to `@papia/llm-core` for privacy-first, offline AI suggestions.
- **S12 Step 3 — suggest-to-save feedback loop UI** — Spec 058 shipped S12 Steps 1-2, Spec 059 added `ReviewEvents` event capture. Remaining work: full suggest-to-save UI loop.
- **Sync the `kriolu-proofread` consumer (skola.dev) for the #150 overcorrection critic** — Validate whether downstream consumer needs a bump.
- **Gemini 2.5 family sunset watch — hard shutdown 2026-10-16.** Default model is `gemini-3.1-flash-lite`.
- **ADR-0027 deferred follow-ups — Windows Job Objects + bundled Python runtime + token rotation** — Distributable desktop build enablers.
- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator** — ~12-20h combined.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu** — Un-park gate conditionally satisfied.
- **Deep-link non-goals** — deferred from PR #85 spec.

### User-Added

- **Roadmap Verification & Backlog Audit Pass (2026-07-31)** — Reviewed roadmap, verified glossary/preset integration posture, corrected dialect naming (Sampadjudo / Sanpajudu vs Badiu), and documented candidate workstreams for future prioritization.

### Recently Closed (verified 2026-07-31 — do not re-suggest)

- **Add public `/privacy` policy page & fix Clerk telemetry CSP error** — Shipped `/privacy` page explaining local-first IndexedDB storage + BYOK API key posture, updated Footer link, disabled Clerk telemetry on `<ClerkProvider telemetry={{ disabled: true }}>`, and added `clerk-telemetry.com` to CSP `connect-src`.
- **Wire `strictSpec` into `@papia/text-cli` (`lint`, `fix`, `suggest`)** — Enabled `--strict-spec` CLI flag and `papia.config.json` `alupec.strictSpec` configuration for `lint`, `fix`, and `suggest` commands.
- **Spec 063: Landing Page & Docs Surfaces Redesign** — Shipped in PR #179 (`19ace8d`, 2026-07-30).
- **Merge open PR #124 — spec 052 P0 user-facing docs content** — Shipped in PR #124 (`71fa983`, 2026-07-26).
- **TM: sentence-level segmentation (G2)** — Shipped in PR #155 (`39a5af8`, 2026-07-12).
