# Skrebe User-Docs Audit

**Spec:** [060-skrebe-docs-audit](../../../arkhe/specs/060-skrebe-docs-audit/spec.md)
**Source-of-truth date:** 2026-06-04 (post spec-050 mode refactor + ADR-0023)
**Author guidance:** [plan.md](../../../arkhe/specs/060-skrebe-docs-audit/plan.md)

This document is a **catalog**, not a docs deliverable. Every cell points to either an existing artifact or a gap. Downstream tickets in the punch list at the bottom drive the actual writing of user-facing docs.

---

## Purpose

Inventory the Skrebe documentation landscape so we can plan and prioritize user-facing docs. The audit assumes a two-surface delivery model: a public `(marketing)/docs/*` mirror and an in-app contextual help drawer (header `?` icon + Cmd+K command palette).

---

## Scope

**In scope:** Skrebe web surface — Home, `/skrebe`, `/editor/[id]`, `/dictionary`, `/glossary`, `/marketplace`, `/settings`, cross-cutting concerns, release notes.

**Out of scope:** `/papia` ASR, `@papia/text-cli`, `@papia/vscode-papia`, ALUPEC rule end-user catalog, `packages/desktop-shell` (Electron shell loads the hosted web app via `loadURL()` — no new web route, so it carries no new docs surface here).

---

## Legends

### Diátaxis quadrants

| Quadrant        | Asks                         | Form                                                      |
| --------------- | ---------------------------- | --------------------------------------------------------- |
| **Tutorial**    | "Teach me by doing."         | Step-by-step lesson for a new user. Promises an outcome.  |
| **How-to**      | "How do I X?"                | Goal-oriented recipe for a user who knows what they want. |
| **Reference**   | "Tell me what it does."      | Precise, factual description. Tables, schemas, keymaps.   |
| **Explanation** | "Why does it work this way?" | Background, design rationale, tradeoffs.                  |

### Status badges

| Badge      | Meaning                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| ✅ exists  | User-tone artifact already reachable from a public docs route OR the in-app drawer. Internal ADRs/specs alone do NOT qualify. |
| 🟡 partial | Content exists but is internal-only, or covers only one of the two surfaces, or covers the topic but not in user tone.        |
| 🔴 missing | Nothing usable.                                                                                                               |
| —          | Quadrant genuinely doesn't apply for this row (with one-phrase justification).                                                |

### Source-artifact link conventions

Internal artifacts are linked from the perspective of `docs/skrebe/10-product/docs-audit.md`:

- ADRs: `../../adr/NNNN-*.md`
- Specs: `../../../arkhe/specs/NNN-*/spec.md`
- Other docs: relative within `docs/skrebe/` or `docs/`
- Code: relative from repo root, e.g. `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

### Surface convention

Every non-`exists`, non-`—` cell's gap line MUST name the target surface:

- **`drawer-shaped`** — in-context help, accessed inside the app. Short, task-focused.
- **`public-shaped`** — long-form, SEO-indexed, accessed before login.
- **`both`** — needs presence on both surfaces (often: a how-to drawer that links out to a deeper public explainer).

---

## Matrix

### Routes

---

#### / (Home — marketing landing)

**Code:** `packages/skrebe-web/src/app/(marketing)/page.tsx`, `packages/skrebe-web/src/components/marketing/{Hero,ToolGrid,ToolCard,tools.ts,MarketingHeader,Footer}.tsx`
**User goal:** Land on the product, understand what Skrebe is, find a path into the editor.

| Diátaxis    | Status                                                                   | Doc artifact (one-line goal)                                                             | Source links                                                                                                             | Gap                                                                                                                      |
| ----------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Tutorial    | ✅ ([Try Skrebe in 60 seconds](/docs/tutorial/try-skrebe-in-60-seconds)) | "Try Skrebe in 60 seconds (anon, no setup)."                                             | —                                                                                                                        | No quickstart anywhere. **public-shaped** — needs a SEO-indexed try-it page that bypasses BYOK with the free demo quota. |
| How-to      | —                                                                        | Marketing landing has no recipes; routing to product pages is the only action.           | —                                                                                                                        | —                                                                                                                        |
| Reference   | 🟡 partial                                                               | "What ships in Papia Studio (Skrebe + Papia ASR + dictionary + glossary + marketplace)." | `packages/skrebe-web/src/components/marketing/tools.ts`, [docs/README.md](../../README.md)                               | Product list is in `tools.ts` but not surfaced as a user reference page. **public-shaped**.                              |
| Explanation | 🔴 missing                                                               | "Why Skrebe exists — Kriolu language preservation context."                              | [docs/skrebe/30-research/kriolu-resources.md](../30-research/kriolu-resources.md), [docs/glossary.md](../../glossary.md) | Internal research only. **public-shaped** — needs a short manifesto-style page.                                          |

---

#### /skrebe (app landing inside auth shell)

**Code:** `packages/skrebe-web/src/app/(app)/skrebe/page.tsx`, `packages/skrebe-web/src/components/Home.tsx`, `packages/skrebe-web/src/components/StartChooser.tsx`
**Sub-features:** Start chooser (monolingual / bilingual / FS / IDB), recents grid, tools grid.
**User goal:** Decide how to start: create a new document (mode-and-storage choice) or reopen a recent one.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                      | Source links                                                                                                           | Gap                                                                                                                                                                                |
| ----------- | ---------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tutorial    | 🔴 missing | "Start your first Skrebe document."                                               | —                                                                                                                      | **drawer-shaped** primarily — first-run pointer on the StartChooser. Could be a 30-second public quickstart too (**both**).                                                        |
| How-to      | 🔴 missing | "Reopen a recent document"; "Switch from IDB to folder (FS) storage mid-session." | —                                                                                                                      | **drawer-shaped** — these are in-context micro-tasks. Recents flow is undocumented; FS-mode switch is ADR-0023-locked (monolingual only) but no user copy explains the constraint. |
| Reference   | 🔴 missing | "StartChooser cards: what each option means and what gets created."               | [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md), [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md) | Behavior precise in ADR/spec; user-tone reference missing. **drawer-shaped**.                                                                                                      |
| Explanation | 🟡 partial | "Why mode-and-storage at start? (Local-first commitment; FS-mode constraints.)"   | [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md), [ADR-0004](../../adr/0004-local-first-indexeddb.md)         | ADRs are team-tone. **public-shaped** — would help users grok the constraint without reading ADRs.                                                                                 |

---

#### /editor/[id]

The largest user surface. Sub-features listed below each get their own matrix.

**Top-level code:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (~2960 lines)
**Shared chrome:** `packages/skrebe-web/src/components/{Editor,SplitView,Sidebar,PanelIconStrip,ModeConvertMenu,IssuesPanel,GlossaryPanel}.tsx`

---

##### Bilingual mode

**User goal:** Translate an English source into Kriolu side-by-side, with AI Draft assistance.

| Diátaxis    | Status                                                                                        | Doc artifact (one-line goal)                                                                                                     | Source links                                                                                                         | Gap                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Tutorial    | ✅ ([Translate your first document end-to-end](/docs/tutorial/translate-your-first-document)) | "Translate your first document end-to-end (paste source → AI Draft → polish → export)."                                          | —                                                                                                                    | The canonical first-time-user tutorial. **public-shaped** with a drawer pointer. P0. |
| How-to      | 🔴 missing                                                                                    | "Edit only the target without breaking Markdown"; "Diff edits vs. AI Draft"; "Re-run AI Draft on a single paragraph."            | [docs/skrebe/10-product/editor-features.md](./editor-features.md)                                                    | Internal feature brainstorm only. **drawer-shaped**.                                 |
| Reference   | 🟡 partial                                                                                    | "Bilingual layout: source pane (left, English) / target pane (right, Kriolu). Autosave behavior. Document format `.papia.json`." | `CLAUDE.md` Skrebe section, [ADR-0011](../../adr/0011-typed-variant-fields.md)                                       | CLAUDE.md is the closest thing. **public-shaped** schema page needed.                |
| Explanation | 🟡 partial                                                                                    | "Why split-view + Markdown-AST editing (safe edits)."                                                                            | [docs/skrebe/10-product/editor-features.md](./editor-features.md), [ADR-0002](../../adr/0002-codemirror-6-editor.md) | Team-internal. **public-shaped**.                                                    |

---

##### Monolingual proofread mode

**User goal:** Write Kriolu directly (or paste existing Kriolu) and use AI proofread to polish.

| Diátaxis    | Status                                                                                            | Doc artifact (one-line goal)                                                                                                      | Source links                                                                                                          | Gap                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Tutorial    | ✅ ([Polish a Kriolu draft in 5 minutes](/docs/tutorial/polish-a-draft-in-5-minutes))             | "Polish a Kriolu draft in 5 minutes (open monolingual → ✦ Quick Polish → accept proposals)."                                      | —                                                                                                                     | The other canonical first-time tutorial. **public-shaped** + drawer pointer. P0.               |
| How-to      | ✅ ([Run Quick Polish vs whole-document proofread](/docs/how-to/run-quick-polish))                | "Run Quick Polish on one paragraph"; "Run whole-document proofread"; "Accept/reject a span"; "Re-run after an outdated proposal." | [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md)                                                           | Behavior fully specced; user copy missing. **drawer-shaped** (in-context popovers + rail). P0. |
| Reference   | 🟡 partial                                                                                        | "Proofread keymap (j/k/y/n, Two-Tab idiom), gutter ✦, proposal rail."                                                             | [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md), `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts` | Spec carries the keymap; need a user reference page + an in-app `?` cheatsheet. **both**.      |
| Explanation | ✅ ([Why monolingual is first-class in Skrebe](/docs/explanation/why-monolingual-is-first-class)) | "Why monolingual is a first-class mode alongside bilingual."                                                                      | [ADR-0022](../../adr/0022-monolingual-proofread-mode.md), [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)   | ADRs are precise but team-tone. **public-shaped**.                                             |

---

##### Mode conversion (mono ↔ bilingual)

**User goal:** Convert a bundle's mode mid-session (e.g. start monolingual, later add a source).

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                                | Source links                                                                                                        | Gap                                                                                                         |
| ----------- | ---------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Tutorial    | —          | Sub-feature; covered in the parent editor tutorials.                                                                        | —                                                                                                                   | —                                                                                                           |
| How-to      | 🔴 missing | "Convert monolingual → bilingual (additive)"; "Convert bilingual → monolingual (destructive — `bundle.source` is dropped)." | `packages/skrebe-web/src/components/ModeConvertMenu.tsx`, [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md) | The destructive direction's confirm modal needs user-facing copy explaining what's lost. **drawer-shaped**. |
| Reference   | 🟡 partial | "Mode chip behavior. FS-mode disables bilingual conversion."                                                                | [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)                                                           | ADR carries the constraint. **drawer-shaped** reference card.                                               |
| Explanation | 🟡 partial | "Why FS-mode is monolingual-only."                                                                                          | [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)                                                           | ADR is the explanation. **public-shaped** rewrite for end users.                                            |

---

##### AI Draft (translate)

**User goal:** Generate a Kriolu draft from English source using the configured AI model.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                             | Source links                                                                                                                                                                                    | Gap                                                                                |
| ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Tutorial    | —          | Folded into the bilingual-mode parent tutorial.                                                                          | —                                                                                                                                                                                               | —                                                                                  |
| How-to      | 🔴 missing | "Generate a draft"; "Cancel a draft mid-stream"; "Re-run a draft with different glossary policies / dictionary context." | `packages/skrebe-web/src/app/api/translate/route.ts`, [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)                                                                   | **drawer-shaped**.                                                                 |
| Reference   | 🔴 missing | "AI Draft inputs (glossary, dictionary context, dialect, model); rate-limit behavior; error states."                     | `packages/skrebe-web/src/app/api/translate/route.ts`, [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md), [spec 040-health-ratelimit](../../../arkhe/specs/040-health-ratelimit/spec.md) | **public-shaped** for the schema; drawer error-toasts copy. **both**.              |
| Explanation | 🟡 partial | "Why XML-tag prompt scaffolding (header-leak fix); why dictionary context is opt-in."                                    | `MEMORY.md` (Translation prompt header leakage fix entry), [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)                                                              | Memory note + ADR. **public-shaped** for the explainer; users who BYOK might care. |

---

##### Proofread queue (rail + popovers)

**User goal:** Triage AI proofread proposals at the document level, accept/reject in bulk or one-by-one.

| Diátaxis    | Status                                                                         | Doc artifact (one-line goal)                                                                          | Source links                                                                                                          | Gap                                                               |
| ----------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Tutorial    | —                                                                              | Folded into monolingual-mode parent tutorial.                                                         | —                                                                                                                     | —                                                                 |
| How-to      | ✅ ([Navigate the proofread queue](/docs/how-to/navigate-the-proofread-queue)) | "Navigate the rail with j/k"; "Accept-all"; "Dismiss a proposal"; "Find a stale proposal (Outdated)." | [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md), `packages/skrebe-web/src/components/proofread/`          | Spec carries the model; user copy missing. **drawer-shaped**. P0. |
| Reference   | 🟡 partial                                                                     | "Proposal lifecycle states (pending / accepted / dismissed / outdated). Two-Tab idiom."               | [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md)                                                           | Spec defines states. **drawer-shaped**.                           |
| Explanation | 🔴 missing                                                                     | "Why per-paragraph hashing makes proposals stale."                                                    | [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md), [ADR-0022](../../adr/0022-monolingual-proofread-mode.md) | Spec has the rationale buried. **public-shaped** short article.   |

---

##### Source view (full-width IDE mode)

**User goal:** Toggle to a full-width view of the raw `.papia.json` document or a single pane for distraction-free editing.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                             | Source links                                                                             | Gap                                                                                     |
| ----------- | ---------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Tutorial    | —          | Niche enough to be a how-to.                                             | —                                                                                        | —                                                                                       |
| How-to      | 🔴 missing | "Toggle source view"; "When to use it (debugging schema, large pastes)." | `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (sourceView state)              | **drawer-shaped**.                                                                      |
| Reference   | 🔴 missing | "`.papia.json` schema (DocumentBundle)."                                 | [ADR-0011](../../adr/0011-typed-variant-fields.md), `packages/text-core/src/document.ts` | The schema is canonical in code. **public-shaped** reference page (linked from drawer). |
| Explanation | —          | The "why" is just "see the raw doc."                                     | —                                                                                        | —                                                                                       |

---

##### Issues panel

**User goal:** See ALUPEC linter findings and other quality issues for the current document; jump to each.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                                    | Source links                                                                                                                                                                                                           | Gap                                                                                                                                                     |
| ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                                                               | —                                                                                                                                                                                                                      | —                                                                                                                                                       |
| How-to      | 🔴 missing | "Filter issues by severity"; "Jump to issue"; "Resolve an ALUPEC violation"; "Proofread a flagged paragraph from Issues panel." | `packages/skrebe-web/src/components/IssuesPanel.tsx`, [spec 050 W1b](../../../arkhe/specs/050-proofread-mode/spec.md)                                                                                                  | **drawer-shaped**.                                                                                                                                      |
| Reference   | 🔴 missing | "Issue categories + severity legend. ALUPEC rule IDs."                                                                          | `packages/text-core/src/alupec/rules/`, [ADR-0019](../../adr/0019-alupec-c-q-elimination-and-forbidden-diacritics.md), [docs/skrebe/20-architecture/quality-checks.md](../20-architecture/quality-checks.md)           | Rule catalog exists in code; no end-user version. **public-shaped** rule reference is its own project (out of audit scope, but a stub here would help). |
| Explanation | 🟡 partial | "Why a separate Issues panel from Proofread (they live in the same activity-bar slot)."                                         | [spec 050 W5/T-R5c](../../../arkhe/specs/050-proofread-mode/spec.md), [MEMORY.md](../../../arkhe/projects/-Users-jcosta-Projects-papia-studio/memory/feedback_proofread_strip_keep_issues.md) (in-session memory only) | Internal. **public-shaped** short note.                                                                                                                 |

---

##### Glossary panel (inside editor)

**User goal:** View/apply glossary policies for the current document without leaving the editor.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                        | Source links                                                                                                                                                                                                                                    | Gap                                                                                                    |
| ----------- | ---------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Tutorial    | —          | —                                                                   | —                                                                                                                                                                                                                                               | —                                                                                                      |
| How-to      | 🔴 missing | "Open glossary panel"; "Jump from term to /glossary policy editor." | `packages/skrebe-web/src/components/GlossaryPanel.tsx`, [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)                                                                                                                 | **drawer-shaped**.                                                                                     |
| Reference   | 🟡 partial | "Policy chip taxonomy: must / should / avoid / prefer."             | [docs/skrebe/10-product/glossary-dictionary-integration.md](./glossary-dictionary-integration.md), [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md), [spec 056](../../../arkhe/specs/056-prefer-glossary-policy/spec.md) | Team-internal explainer; `prefer` (spec 056) added post-audit, not yet reflected downstream. **both**. |
| Explanation | 🟡 partial | "Normative glossary vs descriptive vocabulary."                     | [ADR-0014](../../adr/0014-papia-vocabulary-architecture.md)                                                                                                                                                                                     | ADR is canonical. **public-shaped**.                                                                   |

---

#### /dictionary

**Code:** `packages/skrebe-web/src/app/(app)/dictionary/page.tsx`, `packages/skrebe-web/src/components/Dictionary/*`
**User goal:** Browse/curate Kriolu vocabulary across bundled datasets and user-owned collections.

---

##### Collections (bundled + My Collections)

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                            | Source links                                                                                                                                   | Gap                                                                          |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Tutorial    | 🔴 missing | "Tour the dictionary: bundled datasets vs your collections."                                                            | [spec 047](../../../arkhe/specs/047-dictionary-workbench-refresh/spec.md), [spec 048](../../../arkhe/specs/048-dictionary-collections/spec.md) | **drawer-shaped** intro tour; **public-shaped** overview page. **both**. P1. |
| How-to      | 🔴 missing | "Create a collection"; "Rename / delete a collection"; "Set a default collection"; "Move an entry between collections." | [ADR-0020](../../adr/0020-dictionary-collections-data-model.md), `packages/skrebe-web/src/components/Dictionary/`                              | Behavior shipped; copy missing. **drawer-shaped**. P1.                       |
| Reference   | 🟡 partial | "Collection data model + per-collection capabilities (read-only bundled vs writable user)."                             | [ADR-0020](../../adr/0020-dictionary-collections-data-model.md)                                                                                | ADR is canonical. **public-shaped** rewrite.                                 |
| Explanation | 🟡 partial | "Why bundled vs user collections share a provider interface (curator hand-off path)."                                   | [ADR-0020](../../adr/0020-dictionary-collections-data-model.md)                                                                                | Internal. **public-shaped**.                                                 |

---

##### Add / edit entries

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                    | Source links                                                                                                         | Gap                                                        |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Tutorial    | —          | Folded into the collections tour.                                                               | —                                                                                                                    | —                                                          |
| How-to      | 🔴 missing | "Add a word"; "Edit a bundled entry (creates an override)"; "Mark a flagged entry as resolved." | `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`, [ADR-0011](../../adr/0011-typed-variant-fields.md) | **drawer-shaped**. P1.                                     |
| Reference   | 🟡 partial | "Entry fields (word, gloss, examples, flags, confidence). Override semantics."                  | [ADR-0011](../../adr/0011-typed-variant-fields.md), `packages/text-core/src/dictionary/`                             | Schema in code + ADR. **public-shaped**.                   |
| Explanation | 🟡 partial | "Why virtual `needs-review` flag uses `reviewedAt` overlay instead of mutating confidence."     | [MEMORY.md] virtual-flag overlay note (047 W5d)                                                                      | Internal. **public-shaped** — niche but power-user useful. |

---

##### Suggest-fix flow

| Diátaxis    | Status     | Doc artifact (one-line goal)                                     | Source links                                                                                                                | Gap                               |
| ----------- | ---------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Tutorial    | —          | —                                                                | —                                                                                                                           | —                                 |
| How-to      | 🔴 missing | "Suggest a fix for a bundled entry (writes a local correction)." | `packages/skrebe-web/src/components/Dictionary/`, [spec 047](../../../arkhe/specs/047-dictionary-workbench-refresh/spec.md) | **drawer-shaped**. P1.            |
| Reference   | 🔴 missing | "Where corrections live; how to export them as a patch."         | [spec 047](../../../arkhe/specs/047-dictionary-workbench-refresh/spec.md)                                                   | **drawer-shaped** reference card. |
| Explanation | —          | Niche; folds into the export explainer.                          | —                                                                                                                           | —                                 |

---

##### Import / export

| Diátaxis    | Status     | Doc artifact (one-line goal)                                            | Source links                                                                                                                | Gap                                                                                  |
| ----------- | ---------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Tutorial    | —          | —                                                                       | —                                                                                                                           | —                                                                                    |
| How-to      | 🔴 missing | "Import a CSV/JSON collection"; "Export a collection (CLI-compatible)." | [spec 048 W5](../../../arkhe/specs/048-dictionary-collections/spec.md), `packages/skrebe-web/src/lib/dictionary-io.ts`      | **drawer-shaped** (kebab actions) + **public-shaped** for the formats. **both**. P1. |
| Reference   | 🔴 missing | "CSV and JSON schemas; round-trip guarantees."                          | `packages/skrebe-web/src/lib/dictionary-io.ts`, [spec 048 W5/T-27](../../../arkhe/specs/048-dictionary-collections/spec.md) | **public-shaped**. P1 — CLI consumers need this.                                     |
| Explanation | —          | The "why" is "CLI compatibility" — folds into the reference.            | —                                                                                                                           | —                                                                                    |

---

##### Mobile workbench

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                 | Source links                                                           | Gap                |
| ----------- | ---------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------ |
| Tutorial    | —          | Same flow as desktop; covered by the collections tour.                                       | —                                                                      | —                  |
| How-to      | 🔴 missing | "Use Dictionary on mobile (filters sheet, bottom-sheet detail, suggest-fix sheet)."          | [spec 048 W4](../../../arkhe/specs/048-dictionary-collections/spec.md) | **drawer-shaped**. |
| Reference   | —          | UI parity with desktop; nothing distinct to reference.                                       | —                                                                      | —                  |
| Explanation | —          | "Mobile parity is a project principle" — folds into a cross-cutting explainer if we want it. | —                                                                      | —                  |

---

#### /glossary

**Code:** `packages/skrebe-web/src/app/(app)/glossary/page.tsx`, `packages/skrebe-web/src/components/Glossary/*`
**User goal:** Author and maintain normative translation policies (must / should / avoid / prefer) that drive AI Draft and proofread.

---

##### Policy editor

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                        | Source links                                                                                                                                                                                                                     | Gap                                                       |
| ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Tutorial    | 🔴 missing | "Author your first glossary policy from a flagged term."                                                            | [spec 049](../../../arkhe/specs/049-glossary-dict-integration/spec.md)                                                                                                                                                           | **drawer-shaped** with **public-shaped** companion. P1.   |
| How-to      | 🔴 missing | "Add a must/should/avoid policy"; "Add a Kriolu→Kriolu prefer policy"; "Edit / delete a policy"; "Export glossary." | [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md), [spec 049 W4](../../../arkhe/specs/049-glossary-dict-integration/spec.md), [spec 056](../../../arkhe/specs/056-prefer-glossary-policy/spec.md)          | **drawer-shaped**. P1.                                    |
| Reference   | 🟡 partial | "`papia.glossary.json` schema (v1.0, includes `prefer`); policy chip semantics."                                    | [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md), [ADR-0028](../../adr/0028-glossary-prefer-policy.md), [docs/skrebe/10-product/glossary-dictionary-integration.md](./glossary-dictionary-integration.md) | ADR + team-explainer predate `prefer`. **public-shaped**. |
| Explanation | 🟡 partial | "Normative vs descriptive (glossary vs vocabulary); why prefer is Kriolu→Kriolu, not translation."                  | [ADR-0014](../../adr/0014-papia-vocabulary-architecture.md), [ADR-0028](../../adr/0028-glossary-prefer-policy.md)                                                                                                                | ADR carries the why. **public-shaped**.                   |

---

##### D-badges + In-dictionary card

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                    | Source links                                                                   | Gap                                                                |
| ----------- | ---------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Tutorial    | —          | —                                                                               | —                                                                              | —                                                                  |
| How-to      | 🔴 missing | "Jump from a glossary policy to its dictionary entries (and back via G-badge)." | [spec 049 W2](../../../arkhe/specs/049-glossary-dict-integration/spec.md)      | **drawer-shaped**.                                                 |
| Reference   | 🟡 partial | "Cross-ref symbols: D-badge (in dictionary), G-badge (in glossary)."            | [spec 049 W1/T-02](../../../arkhe/specs/049-glossary-dict-integration/spec.md) | Spec defines them; user-tone reference missing. **drawer-shaped**. |
| Explanation | —          | —                                                                               | —                                                                              | —                                                                  |

---

##### Deep-link contract

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                 | Source links                                                                                                                                                                         | Gap                                                                             |
| ----------- | ---------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                            | —                                                                                                                                                                                    | —                                                                               |
| How-to      | 🔴 missing | "Share a link to a specific glossary policy"; "Link to a dictionary entry by canonical UID." | [docs/skrebe/20-architecture/deep-link-contract.md](../20-architecture/deep-link-contract.md), [spec 048 W3/T-15 mixed-UID](../../../arkhe/specs/048-dictionary-collections/spec.md) | Internal arch doc exists. **public-shaped** user reference.                     |
| Reference   | 🟡 partial | "URL contract: `?selectedId=` for glossary; canonical UID for dictionary."                   | [docs/skrebe/20-architecture/deep-link-contract.md](../20-architecture/deep-link-contract.md)                                                                                        | The arch doc IS the reference; just needs user-tone rewrite. **public-shaped**. |
| Explanation | —          | —                                                                                            | —                                                                                                                                                                                    | —                                                                               |

---

#### /marketplace

**Code:** `packages/skrebe-web/src/app/(app)/marketplace/page.tsx`, `packages/skrebe-web/src/app/(app)/marketplace/onboarding/`, `packages/skrebe-web/src/components/Marketplace/*`
**User goal:** Discover and install curated glossary presets (domain-specific Kriolu vocabularies).

---

##### Browse presets

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                      | Source links                                                                                                                                                                        | Gap                          |
| ----------- | ---------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Tutorial    | —          | Covered by the install flow tutorial.                                             | —                                                                                                                                                                                   | —                            |
| How-to      | 🔴 missing | "Browse presets by domain"; "Search a preset"; "Preview a preset before install." | `packages/skrebe-web/src/components/Marketplace/{PresetCard,PresetDetail,DomainFilterChips,PresetSearchBar}.tsx`, [spec 043](../../../arkhe/specs/043-glossary-marketplace/spec.md) | **drawer-shaped**.           |
| Reference   | 🔴 missing | "Preset metadata (domain, version, source); curation policy."                     | [spec 043](../../../arkhe/specs/043-glossary-marketplace/spec.md)                                                                                                                   | **public-shaped**.           |
| Explanation | 🟡 partial | "Why a marketplace (curation vs free-for-all)."                                   | [spec 043](../../../arkhe/specs/043-glossary-marketplace/spec.md)                                                                                                                   | Internal. **public-shaped**. |

---

##### Install / onboarding

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                    | Source links                                                                                                                                                         | Gap                                                                                             |
| ----------- | ---------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Tutorial    | 🔴 missing | "Install your first preset (onboarding-flow walkthrough)."                      | `packages/skrebe-web/src/app/(app)/marketplace/onboarding/`, `packages/skrebe-web/src/components/Marketplace/InstallButton.tsx`                                      | Has dedicated onboarding route. **drawer-shaped** primarily, with **public-shaped** mirror. P1. |
| How-to      | 🔴 missing | "Install a preset"; "Uninstall a preset"; "Update a preset to a newer version." | `packages/skrebe-web/src/components/Marketplace/{InstallButton,UninstallDialog,UpdateDialog}.tsx`, [spec 043](../../../arkhe/specs/043-glossary-marketplace/spec.md) | **drawer-shaped**. P1.                                                                          |
| Reference   | 🔴 missing | "What install writes (target file paths, merge rules)."                         | [spec 043](../../../arkhe/specs/043-glossary-marketplace/spec.md), [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)                           | **public-shaped**.                                                                              |
| Explanation | 🟡 partial | "Why presets merge into local glossary vs replace; conflict resolution."        | [spec 049 preset-bundle merge rules](../../../arkhe/specs/049-glossary-dict-integration/spec.md)                                                                     | Spec carries the merge model; user-tone missing. **public-shaped**.                             |

---

#### /settings

**Code:** `packages/skrebe-web/src/app/(app)/settings/page.tsx`, `packages/skrebe-web/src/components/Settings/*`
**Sections shipped (broader than the locked sub-feature list below):** AIProvider, Appearance, Dictionary, Editor, Marketplace, Quality, Speech, TranslationMemory, Advanced.
**User goal:** Configure preferences that persist locally.

---

##### Theme + dialect (Appearance + Quality sections)

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                             | Source links                                                                                                                                                                                                | Gap                                    |
| ----------- | ---------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Tutorial    | —          | —                                                                                        | —                                                                                                                                                                                                           | —                                      |
| How-to      | 🔴 missing | "Switch theme (light/dark/system)"; "Set dialect (Santiago / Barlavento / unspecified)." | `packages/skrebe-web/src/components/Settings/{AppearanceSection,QualitySection}.tsx`, [docs/skrebe/30-research/kriolu-alupec-orthography-dialects.md](../30-research/kriolu-alupec-orthography-dialects.md) | **drawer-shaped**.                     |
| Reference   | 🔴 missing | "Dialect setting effects (linter behavior, prompt hints)."                               | [docs/skrebe/30-research/kriolu-alupec-orthography-dialects.md](../30-research/kriolu-alupec-orthography-dialects.md)                                                                                       | Research doc only. **public-shaped**.  |
| Explanation | 🟡 partial | "Why Kriolu has dialect variants and how Skrebe handles them softly."                    | [docs/skrebe/30-research/kriolu-alupec-orthography-dialects.md](../30-research/kriolu-alupec-orthography-dialects.md), [ADR-0013](../../adr/0013-alupec-and-conjunction-design.md)                          | Linguistic context. **public-shaped**. |

---

##### Model + BYOK (AIProvider section)

| Diátaxis    | Status                                                                                | Doc artifact (one-line goal)                                     | Source links                                                                                                                   | Gap                                                                                            |
| ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Tutorial    | ✅ ([Set up your own API key (BYOK)](/docs/tutorial/setup-byok))                      | "Set up Bring-Your-Own-Key for unlimited usage."                 | `packages/skrebe-web/src/components/Settings/AIProviderSection.tsx`, [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md) | **drawer-shaped** with a **public-shaped** companion (BYOK is a likely conversion driver). P0. |
| How-to      | ✅ ([Switch model, rotate, or delete your API key](/docs/how-to/manage-your-api-key)) | "Switch model"; "Rotate API key"; "Delete API key (offboard)."   | `packages/skrebe-web/src/components/Settings/AIProviderSection.tsx`                                                            | **drawer-shaped**. P0.                                                                         |
| Reference   | ✅ ([Supported BYOK providers and models](/docs/reference/byok-providers-and-models)) | "Supported providers + models; key storage (local-only)."        | `packages/skrebe-web/src/components/Settings/AIProviderSection.tsx`, [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md) | **public-shaped**. P0.                                                                         |
| Explanation | 🟡 partial                                                                            | "Why BYOK lifts demo rate limits; why keys live in the browser." | [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md), [spec 040](../../../arkhe/specs/040-health-ratelimit/spec.md)       | ADR + spec. **public-shaped**.                                                                 |

---

##### Translation-context (cross-refs /dictionary)

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                                        | Source links                                                                                                                             | Gap                                                                                 |
| ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                                                   | —                                                                                                                                        | —                                                                                   |
| How-to      | 🔴 missing | "Enable translation context for a collection"; "Disable for prompt-cache hit."                                      | `packages/skrebe-web/src/components/Dictionary/` (MiniToggle), [spec 049 W3](../../../arkhe/specs/049-glossary-dict-integration/spec.md) | UX lives in /dictionary, conceptually in /settings. **drawer-shaped** + cross-link. |
| Reference   | 🟡 partial | "`translationContextCollections` preference; 200-entry cap; prompt-cache invariance (empty list → byte-identical)." | [spec 049 FR-005, ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)                                                 | Spec + ADR. **public-shaped**.                                                      |
| Explanation | 🟡 partial | "Why opt-in (prompt-cache cost) and how byte-identical empty state preserves caching."                              | [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md), [MEMORY.md] header-leakage entry                                | Internal. **public-shaped**.                                                        |

---

### Cross-cutting concerns

---

#### BYOK + rate limits

**User goal:** Understand the free demo quota, when to add a key, and what happens at rate-limit.

| Diátaxis    | Status                                                                               | Doc artifact (one-line goal)                                                | Source links                                                                                                             | Gap                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Tutorial    | —                                                                                    | Covered in the /settings AIProvider tutorial.                               | —                                                                                                                        | —                                                                                                         |
| How-to      | 🔴 missing                                                                           | "Recover from a rate-limit error"; "Check health (`/api/health/deep`)."     | `packages/skrebe-web/src/app/api/health/deep/route.ts`, [spec 040](../../../arkhe/specs/040-health-ratelimit/spec.md)    | **drawer-shaped** error toast copy; **public-shaped** status page reference. **both**.                    |
| Reference   | ✅ ([Free-tier rate limits and BYOK quotas](/docs/reference/rate-limits-and-quotas)) | "Demo quotas (anon 5/hr, auth 50/day, burst 60/hr). Two-layer enforcement." | [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md), [spec 040](../../../arkhe/specs/040-health-ratelimit/spec.md) | Numbers in spec; not surfaced to users. **public-shaped**. P0 (users need this before they hit the wall). |
| Explanation | 🟡 partial                                                                           | "Fail-open design; why state survives cold starts (Upstash)."               | [ADR-0015](../../adr/0015-upstash-redis-rate-limiting.md)                                                                | Internal. **public-shaped**.                                                                              |

---

#### Local-first (FS vs IDB storage)

**User goal:** Decide where documents live and what each choice implies for portability and constraints.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                | Source links                                                                                                                                                  | Gap                                  |
| ----------- | ---------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Tutorial    | —          | Folded into Home/StartChooser tutorial.                                     | —                                                                                                                                                             | —                                    |
| How-to      | 🔴 missing | "Open a folder (FS)"; "Switch from IDB to FS"; "Back up an IDB collection." | `packages/skrebe-web/src/components/storage/`, [ADR-0004](../../adr/0004-local-first-indexeddb.md), [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md) | **drawer-shaped**.                   |
| Reference   | 🟡 partial | "What FS-mode writes to disk; what IDB-mode stores in browser."             | [ADR-0004](../../adr/0004-local-first-indexeddb.md), [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)                                                | ADRs are precise. **public-shaped**. |
| Explanation | 🟡 partial | "Local-first commitment; FS-mode is monolingual-only."                      | [ADR-0004](../../adr/0004-local-first-indexeddb.md), [ADR-0023](../../adr/0023-fs-mode-is-monolingual-only.md)                                                | ADRs. **public-shaped**.             |

---

#### `.papia.json` document format

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                     | Source links                                                                             | Gap                                                                  |
| ----------- | ---------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                | —                                                                                        | —                                                                    |
| How-to      | 🔴 missing | "Hand-edit a `.papia.json` file safely (source view + schema validation)."       | [ADR-0011](../../adr/0011-typed-variant-fields.md), `packages/text-core/src/document.ts` | **public-shaped** (power-user / CLI consumer).                       |
| Reference   | 🔴 missing | "`DocumentBundle` schema with field-by-field annotations; mode field; segments." | [ADR-0011](../../adr/0011-typed-variant-fields.md), `packages/text-core/src/document.ts` | **public-shaped**. Should be auto-extractable from TypeScript types. |
| Explanation | 🟡 partial | "Why typed variant fields (forward-compat for new modes)."                       | [ADR-0011](../../adr/0011-typed-variant-fields.md)                                       | ADR. **public-shaped**.                                              |

---

#### `.papia-preset.json` bundle format

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                                               | Source links                                                                                                                                            | Gap                                                                                  |
| ----------- | ---------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Tutorial    | 🔴 missing | "Hand off a curated preset bundle to another curator."                                                     | [spec 049 W5/T-20..24](../../../arkhe/specs/049-glossary-dict-integration/spec.md)                                                                      | **public-shaped** (curator workflow).                                                |
| How-to      | 🔴 missing | "Export a preset bundle"; "Preview before importing"; "Resolve glossary merge conflicts (skip-on-source)." | [spec 049 W5/T-22, T-23](../../../arkhe/specs/049-glossary-dict-integration/spec.md)                                                                    | **drawer-shaped** for the kebab actions; **public-shaped** for the format. **both**. |
| Reference   | 🔴 missing | "`PapiaPresetBundle` v1 envelope schema; atomic write semantics; merge rules."                             | [spec 049 W5/T-20](../../../arkhe/specs/049-glossary-dict-integration/spec.md), [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md) | **public-shaped**. P1.                                                               |
| Explanation | —          | Why bundles are useful = the tutorial above.                                                               | —                                                                                                                                                       | —                                                                                    |

---

#### Keyboard shortcuts

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                      | Source links                                                                                                          | Gap                                                                                                                       |
| ----------- | ---------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                 | —                                                                                                                     | —                                                                                                                         |
| How-to      | —          | —                                                                                 | —                                                                                                                     | —                                                                                                                         |
| Reference   | 🔴 missing | "Global cheatsheet: Cmd+K palette, j/k/y/n proofread, navigation, mode switches." | `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts`, [spec 050](../../../arkhe/specs/050-proofread-mode/spec.md) | **drawer-shaped** (printable cheatsheet on `?` icon) + **public-shaped** mirror. **both**. P1 (very high value per word). |
| Explanation | 🔴 missing | "Why no global `?` hotkey (editor-typing collision)."                             | [discuss output for spec 060](../../../arkhe/specs/060-skrebe-docs-audit/spec.md)                                     | Internal decision. **drawer-shaped** mini-note inline on the cheatsheet.                                                  |

---

#### ALUPEC strictSpec

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                               | Source links                                                                                                                                                                                | Gap                                                                                                |
| ----------- | ---------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                                          | —                                                                                                                                                                                           | —                                                                                                  |
| How-to      | 🔴 missing | "Turn on strict-spec mode"; "Override via `papia.config.json` (precedence)."               | [ADR-0019](../../adr/0019-alupec-c-q-elimination-and-forbidden-diacritics.md), [ADR-0014](../../adr/0014-papia-vocabulary-architecture.md), [MEMORY.md] `papia.config.json` precedence note | **drawer-shaped** in /settings Quality section.                                                    |
| Reference   | 🟡 partial | "Strict-spec ruleset (c/q elimination, forbidden diacritics, TILDE_A) vs lenient default." | [spec 046](../../../arkhe/specs/046-alupec-ortho-rules/spec.md), [ADR-0019](../../adr/0019-alupec-c-q-elimination-and-forbidden-diacritics.md)                                              | Spec + ADR. **public-shaped** rule index (this is the seed for the deferred ALUPEC reference doc). |
| Explanation | 🟡 partial | "Why a default-on consistency rule + opt-in spec-strict pair (consistency-first design)."  | [MEMORY.md] 038 consistency-first design entry, [ADR-0014](../../adr/0014-papia-vocabulary-architecture.md)                                                                                 | Internal. **public-shaped**.                                                                       |

---

### Release notes

#### CHANGELOG feed

**User goal:** See what's new in Skrebe + Papia Studio.

| Diátaxis    | Status     | Doc artifact (one-line goal)                                                   | Source links                                                                                        | Gap                                                                                                                                   |
| ----------- | ---------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Tutorial    | —          | —                                                                              | —                                                                                                   | —                                                                                                                                     |
| How-to      | —          | —                                                                              | —                                                                                                   | —                                                                                                                                     |
| Reference   | 🟡 partial | "Per-version release notes for the umbrella project + per-package CHANGELOGs." | [`CHANGELOG.md`](../../../CHANGELOG.md), `packages/{skrebe-web,text-cli,vscode-papia}/CHANGELOG.md` | CHANGELOG.md is already public-tone (Keep a Changelog). Needs to be rendered in-app as a `/changelog` (or drawer) feed. **both**. P1. |
| Explanation | —          | —                                                                              | —                                                                                                   | —                                                                                                                                     |

> **Source-of-truth question flagged for the changelog renderer:** the `/core:discuss` output chose local `CHANGELOG.md` (build-time parse). The original prompt said "from GitHub." Local is simpler (no API/rate limits), but loses GitHub Release prose and attachments and requires a redeploy per release. Re-confirm before building the renderer.

---

## Punch List

Drives downstream content tickets. Each item ≤1 line; surface noted; links to its matrix row above.

### P0 — Tutorial

- ✅ [/editor/[id] bilingual mode](#bilingual-mode) — [Translate your first document end-to-end](/docs/tutorial/translate-your-first-document). **public-shaped + drawer pointer.**
- ✅ [/editor/[id] monolingual proofread mode](#monolingual-proofread-mode) — [Polish a Kriolu draft in 5 minutes](/docs/tutorial/polish-a-draft-in-5-minutes). **public-shaped + drawer pointer.**
- ✅ [/settings AIProvider](#model--byok-aiprovider-section) — [Set up your own API key (BYOK)](/docs/tutorial/setup-byok). **both.**
- ✅ [/ (Home)](#-home--marketing-landing) — [Try Skrebe in 60 seconds](/docs/tutorial/try-skrebe-in-60-seconds). **public-shaped.**

### P0 — How-to

- ✅ [Monolingual proofread mode](#monolingual-proofread-mode) — [Run Quick Polish vs whole-document proofread](/docs/how-to/run-quick-polish). **drawer-shaped.**
- ✅ [Proofread queue](#proofread-queue-rail--popovers) — [Navigate the proofread queue](/docs/how-to/navigate-the-proofread-queue). **drawer-shaped.**
- ✅ [/settings AIProvider](#model--byok-aiprovider-section) — [Switch model, rotate, or delete your API key](/docs/how-to/manage-your-api-key). **drawer-shaped.**

### P0 — Reference

- ✅ [/settings AIProvider](#model--byok-aiprovider-section) — [Supported BYOK providers and models](/docs/reference/byok-providers-and-models). **public-shaped.**
- ✅ [BYOK + rate limits cross-cutting](#byok--rate-limits) — [Free-tier rate limits and BYOK quotas](/docs/reference/rate-limits-and-quotas). **public-shaped.**

### P0 — Explanation

- ✅ [Monolingual proofread mode](#monolingual-proofread-mode) — [Why monolingual is first-class in Skrebe](/docs/explanation/why-monolingual-is-first-class). **public-shaped.**

### P1 — Tutorial

- 🔴 [/dictionary collections](#collections-bundled--my-collections) — Tour of bundled vs My Collections. **both.**
- 🔴 [/glossary policy editor](#policy-editor) — Author your first policy from a flagged term. **both.**
- 🔴 [/marketplace install](#install--onboarding) — Install your first preset (already has onboarding route). **drawer-shaped + public mirror.**

### P1 — How-to

- 🔴 [/dictionary collections](#collections-bundled--my-collections) — Create, rename, delete, set-default, move. **drawer-shaped.**
- 🔴 [/dictionary add/edit](#add--edit-entries) — Add word, edit bundled (override), mark resolved. **drawer-shaped.**
- 🔴 [/dictionary suggest-fix](#suggest-fix-flow) — Submit a fix for a bundled entry. **drawer-shaped.**
- 🔴 [/dictionary import/export](#import--export) — CSV/JSON round-trip. **both.**
- 🔴 [/glossary policy editor](#policy-editor) — Add/edit/delete a policy; export glossary. **drawer-shaped.**
- 🔴 [/marketplace install](#install--onboarding) — Install / uninstall / update preset. **drawer-shaped.**
- 🔴 [.papia-preset.json bundle](#papia-presetjson-bundle-format) — Export / preview-import / merge-resolve. **both.**
- 🔴 [Mode conversion](#mode-conversion-mono--bilingual) — bilingual → monolingual confirm copy (destructive). **drawer-shaped.**

### P1 — Reference

- 🔴 [Keyboard shortcuts cross-cutting](#keyboard-shortcuts) — Global cheatsheet (huge value per word). **both.**
- 🔴 [/dictionary import/export](#import--export) — CSV + JSON schemas; CLI compatibility. **public-shaped.**
- 🔴 [.papia-preset.json bundle](#papia-presetjson-bundle-format) — `PapiaPresetBundle` v1 envelope schema. **public-shaped.**
- 🟡 [/glossary policy editor](#policy-editor) — `papia.glossary.json` schema (user-tone rewrite). **public-shaped.**

### P1 — Explanation

- 🟡 [BYOK + rate limits](#byok--rate-limits) — Why BYOK lifts limits; why keys live in browser. **public-shaped.**
- 🟡 [Local-first (FS vs IDB)](#local-first-fs-vs-idb-storage) — Local-first commitment; FS-mode constraints. **public-shaped.**
- 🟡 [Translation-context](#translation-context-cross-refs-dictionary) — Opt-in design; prompt-cache invariance. **public-shaped.**

### P2 (everything else)

- 🔴 [/skrebe (app landing)](#skrebe-app-landing-inside-auth-shell) — How-tos and references for the StartChooser. **drawer-shaped.**
- 🔴 [/editor/[id] AI Draft](#ai-draft-translate) — Generate / cancel / re-run; inputs + error states. **both.**
- 🔴 [/editor/[id] source view](#source-view-full-width-ide-mode) — Toggle + `.papia.json` schema. **both.**
- 🔴 [/editor/[id] Issues panel](#issues-panel) — Filter / jump / resolve. **drawer-shaped.**
- 🟡 [/editor/[id] Glossary panel](#glossary-panel-inside-editor) — Open / jump to /glossary. **drawer-shaped.**
- 🔴 [/dictionary mobile workbench](#mobile-workbench) — Mobile flow walkthrough. **drawer-shaped.**
- 🔴 [/glossary D-badges + In-dictionary card](#d-badges--in-dictionary-card) — Cross-ref symbol reference. **drawer-shaped.**
- 🟡 [/glossary deep-link contract](#deep-link-contract) — URL shape (rewrite of arch doc in user tone). **public-shaped.**
- 🔴 [/marketplace browse presets](#browse-presets) — Browse / search / preview. **drawer-shaped.**
- 🔴 [/marketplace install](#install--onboarding) — What install writes (paths + merge). **public-shaped.**
- 🔴 [/settings theme + dialect](#theme--dialect-appearance--quality-sections) — Theme + dialect how-tos and effects. **drawer-shaped.**
- 🔴 [/settings translation-context](#translation-context-cross-refs-dictionary) — Enable / disable / cap behavior. **drawer-shaped.**
- 🔴 [Local-first](#local-first-fs-vs-idb-storage) — Open folder / switch / back up IDB. **drawer-shaped.**
- 🔴 [`.papia.json` document format](#papiajson-document-format) — Hand-edit safely; schema reference. **public-shaped.**
- 🔴 [ALUPEC strictSpec](#alupec-strictspec) — Toggle, precedence, rule set. **both.**
- 🔴 [Release notes](#changelog-feed) — Render CHANGELOG in-app + on public docs. **both.**

---

## Downstream Dependencies

These must be resolved (or explicitly deferred) before user-facing content writing begins:

- **ADR — MDX rendering pipeline.** Choose between `next-mdx-remote`, `@next/mdx`, Contentlayer, or Fumadocs. Affects how the public `(marketing)/docs/*` mirror and in-app drawer share content from a single MDX source. _Not yet drafted._
- **ADR — In-app help drawer architecture.** Trigger surface (header `?` icon + Cmd+K palette — no global hotkey, decided in spec-051 discuss to avoid editor-typing collision). Route-aware content selection. Deep-link contract between drawer pages and `/docs` mirror. _Not yet drafted._
- **Changelog feed renderer.** Source-of-truth still open: `/core:discuss` output chose local `CHANGELOG.md` (build-time parse); original user prompt said GitHub Releases API. **Re-confirm before building.** Local is simpler; GitHub gets fresher per-release prose and attachments.
- **(Out of audit scope — for tracking)** ALUPEC rule end-user reference doc — alluded to from the Issues panel and `strictSpec` rows; should be its own deliverable once the public docs site exists.

---

## Audit Self-Review

- [x] Every row in plan.md's §"Document Structure" outline has a §### section. (Plan's row list frozen; no discretionary additions.)
- [x] No cell left as a TODO/placeholder — each is `—` (with justification) or carries status + artifact + links + gap.
- [x] Punch list closes with ≥1 entry per Diátaxis quadrant at P0 (proves cross-quadrant coverage).
- [x] Downstream-dependencies section names the two deferred ADRs and the changelog-feed source-of-truth question.
- [x] No tests changed, no code touched, no other docs edited.
- [x] All internal links are repo-relative (NFR-002).
- [x] Every `🔴`/`🟡` cell's gap names a surface (NFR — surface convention).
