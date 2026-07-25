# Skrebe Docs Freshness Audit (post spec-061 drift)

**Spec ID:** 062-skrebe-docs-freshness-audit
**Status:** Complete (2026-07-25)
**Created:** 2026-07-25
**Deliverable:** Corrections to the 10 P0 articles under `packages/skrebe-web/content/docs/**/*.mdx` + targeted updates to `docs/skrebe/10-product/docs-audit.md` (spec 060's matrix)

---

## Summary

Spec 061 shipped 10 P0 user-facing docs articles on 2026-06-05, sourced from the spec-060 audit matrix dated 2026-06-04. Since then, five features landed on `main` and merged into `feat/052-skrebe-docs-content`: the 2026-06-15 AI model catalog refresh, spec 052 (entry-modal consolidation), spec 056 (prefer glossary policy), spec 058 (editor review/panel unification), and spec 059 (proofread review-event capture). Spec 054/055 (desktop shell + managed sidecar) also landed but ships no new Skrebe-web-surface content.

This spec catalogs concrete content drift found by a four-track audit (one track per feature area), each finding verified against the current source of truth (code, or the shipping spec's `spec.md`). It does **not** perform the corrections — those are a follow-up implementation pass once this punch list is approved.

---

## Scope

**In scope:**

- The 10 MDX articles shipped by spec 061 (list in FR sections below).
- The `/glossary` "Policy editor" row of `docs/skrebe/10-product/docs-audit.md` (drift, not scope-expansion).
- One scope-clarity edit to `docs-audit.md`'s "Out of scope" line (054/055 desktop shell — a documentation decision, not new content).

**Explicitly out of scope:**

- Writing new P1/P2 articles (audit punch list backlog — unrelated to this drift pass).
- The entry-modal consolidation gap (spec 052) — confirmed a **coverage gap**, not drift (no article currently describes the pre-consolidation UX incorrectly). Tracked as a candidate for a future P1 ticket, not fixed here.
- Any code changes. This is documentation-only.
- Kriolu translations, public docs search, in-app help drawer, `/changelog` — all already deferred per spec 061.

---

## Findings (punch list)

### FR-001: BYOK model catalog is stale (highest severity — factually wrong, not just missing)

**Source of truth:** `packages/skrebe-web/src/lib/ai-providers.ts` (`PROVIDER_CONFIGS`, refreshed 2026-06-15 per commit `bb82054` / memory `ai_model_catalog_refresh`), cross-checked against `packages/skrebe-web/src/lib/rate-limit-config.ts`.

- **`reference/byok-providers-and-models.mdx:20`** — "Gemini 2.5 Flash · Gemini 2.5 Flash Lite · Gemini 2.5 Pro" — the entire Gemini 2.5 line no longer exists in the catalog. Current: `gemini-3.1-flash-lite` (default) and `gemini-3.5-flash`. (`gemini-3.1-pro-preview` exists but isn't offered — preview-only.)
- **`reference/byok-providers-and-models.mdx:24`** — "Skrebe defaults to Google Gemini 2.5 Flash" — default is now `gemini-3.1-flash-lite`, chosen for ~4× faster / ~6× cheaper than `gemini-3.5-flash`, not "2.5 Flash."
- **`reference/byok-providers-and-models.mdx:21`** — "Claude Sonnet 4.6 · Claude Haiku 4.5" — IDs still accurate, but the list is missing **Claude Opus 4.8** (`claude-opus-4-8`), now a third offered tier.
- **`reference/byok-providers-and-models.mdx:22`** — "GPT-4.1 · GPT-4.1 Mini · GPT-4.1 Nano" — "GPT-4.1 Nano" doesn't exist in the current config; current set is `gpt-5.5`, `gpt-4.1` (default), `gpt-4.1-mini`. Doc is missing GPT-5.5 and lists a nonexistent Nano tier.
- **`tutorial/setup-byok.mdx:88-90`** and **`byok-providers-and-models.mdx:30-32`** — tier guidance ("Flash Lite / Nano ... if you're cost-sensitive") is directionally stale: "Nano" maps to nothing real, and "Flash Lite" is framed as a bottom-tier fallback when it's actually Skrebe's recommended **default**.
- No drift found in `how-to/manage-your-api-key.mdx` (no hardcoded model names) or `reference/rate-limits-and-quotas.mdx` (all numeric claims — 5/hr anon, 50/day auth, 60/hr burst, header names — verified byte-exact against `rate-limit-config.ts`).

**Acceptance criteria:**

- [ ] `byok-providers-and-models.mdx`'s "At a glance" table (lines 18-22) reflects the current `PROVIDER_CONFIGS` model list for all three providers.
- [ ] The default-model callout (line 24) names `gemini-3.1-flash-lite` and the actual reason (speed/cost), not "2.5 Flash."
- [ ] "Picking a model" tier guidance (lines 30-32) drops "Nano" or maps it to a real tier, and stops framing Flash Lite as bottom-tier-only.
- [ ] `setup-byok.mdx`'s mirrored tier guidance gets the same correction.

---

### FR-002: Editor panel/review system (spec 058) — four articles undocument or misdescribe shipped UI

**Source of truth:** `arkhe/specs/058-editor-review-unification/spec.md`; `packages/skrebe-web/src/components/OpenBesideChooser.tsx`; `packages/skrebe-web/src/lib/editor/panel-companions.ts`; `packages/skrebe-web/src/components/ReviewLogPanel.tsx`; `packages/skrebe-web/src/components/PanelIconStrip.tsx`; `packages/skrebe-web/src/components/EditorView.tsx`; `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`.

- **Missing entirely, all 4 articles** (`tutorial/polish-a-draft-in-5-minutes.mdx`, `how-to/run-quick-polish.mdx`, `how-to/navigate-the-proofread-queue.mdx`, `explanation/why-monolingual-is-first-class.mdx`): the "Open beside" dual-pane feature — pinning an Action panel (Issues/Proofread/Review Log) beside a Reference panel (Glossary/Dictionary/TM) on viewports ≥1440px.
- **Missing entirely:** the "Review Log" panel and its activity-strip entry (`ListChecks` icon, `⌘⇧R`) — the natural home for spec-059's captured review events, uncross-linked from any article.
- **`explanation/why-monolingual-is-first-class.mdx:23,37-41`** — stale core argument. The article frames the inline-diff-gutter + right-rail proposal mechanism as unique to monolingual proofread, distinct from bilingual's plain wholesale "translate this chunk." As of spec 058 FR-006/FR-008, bilingual's "AI Draft" now routes through `TranslateSource` and produces the same `Proposal[]` + inline-hunk-diff + rail UX — this duality is mode-agnostic now, undercutting the article's differentiation argument (`EditorView.tsx:153-154,265-294`).
- **`how-to/run-quick-polish.mdx:32-37`** and **`tutorial/polish-a-draft-in-5-minutes.mdx:75`** — "Whole document — every paragraph" no longer matches behavior. Per spec 058 FR-009, whole-doc proofread now **skips** paragraphs already marked `reviewed` (unless edited since) — a durable per-paragraph skip toggled via `Cmd/Ctrl+Shift+A` (`page.tsx:1882-1884,2690-2707`). Neither article mentions the `reviewed` marker, the toggle keybinding, or the skip-on-rerun behavior.
- **Verified as still accurate, no changes needed:** `Proofread ▾` label, rail menu copy ("Whole document" / "Selection"), Register menu + "Skip style rewrites," `j/k/y/n`/`Esc` rail keybindings, Accept-all/Reject-all button text + confirm-on-reject, Issues panel triangle icon.

**Acceptance criteria:**

- [ ] `navigate-the-proofread-queue.mdx` and/or `run-quick-polish.mdx` document the "Open beside" chooser and the Review Log panel (at minimum a mention + link; full walkthrough optional).
- [ ] `run-quick-polish.mdx` and `polish-a-draft-in-5-minutes.mdx` correct the "every paragraph" claim to describe the `reviewed`-skip behavior and its toggle.
- [ ] `why-monolingual-is-first-class.mdx` lines 23 and 37-41 are revised so the inline-diff/rail argument no longer implies bilingual lacks it.

---

### FR-003: `prefer` glossary policy (spec 056) undocumented in the audit matrix

**Source of truth:** `arkhe/specs/056-prefer-glossary-policy/spec.md`.

- **`docs/skrebe/10-product/docs-audit.md:281-289`** ("Policy editor" row, all 4 Diátaxis cells) covers only `must`/`should`/`avoid`, dated 2026-06-04 — predates spec 056 (2026-06-15). No mention of `prefer` in this row, in the "Glossary panel (inside editor)" row (~line 199), or the punch list.
- **`explanation/why-monolingual-is-first-class.mdx:25`** enumerates glossary policies as "the **must**/**should**/**avoid** rules under `/glossary`" — silently stale, and this is the one article where `prefer` is most on-topic (monolingual review context).
- This is drift against an **in-scope, existing** matrix row — not a scope question (unlike FR-004 below).

**Acceptance criteria:**

- [ ] `docs-audit.md`'s Policy-editor row (and Glossary-panel row, if it enumerates policy types) adds `prefer` to its cell descriptions with a 🔴/🟡 status consistent with the existing must/should/avoid gaps.
- [ ] `why-monolingual-is-first-class.mdx:25` adds `prefer` to the policy enumeration.

---

### FR-004: Desktop shell (specs 054/055) — scope-clarity note, not new content

**Source of truth:** `arkhe/specs/054-adr0027-desktop-shell/spec.md`, `arkhe/specs/055-adr0027-managed-sidecar/spec.md`.

- `docs-audit.md` has zero mentions of "desktop," "Electron," "shell," or "tray" — but unlike the `/papia` ASR carve-out, there's no explicit "desktop shell — out of scope" line naming it. It's silent, not scoped.
- The desktop shell loads the same hosted web app (`loadURL()`) and ships no new web route — it's defensibly the same category as the existing non-web-surface carve-outs (`/papia`, `text-cli`, `vscode-papia`), just added after the audit's scope line was drafted.

**Acceptance criteria:**

- [ ] `docs-audit.md`'s "Out of scope" bullet (line 21) adds `packages/desktop-shell` alongside the existing carve-outs, so its absence reads as a decision rather than an oversight. No new matrix row, no new MDX content.

---

## Non-Goals

- Fixing the spec-052 entry-modal coverage gap (dictionary/glossary "add/edit entry" flow is undocumented across all 10 articles — confirmed, but it's new-content work for a P1 ticket, not a correction to existing text).
- Re-shooting any screenshots (out of scope per spec 061 Assumption 5; no screenshot-dependent claims were found stale in this pass).
- Any change to `packages/skrebe-web/src/**` application code.

---

## Constraints

- Corrections must preserve each article's Diátaxis shape and user-tone invariants (spec 061 FR-003) — no ADR/spec voice, no leaking internal terms (`FR-XXX`, spec numbers, `bundle.source`, etc.).
- `docs-audit.md` edits must keep the existing row/legend structure; this is a drift-correction pass, not a re-audit (spec-061's "frozen row list" invariant still applies to the 10-article corpus — FR-003 above is the one exception, since it's correcting an existing row's cell content, not adding a row).
- No renumbering of specs 060/061; this spec supersedes neither.

---

_Punch list above is the acceptance-criteria surface for the follow-up implementation pass. Four research passes (one per FR) verified findings against live code/specs on 2026-07-25; line numbers may drift slightly by implementation time — re-grep before editing._
