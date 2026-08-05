# Skrebe UX Findings — User Stories

**Source:** [`docs/skrebe/10-product/skrebe-ux-review-2026-08-04.md`](../../../docs/skrebe/10-product/skrebe-ux-review-2026-08-04.md)
**Generated:** 2026-08-04 · `/roadmap:pm stories`
**Stories:** UX-001 to UX-018
**Prioritization:** [`2026-08-04-priorities.md`](./2026-08-04-priorities.md)

Story IDs carry the review's finding ID (`P0-1`, `A11Y-3`, `V-4`) so tickets, the report and the
shared artifact stay traceable to each other.

---

## Context

A pre-release UX/UI pass over `/skrebe`, `/editor/[id]`, `/glossary` and `/dictionary`, driven live
in a browser at 1440×900 and 375×812 in both themes, with every finding verified against source.
30 findings: 3 launch blockers, 7 IA/interaction, 9 accessibility, 9 polish, 2 feature gaps.

The findings cluster into six epics. Nothing here is new feature scope — it is finishing what is
already built.

---

## Scope Assessment

**User Value.** Two personas are affected differently. The **Kriolu Translator** (primary,
returning, keyboard-native) is blocked mainly by discoverability and the linter's default posture —
they lose the tool's core value without knowing it. The **Diaspora First-Timer** (new; arrives from
a Facebook/WhatsApp link on a phone; the announcement plan's actual target) is blocked by trust
signals: `[GLOSS LEAKAGE]` in the dictionary reads as "this is broken," and copy that states a false
constraint reads as "this is careless."

**Project Fit.** Directly serves the Skrebe announcement plan's two named gates and the 2026-07-29
launch audit's still-open P0-3. Fits the current phase.

**Dependencies.** All three blockers are self-contained. `confidence === 0` already exists as a
predicate; `strictSpec` already exists as a flag; the copy is one string. Spec 064 (lexicon build
pipeline) is the real fix for the dictionary _data_, but UX-001 is a presentation gate that does not
wait on it. Nav unification (UX-011) touches two files plus every consumer of both.

**Effort.** S for the launch gate (~1–2 days). M for nav unification and accessibility conformance.
L only if UX-006 turns into a linguistic review rather than a flag flip.

**Risks.**

1. **UX-006 is a product decision disguised as a task.** Flipping `AND_COPULA_RULE` on by default
   reverses a deliberate consistency-first call (spec 038). If it false-positives on legitimate
   copula `e`, the demo gets _worse_, not better. Needs a corpus check before shipping.
2. **UX-011 is scope-creepy.** "One registry" quietly means deciding whether Marketplace (1 preset)
   and Docs belong in the product at all.

**Recommendation:** **Build now** — Epics A, B, E. **Next sprint** — C, D, F. **Defer** — G.

---

## Personas

| Tag   | Persona                                                                   | Relevance to these findings                             |
| ----- | ------------------------------------------------------------------------- | ------------------------------------------------------- |
| `[T]` | **Kriolu Translator** — bilingual EN/KEA, returning, keyboard-native      | Discoverability, linter defaults, panel affordances     |
| `[F]` | **Diaspora First-Timer** — arrives from a social link, mobile, no context | Trust signals, copy accuracy, contrast, first-run       |
| `[C]` | **Curator** — maintains dictionary collections and glossary policies      | Dictionary filtering, glossary seeding and empty states |
| `[A]` | **Assistive-tech user** — screen reader or keyboard-only                  | All of Epic E, plus `lang="kea"`                        |

`[T]` and `[C]` are drawn from `.arkhe/roadmap/project.md`. `[F]` is grounded in the launch
announcement plan (YouTube → Facebook/WhatsApp diaspora groups → LinkedIn). `[A]` is implied by the
product's WCAG posture.

---

# Must Have — ships before the announcement

## Epic A — Launch Gate

### UX-001 · Hide unreviewed dictionary entries by default

**Finding:** `P0-1` · **Effort:** S · **Depends on:** none

> **As a** first-time visitor `[F]`
> **I want** the dictionary to show only entries someone has verified
> **So that** I trust the tool enough to keep using it

**Acceptance Criteria**

- **Given** `/dictionary` in default Browse with no filters, **When** the list renders, **Then** no entry with `confidence === 0` appears
- **Given** the "Needs review" flag filter, **When** I check it, **Then** the 755 entries appear, marker and all
- **Given** the header progress bar, **When** entries are hidden, **Then** it still reports true totals (2,441 clean · 755 need review) — hiding is a view filter, not a data change
- **Given** a curator `[C]` with a deep link to a hidden entry, **When** they open it, **Then** it resolves and shows the review badge rather than 404-ing

**Edge cases**

- Must not fight the existing `reviewedAt` overlay (ADR-0011 virtual flags) — an entry a curator has
  resolved must reappear in Browse.
- Pagination counts and the letter-jump rail must reflect the filtered set, not the raw set.

**Notes.** The glosses are row-misaligned, i.e. factually wrong (`abajour` is a lampshade, not a
kitchen) — so hide the entries, never strip the marker. `DictionaryList.tsx:323` and
`EntryDetail.tsx:274` already read the predicate for badging.

---

### UX-002 · Tell the truth about draft modes

**Finding:** `P0-3` · **Effort:** S · **Depends on:** none

> **As a** first-time visitor `[F]`
> **I want** the start screen to describe what the product actually does
> **So that** I don't avoid a choice I could have reversed

**Acceptance Criteria**

- **Given** browser-storage (IDB) mode, **When** I read the start chooser, **Then** the copy says modes are convertible and names the cost (converting to Kriolu-only drops the English source)
- **Given** folder-storage (FS) mode, **When** I read the start chooser, **Then** the copy says Kriolu-only is the only option here and why (ADR-0023)
- **Given** either mode, **When** the copy renders, **Then** it matches what the editor's mode chip actually offers

**Edge cases**

- `Home.tsx:230` is currently storage-mode-agnostic; it must become mode-aware. The `StartChooser`
  already disables the Bilingual card in FS mode, so the state is available.

---

### UX-003 · Make findings readable

**Finding:** `P1-2` · **Effort:** S · **Depends on:** none

> **As a** translator `[T]`
> **I want** to read the whole of a linter finding
> **So that** I can act on advice instead of guessing at it

**Acceptance Criteria**

- **Given** a finding whose message overflows the panel, **When** it renders, **Then** a `title` exposes the full text on hover
- **Given** the same finding, **When** I click the row, **Then** it expands to show the untruncated message — matching the chevron mobile already has
- **Given** the desktop and mobile issue rows, **When** compared, **Then** both offer the same expansion affordance

**Notes.** `IssueRow.tsx:114` and `:117` apply `truncate` with no `title`, no hover expansion and no
desktop detail view. Mobile already has a chevron; the inconsistency runs the wrong way.

---

### UX-004 · Mark Kriolu as Kriolu

**Finding:** `A11Y-1` (WCAG 3.1.2 AA) · **Effort:** S · **Depends on:** none

> **As a** screen-reader user `[A]`
> **I want** Kriolu text announced with Kriolu pronunciation
> **So that** the words are intelligible

**Acceptance Criteria**

- **Given** the Kriolu editor pane, **When** rendered, **Then** it carries `lang="kea"`
- **Given** dictionary headwords and glossary Kriolu targets, **When** rendered, **Then** they carry `lang="kea"`
- **Given** a bilingual document, **When** rendered, **Then** the English source pane carries `lang="en"` and the target pane `lang="kea"` — the two are distinguishable
- **Given** the page shell, **When** rendered, **Then** `<html lang="en">` remains (UI chrome is English)

**Notes.** `kea` is the ISO 639-3 code already used in project context. One attribute per surface;
for a language-preservation product, shipping without it is the wrong first impression.

---

### UX-005 · Meet contrast minimums

**Finding:** `A11Y-3` (WCAG 1.4.3 AA) · **Effort:** S · **Depends on:** visual regression pass

> **As a** user on a phone in daylight `[F]`
> **I want** to read the interface labels
> **So that** I can use the app outside ideal conditions

**Acceptance Criteria**

- **Given** the faint-foreground token in light mode, **When** measured against its surfaces, **Then** it meets 4.5:1 at every size it is used
- **Given** the same token in dark mode, **When** measured, **Then** it meets 4.5:1
- **Given** `/dictionary` at 1440 in both themes, **When** audited, **Then** zero text nodes fail their required ratio
- **Given** the token change, **When** reviewed visually, **Then** the surface hierarchy still reads — this is a retune, not a flattening

**Baseline (measured 2026-08-04).** 89 of 260 rendered text nodes fail on `/dictionary`. Identical
count in light and dark, so this is a token bug, not a theme bug.

| Sample                                  | Ratio | Required | Size      |
| --------------------------------------- | ----- | -------- | --------- |
| Section eyebrows — Datasets, Flags      | 3.78  | 4.5      | 10px      |
| Dataset name and count                  | 3.99  | 4.5      | 11–12.5px |
| Brand tagline                           | 4.18  | 4.5      | 12.5px    |
| Panel footers, rule names, status pills | 3.95  | 4.5      | 9–11px    |
| Key hints, badge counts, dialect toggle | 3.62  | 4.5      | 9–10px    |

**Notes.** Root cause is `--foreground-faint` — `oklch(0.6 0 0)` light (`globals.css:24`),
`oklch(0.556 0 0)` dark (`globals.css:88`) — applied at 9–11px. One edit, broad blast radius.

---

## Epic B — Linter default posture

### UX-006 · Distinguish the copula `e` from conjunctive `e`

**Finding:** `P0-2` · **Effort:** L · **Blocks:** any change to the `strictSpec` default

> **As a** translator `[T]`
> **I want** the linter to catch `e` used as "and" without flagging `e` used as "is"
> **So that** I can trust the findings instead of learning to ignore them

**Acceptance Criteria**

- **Given** `El e un mudjer` (copula), **When** checked, **Then** no finding fires
- **Given** `Forsa e amor` (NP coordination), **When** checked, **Then** the `e` is flagged and `ku` is offered
- **Given** `Maria e Djon ba merkadu` (proper-noun NP coordination), **When** checked, **Then** the `e` is flagged and `ku` is offered
- **Given** clausal coordination, **When** flagged, **Then** `y`/`i` is offered — not `ku`
- **Given** any case the heuristic cannot classify with confidence, **When** checked, **Then** no finding fires (false negatives are cheaper than false positives here)
- **Given** the revised rule, **When** run over the eval corpus, **Then** precision is measured and recorded before the default moves
- **Given** a `prefer` glossary entry on the token, **When** the rule would fire, **Then** it stays suppressed (existing post-filter behavior holds)

**Measured baseline (2026-08-04, `dist/alupec/linter.js`)**

| Input                                                  | `strictSpec: false` | `strictSpec: true` | Correct?           |
| ------------------------------------------------------ | ------------------- | ------------------ | ------------------ |
| `El e un mudjer.` — copula, correct Kriolu             | 0 findings          | ⚠️ 1 warning       | **false positive** |
| `Forsa e amor.` — NP coordination, error               | 0 findings          | 1 warning          | true positive      |
| `Maria e Djon ba merkadu.` — NP coordination, error    | 0 findings          | 1 warning          | true positive      |
| `N ba merkadu i N odja nha mai.` — correct clausal `i` | 0 findings          | 0 findings         | correct            |

`AND_COPULA_RULE` matches **every** standalone `e` token — its doc comment states it fires
"regardless of surrounding context" (`function-words.ts:233-259`). Since `e` is the copula "is", the
most frequent function word in the language, enabling it as-is would flood correct documents with
warnings.

**What disambiguation needs.** Signals available without a parser:

- **Subject pronoun immediately before** (`mi`/`N`, `bu`/`bo`, `el`, `nu`/`nos`, `nhos`, `es`) → copula
- **Determiner immediately after** (`un`, `kel`, `kes`, `es`) → copula, predicate nominal
- **Bare noun on both sides, no determiner** → conjunction, suggest `ku`
- **Finite verb on both sides** → clausal conjunction, suggest `y`/`i`

`isNounPhraseContext` (`function-words.ts:199`) already exists but keys on both neighbours being
**capitalized** — it catches `Maria e Djon` and misses `forsa e amor`. Too narrow to reuse unchanged.

**Do not.** Ship this as an autofix, or as a `prefer` glossary policy. `prefer` is token-level and
autofixable (spec 056), so an `e`→`ku` policy would silently rewrite the copula. Suggestion only,
per the defuse-first principle (spec 042).

**Notes.** The rule's existing message is already correct and context-aware — "`e`/`é` is the copula
'is' in Kriolu — use `ku` (NP) or `y`/`i` (clausal) for 'and'." Keep it; the defect is in
`validate`, not the copy. `strictSpec` defaults to `false` (`defaults.ts:10`); the toggle lives in
Settings → Advanced (`LintingSection.tsx:36`).

---

### UX-019 · Catch the uniformly-wrong document

**Finding:** `P0-2` (second half) · **Effort:** M · **Related:** UX-006

> **As a** translator `[T]`
> **I want** the linter to tell me when I have used `e` for "and" throughout
> **So that** consistency doesn't disguise a consistent error

**Acceptance Criteria**

- **Given** a document that uses `e` as "and" every time and no other variant, **When** checked with default settings, **Then** at least one finding surfaces
- **Given** a document that correctly uses `i` throughout, **When** checked, **Then** no finding fires
- **Given** a document mixing variants, **When** checked, **Then** the existing consistency behavior is unchanged

**Why this exists.** `AND_CONSISTENCY_RULE` — the one that _is_ on by default — fires only when at
least two of `{i, e, y}` are present and the minority has ≥2 occurrences (`function-words.ts:151-159`).
A writer with consistent Portuguese interference uses `e` every time, so only one variant is present
and the rule returns empty. The worst case is the silent one.

**Depends on** UX-006. Without copula disambiguation there is no way to tell "used `e` for and
throughout" from "wrote ordinary Kriolu sentences containing the copula."

---

# Should Have — next sprint

## Epic C — One product, one navigation

### UX-011 · Unify the two nav registries

**Finding:** `P1-1` · **Effort:** M · **Depends on:** Marketplace product decision

> **As a** translator `[T]`
> **I want** the app to offer the same destinations wherever I am in it
> **So that** I don't lose access to the glossary by opening a document

**Acceptance Criteria**

- **Given** the editor, **When** I look at navigation, **Then** Glossary and Docs are reachable
- **Given** any two surfaces, **When** compared, **Then** the same destination uses the same label and the same icon
- **Given** the nav, **When** rendered, **Then** it is driven by a single registry — adding a destination requires editing one file
- **Given** "Dashboard" in the editor sidebar, **When** relabelled, **Then** it matches whatever the top nav calls the same place

**Current divergence**

|         | `src/lib/nav-items.ts` (AppHeader)                    | `src/lib/sidebar-nav-items.tsx` (editor)                        |
| ------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| Used on | `/skrebe`, `/dictionary`, `/glossary`                 | `/editor/[id]`                                                  |
| Items   | Skrebe · Papia · Dictionary · **Glossary** · **Docs** | New Document · Dashboard · Papia · Dictionary · **Marketplace** |
| Icons   | `lucide-react`                                        | Hand-rolled inline SVG                                          |

**Open decision.** Marketplace ships one preset and appears only in the editor. Either promote it
everywhere or pull it until it has content — the current state is the worst of both.

---

## Epic D — Make the quality features findable

### UX-007 · Show results when the check finds something

**Finding:** `P1-4` · **Effort:** S · **Depends on:** none

> **As a** first-time user `[F]`
> **I want** the app to show me what it found
> **So that** I know the check did anything at all

**Acceptance Criteria**

- **Given** I click "Check my Kriolu" and findings exist, **When** the run completes, **Then** the Issues panel opens
- **Given** the panel is already open, **When** a check completes, **Then** it stays open and updates
- **Given** zero findings, **When** the run completes, **Then** I get explicit confirmation ("No issues found"), not silence
- **Given** I have dismissed the panel this session, **When** I run a later check, **Then** the auto-open does not fight me

**Notes.** Observed today: clicking produced a small `1` badge on the button, a `1` badge on an
unlabeled rail icon, and a squiggly underline. No panel opened. The core differentiator is one click
away and invisible.

---

### UX-012 · Label the desktop panel rail

**Finding:** `P1-5` · **Effort:** S · **Depends on:** none

> **As a** new translator `[T]`
> **I want** to know what the seven icons do without hovering each one
> **So that** I can find the glossary without hunting

**Acceptance Criteria**

- **Given** the desktop rail, **When** rendered at ≥1440px, **Then** each icon carries a persistent visible label — matching the mobile tab bar
- **Given** a narrow desktop viewport, **When** space is tight, **Then** labels collapse to icons with tooltips as today
- **Given** either state, **When** navigated by keyboard, **Then** each control has an accessible name

**Notes.** Mobile shows labels; desktop does not. Desktop is where the complex work happens and it
offers less orientation. Also resolves part of `V-2` (dead space at 1440 — there is room for labels).

---

### UX-013 · Correct the CTA hierarchy

**Finding:** `P1-6` · **Effort:** S · **Depends on:** none

> **As a** first-time user `[F]`
> **I want** the free instant check to be as prominent as the AI feature
> **So that** I experience the product's value without burning my hourly quota

**Acceptance Criteria**

- **Given** the mobile header, **When** rendered, **Then** "Check my Kriolu" is reachable without opening the overflow menu
- **Given** the desktop toolbar, **When** rendered, **Then** exactly one control carries primary emphasis
- **Given** "Export Markdown", **When** styled, **Then** it is not a filled primary — export is not the main action

**Notes.** Anonymous quota is 5 req/hr (`lib/rate-limit-config.ts:9-11`). Promoting the metered
feature over the free one costs money and buries the better first experience.

---

## Epic E — Accessibility conformance

### UX-009 · Name every control

**Findings:** `A11Y-5`, `A11Y-6`, `A11Y-8` (WCAG 4.1.2 A, 3.3.2 A) · **Effort:** M

> **As an** assistive-tech user `[A]`
> **I want** every control to announce what it is and what state it's in
> **So that** I can operate the editor

**Acceptance Criteria**

- **Given** the Issues severity filter, **When** focused, **Then** it announces as a named radio group with the current selection
- **Given** the document title, sidebar search and dictionary search inputs, **When** focused, **Then** each has a real label (visible or `aria-label`), not just a placeholder
- **Given** the Sotavento/Barlavento toggle, **When** focused, **Then** it announces as a group with the active dialect identified
- **Given** decorative icons, **When** encountered, **Then** they are hidden from the accessibility tree

**Baseline (measured 2026-08-04).** 7 of 70 interactive elements in the editor expose no accessible
name: 4 visually-hidden filter radios, the document title input, the sidebar draft search, the
dictionary panel search. On `/skrebe`, the document search is likewise placeholder-only
(`Home.tsx:357-362`). 19 of 45 SVGs lack `aria-hidden` and have no name.

**Notes.** The dialect toggle is two plain `<button>`s in a `<div>` (`Header.tsx:755-768` desktop,
`:386-404` mobile) — active state is `className` only, no `aria-pressed`, no `role="radiogroup"`,
no group label.

---

### UX-010 · Structure the page for navigation

**Findings:** `A11Y-2`, `A11Y-7`, `A11Y-9` (WCAG 2.4.1 A, 1.3.1 A) · **Effort:** M

> **As an** assistive-tech user `[A]`
> **I want** to reach the writing surface without traversing the whole chrome
> **So that** I can start working

**Acceptance Criteria**

- **Given** any page, **When** I press Tab from load, **Then** a skip link offers to jump to the main content
- **Given** the editor, **When** headings are inspected, **Then** the document has an `h1` that names it and levels descend without skipping
- **Given** `/glossary`, **When** loaded, **Then** it has an `h1`
- **Given** two documents open in two tabs, **When** I compare them, **Then** the titles differ — `<document name> — Skrebe`
- **Given** a route change, **When** announced, **Then** the announcer says the document name, not "Papia Studio"

**Baseline.** Editor: `H1 "Papia Studio"` → `H3 "Drafts"` — H2 skipped, and the H1 is the brand
inside a sidebar button. `/glossary`: no H1 at all. `/skrebe`: correct.

**Also.** `F8` is bound to "next issue" in the Issues footer — undiscoverable, and it collides with
macOS system defaults on many keyboards. Consider rebinding or adding a visible alternative.

---

## Epic F — Show the glossary working

### UX-008 · Seed starter glossary policies

**Finding:** `G-1` · **Effort:** M · **Depends on:** linguistic authoring, not engineering

> **As a** first-time translator `[T]`
> **I want** the glossary to arrive with the canonical ALUPEC rules already in it
> **So that** I see what a policy is instead of having to invent one

**Acceptance Criteria**

- **Given** a fresh install, **When** I open `/glossary`, **Then** 5–10 default policies are present, covering rules the project already documents (`e` vs `y`/`ku`, `mas` vs `ma`, `ch`→`tx`, `j`→`dj`)
- **Given** the seeded policies, **When** I run a translation, **Then** they are applied
- **Given** any seeded policy, **When** I edit or delete it, **Then** it behaves like one I authored — no protected rows
- **Given** an existing user with policies, **When** they upgrade, **Then** seeding does not overwrite or duplicate their work

**Edge cases**

- Seeding must be idempotent and must not resurrect policies the user deleted.
- Prompt-cache invariance (ADR-0021): an empty glossary must still serialize byte-identically.

**Do not seed an `e`→`ku` prefer policy.** `prefer` is token-level, Kriolu→Kriolu and **autofixable**
(spec 056) — such a policy would rewrite the copula `e` ("is") into `ku` wherever it appeared. `e` is
not a candidate for any token-level policy; it needs the syntactic disambiguation in UX-006. Seed
only rules that are safe at token level: `mas`/`ma`, `ch`→`tx`, `j`→`dj`, and similar
unambiguous orthography.

**Notes.** This story is independently valuable — it does **not** compensate for UX-006, and should
not be used as a substitute for it.

---

### UX-014 · One empty state, one action

**Finding:** `P1-7` · **Effort:** S · **Depends on:** UX-008

> **As a** first-time curator `[C]`
> **I want** one clear next step on an empty glossary
> **So that** the page doesn't read as unfinished

**Acceptance Criteria**

- **Given** `/glossary` with no entries, **When** rendered, **Then** exactly one empty state appears with one primary action
- **Given** the disabled Export control, **When** I hover or focus it, **Then** it explains why it's disabled
- **Given** UX-008 has shipped, **When** I open `/glossary`, **Then** the empty state is rare — it only appears after I delete everything

**Notes.** Today the page renders two simultaneous empty states with three competing CTAs (left-pane
message pointing at a top-bar button, right-pane message with its own button, and the top-bar button).

---

# Could Have — backlog

### UX-015 · Findings name the fix, not the rule

**Finding:** `P1-3` · **Effort:** M

> **As a** translator `[T]`
> **I want** the finding to tell me the corrected word
> **So that** I can apply it without consulting a reference

- **Given** a digraph finding on `familia`, **When** it renders, **Then** the message shows `familia → familha`
- **Given** a finding whose target form is confirmed in the wordlist, **When** it renders, **Then** a one-click fix is offered
- **Given** a finding whose target form is not confirmed, **When** it renders, **Then** no autofix is offered (defuse-first, spec 042)

**Notes.** `digraphs.ts:117` already documents `familia → familha` in a source comment; the message
at `:126` doesn't use it. The rule ships with no autofix by design pending wordlist validation.

---

### UX-016 · First-run orientation

**Finding:** `G-2` · **Effort:** M

> **As a** first-time visitor `[F]`
> **I want** something to click that shows me what the tool does
> **So that** I don't face a blank canvas

- **Given** `/skrebe` with no drafts, **When** rendered, **Then** a "Try a sample" option sits beside the two start cards
- **Given** I pick it, **When** the draft opens, **Then** it is pre-filled with Kriolu prose that already produces findings
- **Given** the sample draft, **When** I edit or delete it, **Then** it behaves like any other draft

---

### UX-020 · Selected-row accent fails contrast

**Finding:** `A11Y-3` (residue) · **Effort:** S · **Depends on:** a brand call

> **As a** user scanning a list `[F]`
> **I want** the highlighted row to stay readable
> **So that** the row I selected isn't the one I can't read

- **Given** a selected dictionary or glossary row, **When** its `--primary` text is measured against the `--primary-muted` tint, **Then** it meets 4.5:1
- **Given** the fix, **When** `--primary` is used elsewhere (buttons, links, badges), **Then** those uses still read as the brand blue

**Measured 2026-08-05, after spec 065.** FR-005 took `/dictionary` from 89 failing text nodes
to 4, in both themes. All four survivors are the same pair — `--primary` text on the
`--primary-muted` selected-row tint:

| Sample                                 | Light | Dark | Required |
| -------------------------------------- | ----- | ---- | -------- |
| Dataset name, count, G badge, headword | 4.30  | 3.99 | 4.5      |

**Why it wasn't fixed in spec 065.** Spec 065 scoped `--foreground-faint` / `--foreground-muted`
against the four base surfaces. This is a different token pair, and closing it means retuning
either `--primary` or `--primary-muted` — `--primary` drives every button, link and accent in
the app, so it's a design-system decision, not a launch-gate fix. The one survivor that _was_
spec 065's token (`--foreground-faint` on the same tint, 4.06:1) was fixed there: the POS label
steps up to `--foreground-muted` when its row is selected.

`contrast-tokens.test.ts` encodes the resulting rule — `--foreground-muted` is asserted against
`--primary-muted`, `--foreground-faint` deliberately is not.

---

### UX-017 · Raise the type floor

**Finding:** `A11Y-4` · **Effort:** S · **Depends on:** UX-005

> **As a** user on a phone `[F]`
> **I want** interface text large enough to read
> **So that** I can use the app without zooming

- **Given** any text a user is expected to read, **When** rendered, **Then** it is at least 11px (12px preferred)
- **Given** the type scale, **When** revised, **Then** 9px and 10px sizes are eliminated from production chrome

**Notes.** Sequence after UX-005 — retuning the contrast token changes what is legible at small
sizes, so the floor should be set with real numbers.

---

### UX-018 · Visual polish sweep

**Findings:** `V-1` … `V-9` · **Effort:** M

> **As a** translator `[T]`
> **I want** the interface free of visual defects
> **So that** the tool feels finished

| ID    | Defect                                                                                               | Surface          |
| ----- | ---------------------------------------------------------------------------------------------------- | ---------------- |
| `V-1` | Rail tooltip paints over the panel content it describes                                              | Editor           |
| `V-2` | ~200px empty gutter each side at 1440; ~900px blank table on empty glossary                          | Editor, Glossary |
| `V-3` | Mode chip uses passive-badge styling for an interactive, partly destructive control                  | Editor header    |
| `V-4` | Sidebar search says "Find translation…" inside a Kriolu-only draft                                   | Editor sidebar   |
| `V-5` | Brand-new empty draft already shows a `1` badge on Review Log                                        | Editor rail      |
| `V-6` | Issues bottom sheet footer clipped at the viewport edge at 375×812                                   | Mobile           |
| `V-7` | Bottom sheet has no close button — drag handle or Escape only                                        | Mobile           |
| `V-8` | Letter rail greys out C, H, Q, W with no explanation (correct — not in ALUPEC — but reads as broken) | Dictionary       |
| `V-9` | Detail headword ~40px against 13px list rows, nothing between                                        | Dictionary       |

---

## Dependency Map

```
UX-001 ─┐
UX-002 ─┤
UX-003 ─┼─ Launch gate (independent, parallelizable)
UX-004 ─┤
UX-005 ─┴─→ UX-017 (type floor needs the retuned token)

UX-006 ── copula disambiguation ──→ corpus precision check ──→ default flip
   └──→ UX-019 (uniform-error detection needs the same disambiguation)
   ✗ no fallback — UX-008 cannot cover this case (see UX-008 "Do not seed")

UX-008 ──→ UX-014 (empty state matters less once seeded)

UX-011 ── blocked on: does Marketplace stay in the product?

UX-007, UX-009, UX-010, UX-012, UX-013, UX-015, UX-016, UX-018 — independent
```

---

## Out of Scope

- **Spec 064 (lexicon build pipeline)** — the real fix for the 755 wrong glosses. UX-001 is the
  presentation gate and does not wait on it.
- **`/papia` cloud endpoint (P0-2 in the 2026-07-29 audit)** — outside the Skrebe-only announce scope.
- **`/marketplace` content** — surfaced by UX-011 as a decision, not solved by it.
- **Bilingual editor flow** — this review covered monolingual only; bilingual AI Draft was verified
  separately after the 2026-07-29 P0-1 fix.
