---
generated: 2026-08-12
commit: 5e90562
source: /roadmap next
---

<!-- 2026-08-12 recalculation: post-spec-064, 065, 067, 068, dependabot updates -->

## Recommended Next Actions

1. **Sweep open Dependabot PRs** — Medium effort. 4 PR groups were merged recently (#181, #182, #183, #184), check if #47 and others remain to clear the queue.
2. **Flip `deznode/papia-studio` repo public** — High impact. _(carried from 2026-05-23)_ Unblocks npm provenance attestations on `@papia/text-cli` (v0.4.1), public ADR cross-links, and spec indexers. Command: `gh repo edit deznode/papia-studio --visibility public --accept-visibility-change-consequences`.
3. **Live-smoke spec 058's bilingual AI-Draft per-hunk inline diff** — Medium priority. _(carried from 2026-07-06)_ The bilingual AI-Draft per-hunk inline diff path needs a live BYOK Gemini key smoke pass. Proposal building and page wiring are unit-tested, but manual end-to-end smoke remains open.
4. **S12 Step 3 — suggest-to-save feedback loop UI** — Spec 058 shipped S12 Steps 1-2, Spec 059 added `ReviewEvents` event capture. Remaining work: full suggest-to-save UI loop.
5. **Glossary Curation & Easy Sharing UX (GLO-002 + Preset Sharing)** — Wire selection-aware "Add to Glossary" shortcut in VS Code & Skrebe, plus build 1-click preset export/import & URL/Gist sharing flow for community glossaries.

### Candidates (not in priority order)

- **Standalone Language Server Daemon (`papia daemon`)** — Scaffold an LSP daemon mode in `@papia/text-cli` for real-time ALUPEC diagnostics and glossary checks in Neovim, Zed, Helix, and Cursor.
- **Bare-Verb Negation (`nau`) & Dialect Rule Toggles (Badiu / Sampadjudo)** — Extend `ka-negation.ts` to handle bare-verb `nau` cases (`bo nau sabi` → `bo ka sabi`) and enforce Badiu vs Sampadjudo dialect preferences.
- **100% Offline Local LLM Suggestions (Ollama / LocalAI)** — Add Ollama/LocalAI provider adapter to `@papia/llm-core` for privacy-first, offline AI suggestions.
- **Sync the `kriolu-proofread` consumer (skola.dev) for the #150 overcorrection critic** — Validate whether downstream consumer needs a bump.
- **Gemini 2.5 family sunset watch — hard shutdown 2026-10-16.** Default model is `gemini-3.1-flash-lite`.
- **ADR-0027 deferred follow-ups — Windows Job Objects + bundled Python runtime + token rotation** — Distributable desktop build enablers.
- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator** — ~12-20h combined.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu** — Un-park gate conditionally satisfied.
- **Deep-link non-goals** — deferred from PR #85 spec.

### User-Added

- **Roadmap Verification & Backlog Audit Pass (2026-07-31)** — Reviewed roadmap, verified glossary/preset integration posture, corrected dialect naming (Sampadjudo / Sanpajudu vs Badiu), and documented candidate workstreams for future prioritization.

### Recently Closed (verified 2026-08-12 — do not re-suggest)

- **Spec 068: Kriolu UI locale** — Shipped in PR #197 (`5e90562`, 2026-08-12).
- **Spec 067: Nameable proofread eval gates** — Shipped in PR #188 (`261f64e`, 2026-08-07).
- **Spec 065: Skrebe Launch Gate** — Shipped in PR #186 (`2b13a89`, 2026-08-05).
- **Spec 064: Reproducible ALUPEC Lexicon Build Pipeline** — Shipped in PR #185 (`ef72984`, 2026-08-07).
- **Strict-spec + privacy + panel primitives** — Shipped in PR #180 (`9923fbb`, 2026-08-02).
