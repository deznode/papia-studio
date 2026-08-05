---
title: Skrebe UX/UI Review — Pre-Public-Release
date: 2026-08-04
status: Open — handoff to UX/UI
audience: UX/UI, Product, Engineering
---

# Skrebe UX/UI Review — Pre-Public-Release

**Date:** 2026-08-04
**Target:** `http://localhost:3001` on `feat/064-lexicon-build-pipeline` (`49da97b`)
**Scope:** `/skrebe`, `/editor/[id]` (monolingual), `/glossary`, `/dictionary`
**Viewports:** 1440×900, 375×812; light and dark
**Method:** Live browser walkthrough (Playwright CLI), scripted DOM audits for contrast / accessible names / landmarks, and source verification of every finding. Each item below carries a `file:line` or a screenshot.

Related: [`launch-readiness-audit-2026-07-29.md`](launch-readiness-audit-2026-07-29.md) (prior pass, product-level), [`design-system.md`](design-system.md).

---

## 1. TL;DR

The Skrebe core loop works. Creating a draft, writing Kriolu, running the linter, and getting a flagged issue all function end-to-end with zero console errors. The dictionary workbench is genuinely well-designed — dense, keyboard-driven, with a letter-jump rail and visible shortcut hints. Mobile is real, not an afterthought: the Issues panel becomes a proper bottom sheet and the tab bar carries text labels.

Three things should be fixed before the announcement, and none is deep engineering:

1. **`[GLOSS LEAKAGE]` debug markers are visible in the default `/dictionary` browse list** — 4 of the first 15 rows on screen. The predicate to hide them (`confidence === 0`) already exists in the code and is used for badging.
2. **The linter does not flag `e` used as "and" out of the box** — and the toggle that would enable it flags the copula `e` ("is") too, so it cannot simply be switched on. Rule work, not a config change. See §2 for measured behavior. _(This one will not make the announcement; the demo script has to route around it.)_
3. **The empty-state copy states a constraint the product does not enforce** — it tells users a draft's mode is permanent, while the header ships an interactive mode converter.

Beyond launch, the largest structural problem is **two divergent navigation systems** — the editor and the rest of the app do not agree on what the app contains. Accessibility has a consistent, fixable shape: one color token and one font-size floor account for most of the 89 contrast failures, and adding `lang="kea"` to Kriolu content is a one-line change with outsized meaning for a language-preservation product.

**Counts:** 3 launch blockers · 7 IA/interaction · 9 accessibility · 9 polish · 2 feature gaps.

---

## 2. P0 — Fix before announcing

### P0-1 · `[GLOSS LEAKAGE]` renders in the public dictionary

`/dictionary` → Browse, default view, no filters applied. Visible on first paint:

| Entry      | Gloss shown to the user |
| ---------- | ----------------------- |
| `abajour`  | `[GLOSS LEAKAGE] Kitc…` |
| `abandona` | `[GLOSS LEAKAGE] [OC…`  |
| `abastesi` | `[GLOSS LEAKAGE] Step`  |
| `abonu`    | `[GLOSS LEAKAGE] [OC…`  |

The workbench header advertises the problem itself: **"2,441 clean · 755 need review."**

- 755 entries in `packages/text-core/src/alupec/alupec-wordlist.json` contain the marker (verified by count).
- All 755 carry `confidence: 0`. That predicate is already read in `DictionaryList.tsx:323` and `EntryDetail.tsx:274` — but only to _badge_ the row, never to _exclude_ it.
- The glosses are **row-misaligned, i.e. factually wrong**, not merely marker-prefixed (`abajour` is a lampshade, not a kitchen). So the fix is to **hide** the entries, never to strip the marker.

The 2026-07-29 audit recorded P0-3 as "accepted — community-contribution work." The Skrebe announcement plan re-elevated it to a hard gate, and this review agrees: a first-time visitor sees `[GLOSS LEAKAGE]` above the fold on the dictionary page.

**Ask:** default the Browse list to `confidence !== 0`, with the existing "Needs review (755)" flag filter as the opt-in to see them. Spec 064 is the real fix for the data; this is the presentation gate.

### P0-2 · The emblematic ALUPEC error is not flagged by default

Typed into a fresh monolingual draft:

> Nha mai ta kumpra pon na merkadu. El **e** un mudjer ku txeu forsa **e** amor.

The second `e` is "and" — which ALUPEC never spells `e` (that is the copula "is"). It should be `ku` for noun-phrase conjunction. **The linter did not flag it.** It returned exactly one finding, on `familia`.

- `AND_COPULA_RULE` and `AND_NP_NUDGE_RULE` are registered **only** when `strictSpec` is true — `packages/text-core/src/alupec/linter.ts:364-366`.
- `strictSpec` defaults to `false` — `packages/skrebe-web/src/lib/settings/defaults.ts:10`.
- The toggle lives in Settings → Advanced (`components/Settings/LintingSection.tsx:36`), which a first-time user will not find.

**Correction (verified 2026-08-04, after first publication).** The obvious fix — turn `strictSpec` on by default — does not work. `AND_COPULA_RULE` matches **every** standalone `e` token; its own doc comment states it fires "regardless of surrounding context" (`function-words.ts:233-259`). Run against the built linter:

| Input                                                  | `strictSpec: false` | `strictSpec: true` | Correct?           |
| ------------------------------------------------------ | ------------------- | ------------------ | ------------------ |
| `El e un mudjer.` — copula, correct Kriolu             | 0                   | ⚠️ 1 warning       | **false positive** |
| `Forsa e amor.` — NP coordination, error               | 0                   | 1 warning          | true positive      |
| `Maria e Djon ba merkadu.` — NP coordination, error    | 0                   | 1 warning          | true positive      |
| `N ba merkadu i N odja nha mai.` — correct clausal `i` | 0                   | 0                  | correct            |

Since `e` is the copula "is" — the most frequent function word in the language — enabling the rule as-is would flood correct documents with warnings. **The disambiguation has to be built before the default can move.**

A second gap the same test exposed: `AND_CONSISTENCY_RULE` (the one that _is_ on by default) fires only when at least two of `{i, e, y}` appear with the minority at ≥2 occurrences. A writer with consistent Portuguese interference uses `e` every time — one variant, rule returns empty. **Consistency-first is silent on consistent error.**

**Ask:** treat this as rule work, not a settings default. Add syntactic disambiguation — subject pronoun before or determiner after signals the copula; bare nouns either side signal NP coordination. Prefer false negatives: silence on ambiguous `e` beats crying wolf on `El e un mudjer`. Until then the demo script must avoid `e`-as-"and".

**Do not** ship this as an autofix or as a `prefer` glossary policy — `prefer` is token-level and autofixable (spec 056), so an `e`→`ku` policy would rewrite the copula.

### P0-3 · Empty-state copy contradicts shipped behavior

`/skrebe` empty state reads:

> "Pick how you want to begin. **A draft keeps its kind — you can't switch between the two later.**"
> — `src/components/Home.tsx:230`

But in the editor header, the mode chip is an interactive dropdown that converts between monolingual and bilingual — `src/components/Header.tsx:744` renders `<ModeChip mode={mode} onConvertMode={onConvertMode} />`, and `ModeConvertMenu` performs the conversion.

The copy is true **only in FS (folder) mode**, where `onConvertMode` is omitted per ADR-0023. In IDB mode — the default, and what every new user gets — it is false.

**Ask:** rewrite to something mode-aware, e.g. _"Pick how you want to begin. You can convert later, though switching to Kriolu-only drops the English source."_

---

## 3. P1 — Information architecture & interaction

### P1-1 · Two different navigation systems

The app ships two independent nav registries that disagree on what the product contains:

|         | `src/lib/nav-items.ts` (AppHeader)                    | `src/lib/sidebar-nav-items.tsx` (editor)                        |
| ------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| Used on | `/skrebe`, `/dictionary`, `/glossary`                 | `/editor/[id]`                                                  |
| Layout  | top bar                                               | left sidebar                                                    |
| Items   | Skrebe · Papia · Dictionary · **Glossary** · **Docs** | New Document · Dashboard · Papia · Dictionary · **Marketplace** |
| Icons   | `lucide-react`                                        | hand-rolled inline `<svg>`                                      |

Consequences: **Glossary and Docs are unreachable from inside the editor.** **Marketplace exists only inside the editor** — and it has one preset. The same concepts (Dictionary, Papia) render with two different icon sets. "Skrebe" becomes "Dashboard" with no explanation.

**Ask:** one nav registry, one icon set, one label vocabulary. This is the single highest-leverage IA fix in the review.

### P1-2 · Issue text is truncated with no way to read it

The one finding the linter returned rendered as:

> ⚠ Consider 'lh' instead of 'li/ly' for /ʎ/ sou**…**
> Digraph Lh

`src/components/IssueRow.tsx:114` and `:117` apply `truncate` to both lines with **no `title` attribute**, no expand-on-hover, and no detail view on desktop. The advice is unreadable and unrecoverable. Mobile shows a chevron for expansion; desktop does not — the inconsistency runs the wrong way.

### P1-3 · Findings name the rule, not the fix

`digraphs.ts:126` — `"Consider 'lh' instead of 'li/ly' for /ʎ/ sound in ALUPEC"`. The user has to derive `familia → familha` themselves. The rule's own source comment already knows the answer (`digraphs.ts:117`: _"familia → familha"_), and the rule ships with **no autofix** (`// No autofix - requires word list validation in linter`).

**Ask:** show the concrete correction in the finding, and where the wordlist can confirm the target form, offer a one-click fix.

### P1-4 · "Check my Kriolu" gives almost no feedback

Clicking it produced: a small `1` badge on the button, a `1` badge on an unlabeled icon in the right rail, and a squiggly underline in the text. **No panel opened.** A first-time user has no reason to know a panel exists, or that the numeral is clickable. The product's core differentiator is one click away and invisible.

**Ask:** auto-open the Issues panel on the first check of a session (or on any run that returns findings).

### P1-5 · Desktop hides what mobile shows

The desktop right rail is seven unlabeled, uniform-weight icons (Proofread, Issues, History, Review Log, Glossary, Dictionary, Translation Memory) — discoverable only by hover. The mobile tab bar shows the same functions **with text labels**. Desktop is where the complex work happens and it offers less orientation.

### P1-6 · The paid feature outranks the free one

On mobile, the header's single primary blue CTA is **Proofread** (LLM, metered — 5 req/hr anonymous). **Check my Kriolu** — free, local, deterministic, instant — is in the `⋮` overflow. On desktop, `Proofread` and `Export Markdown` are _both_ filled primary blue while `Check my Kriolu` is a quiet outline button. Two competing primaries, and neither is the action the product is about.

### P1-7 · Glossary ships empty, twice

`/glossary` with no entries renders **two simultaneous empty states** with **three competing CTAs**:

- Left pane: "No glossary policies yet — Add one from a dictionary entry, or click **New policy** above."
- Right pane: "Your glossary is empty… **[Create your first policy]**"
- Top bar: **[+ New policy]**

Plus a disabled **Export** button with no explanation of why it's disabled. The page reads as unfinished.

---

## 4. P2 — Accessibility (WCAG 2.1 AA)

### A11Y-1 · Kriolu content is marked as English — **3.1.2 Language of Parts (AA)**

`<html lang="en">` and no `lang` on any Kriolu region. Every word of Kriolu — the entire point of the product — is announced by screen readers with English pronunciation rules. The Kriolu editor pane, dictionary headwords, and glossary targets should carry `lang="kea"`.

This is a one-line change per surface, and for a language-preservation tool it is the accessibility fix with the most meaning behind it.

### A11Y-2 · No skip link — **2.4.1 Bypass Blocks (A)**

Zero in-page skip anchors. A keyboard user reaching the editor must tab past the entire sidebar (nav, draft search, draft list, sign-in, theme, settings, collapse) and the full toolbar before landing in the writing surface — on every page load.

### A11Y-3 · 34% of visible text fails contrast — **1.4.3 (AA)**

Scripted audit on `/dictionary`: **89 of 260 rendered text nodes fail** their required ratio. Identical count in light and dark mode, so this is not a theme bug — it is a token bug.

| Sample                                              | Ratio | Required | Size      |
| --------------------------------------------------- | ----- | -------- | --------- |
| `Datasets` / `My Collections` / `Flags`             | 3.78  | 4.5      | 10px      |
| `Peace Corps`, `3,196`                              | 3.99  | 4.5      | 11–12.5px |
| `Bu ta papia. Nu ta skrebe.` (tagline)              | 4.18  | 4.5      | 12.5px    |
| `1 of 1 issues`, `Digraph Lh`, `Markdown`, `ALUPEC` | 3.95  | 4.5      | 9–11px    |
| `F8`, `Barlavento`, badge counts                    | 3.62  | 4.5      | 9–10px    |

Root cause is concentrated: `--foreground-faint` — `oklch(0.6 0 0)` light (`globals.css:24`), `oklch(0.556 0 0)` dark (`globals.css:88`) — applied at 9–11px. Darkening `--foreground-faint` to roughly `oklch(0.52)` light and lightening to `oklch(0.66)` dark clears most of the list in one edit.

### A11Y-4 · Micro-type floor

Related but distinct from contrast: the app renders text at **9px and 10px** in production chrome (`F8`, badge counts, `Markdown`/`ALUPEC` status pills, section eyebrows). The announcement targets Cape Verdean diaspora communities on Facebook and WhatsApp — an audience skewing older, often on phones. **Recommend a 11px floor** for any text a user is expected to read, with 12px preferred.

### A11Y-5 · Seven unlabeled controls — **4.1.2 (A) / 3.3.2 (A)**

DOM audit of the editor found 7 of 70 interactive elements with no accessible name:

- The **Issues severity filter** — 4 visually-hidden radios (`all` / `error` / `warning` / `info`) with no names and no group label.
- **Document title input** — `placeholder="Untitled Document"` only (`Header.tsx:741`).
- **Sidebar draft search** — `placeholder="Find translation…"` only.
- **Dictionary panel search** — `placeholder="Search my words…"` only.

Plus, on `/skrebe`, the document search input is a bare `<input>` with only `placeholder="Search documents…"` (`Home.tsx:357-362`) and an adjacent decorative `<svg>` with no `aria-hidden`.

Placeholders are not labels: they vanish on input, and are inconsistently exposed to assistive tech.

### A11Y-6 · Dialect toggle has no state or group name — **4.1.2 (A)**

`Sotavento` / `Barlavento` are two plain `<button>`s in a `<div>` (`Header.tsx:755-768` desktop, `:386-404` mobile overflow). Active state is conveyed by `className` only — no `aria-pressed`, no `role="radiogroup"`, no group label. A screen-reader user cannot tell which dialect is selected, or that the two are related.

### A11Y-7 · Heading structure — **1.3.1 (A)**

- Editor: `H1: "Papia Studio"` → `H3: "Drafts"`. H2 skipped, and the H1 is the **brand inside a sidebar button** — the document being edited has no heading at all.
- `/glossary`: **no `<h1>`**, only an `H3` ("Your glossary is empty").
- `/skrebe`: correct (`H1 Skrebe` → `H2 My Drafts` → `H3 Start a document`).

### A11Y-8 · 19 of 45 SVGs are exposed to assistive tech

Decorative icons in the editor lack `aria-hidden="true"` and have no accessible name, so they announce as unnamed graphics.

### A11Y-9 · Every document has the same page title

`/editor/[id]` sets `<title>Papia Studio</title>` regardless of which document is open. Two documents in two tabs are indistinguishable, and Next's route announcer says "Papia Studio" on every navigation instead of the document name. Should be `<document title> — Skrebe`.

**Also:** `F8` is bound to "next issue" (shown in the Issues panel footer). It is undiscoverable and collides with macOS system defaults on many keyboards.

---

## 5. P3 — Visual & polish

| #   | Finding                                                                                                                                                                                                   | Evidence              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| V-1 | **Tooltip renders over panel content.** Hovering the Issues rail icon paints the "Issues ⌘⇧M" tooltip on top of the issue row text.                                                                       | `04-issues-panel.png` |
| V-2 | **Large dead space at 1440.** The editor canvas is a ~735px card in a 1440px viewport with ~200px of empty gutter each side; `/glossary` empty renders ~900px of blank table.                             | `02`, `07`            |
| V-3 | **Mode chip reads as a passive badge.** `MONOLINGUAL ▾` uses uppercase micro-label styling identical to non-interactive chips, but it opens the mode converter. Weak affordance for a destructive action. | `Header.tsx:744`      |
| V-4 | **Wrong copy in monolingual context.** The editor sidebar search says "Find translation…" in a Kriolu-only draft, which has no translation.                                                               | `06`                  |
| V-5 | **Phantom badge on a new document.** A brand-new empty draft shows a `1` badge on Review Log before the user has done anything.                                                                           | `02`                  |
| V-6 | **Mobile sheet footer clipped.** At 375×812 the Issues bottom sheet's "1 of 1 issues" footer is cut off at the viewport edge.                                                                             | `05`                  |
| V-7 | **Mobile sheet has no close button.** Dismissal is drag-handle / Escape only; the desktop panel has an explicit ✕.                                                                                        | `05`                  |
| V-8 | **Unexplained disabled letters.** The dictionary letter rail greys out C, H, Q, W. This is _correct_ — they aren't in ALUPEC — but it reads as broken. Add a tooltip.                                     | `08`                  |
| V-9 | **Extreme type-scale jump.** Dictionary detail headword is ~40px against 13px list rows with nothing between.                                                                                             | `08`                  |

---

## 6. Feature gaps

### G-1 · No seeded starter glossary

A new user's glossary is empty, and building the first policy requires knowing ALUPEC normative rules well enough to author one. The project already knows the canonical rules and documents them (`e` vs `y`/`ku`, `mas` vs `ma`, `ch`→`tx`, `j`→`dj`). Shipping 5–10 default policies would demonstrate the feature's value on first open instead of asking the user to imagine it — and would partly compensate for P0-2.

### G-2 · No first-run orientation

A new draft opens to a blank canvas and the placeholder "Start writing in Kriolu…". There is no sample document, no tour, and no explanation of what the seven rail icons do. Everything the product is good at — the linter, the glossary, proofread proposals, the dictionary — requires the user to already know it exists.

**Ask:** a "Try a sample" entry alongside the two ChoiceCards on `/skrebe`, opening a pre-filled draft that already has findings to click.

---

## 7. Recommended sequence

**Before the announcement** (presentation-level, ~1–2 days)

1. P0-1 — default-hide `confidence === 0` in dictionary Browse.
2. P0-3 — fix the mode-permanence copy.
3. P0-2 — decide the `AND_COPULA_RULE` default (Product call).
4. A11Y-1 — `lang="kea"` on Kriolu regions.
5. A11Y-3 — retune `--foreground-faint` in both themes.
6. P1-2 — add `title` to truncated issue rows.

**Next sprint** (structural)

7. P1-1 — unify the two nav registries.
8. P1-4 + P1-5 — auto-open Issues on first check; label the desktop rail.
9. A11Y-2, A11Y-5, A11Y-6, A11Y-9 — skip link, accessible names, toggle semantics, page titles.
10. G-1 — seed starter glossary policies.

**Backlog**

11. P1-3 (fix-in-message + autofix), P1-6 (CTA hierarchy), P1-7 (glossary empty state), A11Y-4 (type floor), all of §5.

---

## 8. What's working

Worth stating plainly, because the list above is one-sided:

- **Zero console errors** across every route and interaction tested.
- **The dictionary workbench** is the strongest surface in the app — faceted sidebar, letter-jump rail, visible keyboard hints, inline editing, clean pagination.
- **Mobile is designed, not degraded** — the Issues panel becomes a real bottom sheet with snap points, and the tab bar carries labels desktop doesn't.
- **No horizontal overflow at 375px** on any route tested.
- **Focus indicators are present** on all 27 focusable controls sampled in the editor.
- **The core loop works end to end** — create → write → check → flagged finding, first try.
- **Copy voice is good.** "Write and polish Kriolu directly. One pane, with proofread review. No English source." is clear, concrete, and free of jargon.

---

## Appendix — Screenshots

All under `.playwright-cli/` (gitignored):

| File                       | Surface                                     |
| -------------------------- | ------------------------------------------- |
| `01-skrebe-empty-1440.png` | `/skrebe` empty state                       |
| `02-editor-mono-1440.png`  | Monolingual editor, empty                   |
| `03-editor-checked.png`    | After "Check my Kriolu"                     |
| `04-issues-panel.png`      | Issues panel — truncation + tooltip overlap |
| `05-editor-375.png`        | Mobile bottom sheet                         |
| `06-editor-375-base.png`   | Mobile editor + tab bar                     |
| `07-glossary-1440.png`     | `/glossary` double empty state              |
| `08-dictionary-1440.png`   | `/dictionary` — `[GLOSS LEAKAGE]` visible   |
| `09-dictionary-dark.png`   | `/dictionary` dark mode                     |
