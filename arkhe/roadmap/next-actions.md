---
generated: 2026-08-19
commit: fc3c9b2
source: /roadmap next
---

<!-- 2026-08-19 recalculation: triggered by status-doc drift (PROJECT-STATUS.md committed
     2026-08-14 in fb5b88f, newer than the 2026-08-12 generated date). Merge-based —
     uncompleted items carried, user additions preserved. Post-spec-069. -->

## Recommended Next Actions

1. **Verify Clerk sign-in + locale routing under `/kea` on a deployed build** — High priority. The last open gate on spec 068, and it has never run. `packages/skrebe-web/src/proxy.ts:62` returns early on `isLocalMode()`, so Clerk is bypassed entirely in local dev — the Clerk↔`next-intl` interaction on the `/kea` prefix is _structurally_ untestable on a developer machine and only executes on a deployed non-local build. Confirm: sign-in from `/kea` lands back on a `/kea` URL (not `/`), the session survives the locale rewrite, and `/api/*` still bypasses `next-intl` under an authenticated request (`isApiPath` at `proxy.ts:19`).

2. **Land the pending status-doc update + CHANGELOG entry for spec 069** — Low effort, unblocks accurate roadmap reads. Spec 069 shipped in `fb5b88f` (2026-08-14) + `fc3c9b2` (2026-08-19), but `fb5b88f` updated `docs/PROJECT-STATUS.md` for spec **068** only and never recorded its own spec, and `CHANGELOG.md` `[Unreleased]` sat empty on a user-visible change. _(Applied 2026-08-19 in the same pass that generated this file — verify before re-suggesting.)_

3. **Close #189 — wordlist and `ALUPEC_CALQUE_MAS` assert opposite meanings for `mas` / `ma`** — High impact, contained scope. The rule message is serialized into the LLM prompt, so the contradiction does not stay in the linter — it ships into translation output. Blocks #190 (`pp-style-redundant` eval pair, whose expected revision leans on a confidence-0 word). Related: #172 (make the rule context-aware; autofix already defused in #171). Until it closes, keep both glosses out of user-facing copy.

4. **Sweep open Dependabot PRs — the queue regressed, 3 → 7** — Medium. This is the only tracked item whose status got _worse_ since the last recalculation (3 open on 2026-08-07). Now open: #199 prod-minor-patch group (10 updates), #198 dev-dependencies group (8 updates), **#196 `nanoid` 5.1.16 → 6.0.1 (major)**, **#195 `@vitejs/plugin-react` 4.7.0 → 6.0.5 (major)**, plus three long-stale CI/tooling bumps — #82 and #81 at 100 days, #47 at **112 days**. Treat the two majors as separate from the grouped bumps.

5. **S12 Step 3 — read the recurrence data, then decide the suggest-to-save UI** — Medium. Re-scoped: Phase 1 instrumentation is live but **unconsumed**. `packages/skrebe-web/src/lib/proofread/correction-stats.ts` exports `computeCorrectionStats` / `selectReadyCandidates` (`DEFAULT_SUGGEST_TO_SAVE_THRESHOLD = 3`, `MIN_DISTINCT_PARAGRAPHS = 2`) alongside `token-swap.ts`, and `71c936f`'s own commit body says it exists "to validate whether real corrections recur at a useful rate **before scoping any Phase 2 suggestion UI**." `selectReadyCandidates` has no caller outside its tests. The next move is to read accumulated `bundle.reviewLog` data against that gate — not to build UI on an unanswered question. Note spec 059 `spec.md:4` still reads `Status: In Progress`.

6. **Glossary Curation & Easy Sharing UX (GLO-002 + Preset Sharing)** — Medium, **narrowed**. Two of the four original sub-goals are already shipped: Skrebe's selection-aware Add-to-Glossary is live on both panes (`components/SplitView.tsx:43,212-216,375,411` → `editor/[id]/page.tsx:1310`), and 1-click preset export/import shipped in spec 049 (`.papia-preset.json`, per-collection kebab → `ImportBundlePreviewModal`). Remaining: (a) a `papia.addToGlossary` VS Code command — `vscode-papia/package.json` currently offers `papia.addToVocabulary` and `papia.suggestUpstream` but nothing that targets the glossary; (b) URL/Gist sharing for community glossaries.

7. **Flip `deznode/papia-studio` repo public** — High impact. _(carried from 2026-05-23 — **88 days ago; still relevant?**)_ Re-verified `PRIVATE` on 2026-08-19 via `gh repo view`. Unblocks npm provenance attestations on `@papia/text-cli` (v0.4.1, published with `provenance` disabled while the repo is private), public ADR cross-links, and spec indexers. Command: `gh repo edit deznode/papia-studio --visibility public --accept-visibility-change-consequences`. Carried unchanged across four recalculations without moving — if something is blocking it, record that here; otherwise it should drop off the list.

8. **Live-smoke spec 058's bilingual AI-Draft per-hunk inline diff** — Medium. _(carried from 2026-07-06 — 44 days)_ Needs a live BYOK Gemini key pass. Proposal building and page wiring are unit-tested; manual end-to-end smoke remains open. No smoke artifact found in the repo or spec dirs as of 2026-08-19.

### Candidates (not in priority order)

- **Spec doc integrity: specs 059 and 069 read as unstarted** — `arkhe/specs/059-suggest-to-save-feedback-loop/tasks.md` is **0/24** checked and its `spec.md` **0/30**, while `wave-3-context.md` records "6 of 6 tasks completed, PASS"; `arkhe/specs/069-curated-demo-seed/spec.md` is **0/10** while its `tasks.md` is fully `[x]`. Every future audit and synthesis pass will re-flag both. Also: spec 059's `wave-3-context.md` claims "no new commit yet — uncommitted working-tree edits" though the work landed in `71c936f`.
- **Standalone Language Server Daemon (`papia daemon`)** — Scaffold an LSP daemon mode in `@papia/text-cli` for real-time ALUPEC diagnostics and glossary checks in Neovim, Zed, Helix, and Cursor.
- **Bare-Verb Negation (`nau`) & Dialect Rule Toggles (Badiu / Sampadjudo)** — Extend `ka-negation.ts` to handle bare-verb `nau` cases (`bo nau sabi` → `bo ka sabi`) and enforce Badiu vs Sampadjudo dialect preferences.
- **100% Offline Local LLM Suggestions (Ollama / LocalAI)** — Add Ollama/LocalAI provider adapter to `@papia/llm-core` for privacy-first, offline AI suggestions.
- **Sync the `kriolu-proofread` consumer (skola.dev) for the #150 overcorrection critic** — Validate whether downstream consumer needs a bump.
- **Gemini 2.5 family sunset watch — hard shutdown 2026-10-16** (**58 days out**). Default model is already `gemini-3.1-flash-lite`; this is a watch item, not open work.
- **ADR-0027 deferred follow-ups — Windows Job Objects + bundled Python runtime + token rotation** — Distributable desktop build enablers.
- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator** — ~12-20h combined.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu** — Un-park gate conditionally satisfied.
- **Deep-link non-goals** — deferred from PR #85 spec.

### User-Added

- **Roadmap Verification & Backlog Audit Pass (2026-07-31)** — Reviewed roadmap, verified glossary/preset integration posture, corrected dialect naming (Sampadjudo / Sanpajudu vs Badiu), and documented candidate workstreams for future prioritization.

### Recently Closed (verified 2026-08-19 — do not re-suggest)

- **Spec 069: Curated Demo Seed Content** — Shipped direct to `main`, no PR: `fb5b88f` (2026-08-14) + `fc3c9b2` (2026-08-19).
- **Spec 068: Kriolu UI locale** — Shipped in PR #197 (`5e90562`, 2026-08-12).
- **Spec 067: Nameable proofread eval gates** — Shipped in PR #188 (`261f64e`, 2026-08-07).
- **Spec 065: Skrebe Launch Gate** — Shipped in PR #186 (`2b13a89`, 2026-08-05).
- **Spec 064: Reproducible ALUPEC Lexicon Build Pipeline** — Shipped in PR #185 (`ef72984`, 2026-08-07).
- **Strict-spec + privacy + panel primitives** — Shipped in PR #180 (`9923fbb`, 2026-08-02).
