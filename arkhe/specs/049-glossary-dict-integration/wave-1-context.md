# Wave 1 Context — Foundations

**Spec:** 049-glossary-dict-integration
**Wave:** 1 of 7 (Foundations — pure logic, no UI integration)
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

Wire the user-curated dictionary collections (spec 048, ADR-0020) to the existing
glossary system (ADR-0014): bidirectional cross-reference badges, a "Create
glossary policy" composer, exportable+importable joint preset bundles, and an
opt-in per-collection toggle that injects dictionary entries into the LLM
translation prompt as `<dictionary_context>`.

Wave 1 lands the **pure-logic foundations** (selectors, primitives, wire types)
that downstream waves compose. Zero UI integration in this wave.

## Architecture Anchor

- **ADR-0021 invariant (load-bearing across all waves):** cross-references are
  _derived_ at render time from live Dexie snapshots — never written back to any
  table.
- **ADR-0014 normative-vs-descriptive boundary:** the new `EntryOrigin`
  `kind: 'collection'` variant is **selector-only** and never enters
  `mergeGlossaries`. Dictionary entries are not glossary entries.

---

## Completed Tasks

| Task | Title                                                              | Files                                                                                                                  | Tests                 |
| ---- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | --------------------- |
| T-01 | `cross-ref.ts` selectors + tests                                   | `packages/skrebe-web/src/lib/dictionary/cross-ref.ts` (NEW) + tests                                                    | 13 pass               |
| T-02 | `XRefBadge` primitive                                              | `packages/skrebe-web/src/components/ui/XRefBadge.tsx` (NEW) + tests                                                    | 6 pass                |
| T-03 | `PolicyChip` primitive                                             | `packages/skrebe-web/src/components/ui/PolicyChip.tsx` (NEW) + tests                                                   | 11 pass (6 snapshots) |
| T-04 | `MiniToggle` primitive                                             | `packages/skrebe-web/src/components/ui/MiniToggle.tsx` (NEW) + tests                                                   | 6 pass                |
| T-05 | `formatDictionaryContext` + `truncate` export                      | `packages/llm-core/src/prompts/glossary-formatter.ts` (ENHANCE) + new test file                                        | 15 pass               |
| T-06 | `DictionaryContext` wire type + `EntryOrigin` 'collection' variant | `packages/llm-core/src/prompts/types.ts` (ENHANCE) + `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts` (ENHANCE) | typecheck clean       |

---

## Acceptance Criteria → file:line Evidence

### FR-001 (T-01: cross-ref selectors)

- _Pure functions, no closure over external state_ —
  `packages/skrebe-web/src/lib/dictionary/cross-ref.ts:67-102` (`buildCrossRefIndex`),
  `:111-118` (`glossaryForEntry`), `:127-142` (`dictHitsForTargets`).
- _`CrossRefIndex` is a plain object_ — `:40-43` (`Record<...>` not `Map`);
  verified in `cross-ref.test.ts:156-164`.
- _O(n+m) build, O(1) lookup_ — single-pass loops at `:77-81` and `:89-99`;
  hash lookup at `:117` and `:137`.
- _Returns ALL collection hits for multi-collection matches_ —
  `cross-ref.test.ts:93-105` asserts both collections returned.
- _Case-insensitive on English, ALUPEC-exact on Kriolu_ —
  `normalizeEnglish` at `:50-55` (trim + lowercase) used for English only;
  Kriolu side uses raw `entry.word` (`:93`) and raw `target` (`:137`).
- _Ignores entries with empty english (glossary side)_ —
  `normalizeEnglish` returns `null` for empty/whitespace; `:79` skips.
  Cross-ref _Kriolu_ side still indexes (verified `cross-ref.test.ts:140-154`).

### T-02 (XRefBadge)

- _`<XRefBadge variant="g" | "d" title="..." />` interface_ —
  `packages/skrebe-web/src/components/ui/XRefBadge.tsx:6-11` (props).
- _Correct background/text classes per variant_ —
  `:15-23` (`VARIANT_CLASSES` + `D_STYLE`); verified
  `XRefBadge.test.tsx:11-19, 21-29`.
- _Tooltip via native `title=`, cursor `help`_ —
  `:32-34`; verified `XRefBadge.test.tsx:31-37`.
- _A11y `aria-label`_ — `:33` (`aria-label={title}`); verified
  `XRefBadge.test.tsx:32-37`.
- _Snapshot tests for both variants_ — `XRefBadge.test.tsx:47-54`.

### T-03 (PolicyChip)

- _`<PolicyChip policy="must" | "should" | "avoid" size="sm" | "lg" />`_ —
  `packages/skrebe-web/src/components/ui/PolicyChip.tsx:6-12`.
- _Correct dot color + background tint per policy_ —
  `:14-18` (`POLICY_TOKEN`), `:43-44` (style with `oklch derive`).
  Verified `PolicyChip.test.tsx:11-23` (3 policies × token check).
- _`size="sm"` vs `size="lg"` distinct rendered output_ —
  `:24-32` (`SIZE_CLASSES` + `DOT_SIZE`); verified
  `PolicyChip.test.tsx:26-33`.
- _6 snapshots_ — `PolicyChip.test.tsx:42-49`.

### T-04 (MiniToggle)

- _`<MiniToggle checked onChange title="..." />`_ — `MiniToggle.tsx:6-13`.
- _Click toggles + fires `onChange(boolean)`_ — `:32`; verified
  `MiniToggle.test.tsx:31-37`.
- _Space + Enter activate via native `<button>` semantics_ —
  `:30` (`type="button"`); verified by controlled-round-trip
  `MiniToggle.test.tsx:39-55`.
- _`role="switch"` + `aria-checked`_ — `:31-32`; verified
  `MiniToggle.test.tsx:13-19`.
- _Controlled vs uncontrolled_ — controlled `MiniToggle.test.tsx:21-29`;
  disabled `:57-65`.

### T-05 (`formatDictionaryContext` + `truncate`)

- _`DICTIONARY_CONTEXT_CHAR_LIMIT = 1000` exported_ —
  `packages/llm-core/src/prompts/glossary-formatter.ts:10`; verified
  `dictionary-formatter.test.ts:14-16`.
- _`truncate` exported (was unexported)_ — `:74`; verified
  `dictionary-formatter.test.ts:18-20`.
- _Empty array → empty string_ — `:64`; verified `:11-13`.
- _Block format exact_ — verified `dictionary-formatter.test.ts:22-49` (per-row
  rendering + multi-collection blank-line separator).
- _Oversized produces `[+N more]`, per-entry boundary_ — `:144-160` (eviction
  loop); verified `dictionary-formatter.test.ts:99-117`.
- _Alphabetical within each collection_ — `:111-113` (`sort by headword`);
  verified `dictionary-formatter.test.ts:170-186`.

### T-06 (`DictionaryContext` + `EntryOrigin` collection variant)

- _`DictionaryContext` defined + exported_ —
  `packages/llm-core/src/prompts/types.ts:32-35`.
- _`EntryOrigin` union additively gains `'collection'` variant_ —
  `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:48-58`
  (additive — pre-existing 3 variants untouched).
- _`mergeGlossaries` signature + behavior unchanged_ — diff confirms no edit
  inside `mergeGlossaries` body.
- _Existing `useEffectiveGlossary` consumers compile without changes_ —
  `pnpm -C packages/skrebe-web typecheck` exit 0.
- _Typecheck clean_ — verified above + `pnpm -C packages/llm-core typecheck`
  exit 0.

---

## Quality Gates — Wave 1

| #   | Gate                                                | Status | Evidence                                                                 |
| --- | --------------------------------------------------- | ------ | ------------------------------------------------------------------------ |
| 1   | Task completion (tasks.md COMPLETED for T-01..T-06) | PASS   | `grep "^\*\*Status\*\*:" tasks.md` — first 6 say `COMPLETED`             |
| 2   | File evidence matches plan                          | PASS   | `git status --short` — 3 M + 11 untracked, all in plan's W1 file list    |
| 3   | Tests green (skrebe-web + llm-core full suites)     | PASS   | skrebe-web: 86 files / 967 tests pass; llm-core: 7 files / 68 tests pass |
| 4   | No placeholders in changed files                    | PASS   | grep TODO/FIXME/NotImplementedError = 0 hits across 7 changed files      |
| 5   | Acceptance criteria mapped to file:line             | PASS   | See section above                                                        |
| 6   | Confessions recorded                                | PASS   | Section below                                                            |

Lint: `pnpm lint` Done across all packages (post `--fix`).
Typecheck: `pnpm -C packages/skrebe-web typecheck` + `pnpm -C packages/llm-core typecheck` both exit 0.

---

## Confessions — Wave 1

### T-01: `cross-ref.ts` selectors + unit tests

- **Shortcuts:** None. The `EMPTY_INDEX` shortcut early-exits the build when
  both inputs are empty (saves Map allocation in the common "first render"
  case) — this is an intentional micro-opt, not a corner cut.
- **Assumptions:** `Collection.id` is unique within the input array (true by
  Dexie PK constraint). `CollectionEntry.collectionId` may dangle during a
  delete-reconcile race — handled by silent skip at `cross-ref.ts:91`.
- **Uncertainties:** _Last-write-wins_ on duplicate normalized English keys
  (`cross-ref.ts:80`) is a curator-side issue per spec. I made it the _last_
  glossary entry in input order; if Dexie returns rows in any other order this
  becomes nondeterministic at the UI level. Worth a `console.warn` later but
  out of scope for W1.
- **Deviations:** Plan said "memoizable / structuralEqual-friendly" — I chose
  `Record<string, ...>` (plain object) rather than `Map`. Equivalent for memo
  purposes, but Map-based could be ~5% faster on large inputs. Trade-off was
  JSON-roundtrippability for debugging, which felt more valuable.

### T-02: `XRefBadge` primitive

- **Shortcuts:** Used `role="img"` so tests can `getByRole("img")`. Native
  `<span>` doesn't have a default role; this is the conventional fix for
  symbol-only badges but worth noting if it ever conflicts with another
  `role="img"` in the same render.
- **Assumptions:** `--accent` is defined in all theme variants
  (`globals.css` lines 61, 115, 135, etc. — verified).
- **Uncertainties:** The D-variant `oklch(from var(--accent) ...)` syntax
  requires Tailwind 4 + Chromium 111+/Safari 16.4+/Firefox 113+. Older
  browsers will render no color (no fallback). Skrebe is web-only / modern
  Next.js 16 — acceptable.
- **Deviations:** None.

### T-03: `PolicyChip` primitive

- **Shortcuts:** None.
- **Assumptions:** `--destructive` is intentionally used for the `avoid`
  policy chip. The functional-distinct-from-CV-flag use is OK per the spec's
  technical note.
- **Uncertainties:** Snapshot stability — Tailwind's class-sort plugin
  reordered some class strings post `--fix`, so I regenerated snapshots once.
  Future Tailwind upgrades may shuffle order again.
- **Deviations:** Size dimensions: spec says `sm (10.5px)` and `lg (12px)`
  for font; I implemented `h-[18px]/h-[22px]` for the chip outer height (no
  spec for the outer size — kept compact to match the design handoff feel).

### T-04: `MiniToggle` primitive

- **Shortcuts:** Did not test real `keydown(Space|Enter)` because jsdom does
  not auto-fire `click` on a native `<button>` keydown. Test relies on the
  fact that `type="button"` gets browser Space/Enter activation for free
  — the round-trip test exercises the click path via `fireEvent.click`.
- **Assumptions:** Caller passes `title` as the a11y label (badge-like UI;
  there's no visible label).
- **Uncertainties:** None significant.
- **Deviations:** Track color when off is `bg-background-tertiary + border`
  per spec; if `--background-tertiary` is too close to the surface in some
  theme, the toggle reads as ghosted. Future theme additions should verify.

### T-05: `formatDictionaryContext` + `truncate` export

- **Shortcuts:** Exporting `truncate` is a breaking-API change if anyone was
  shadow-importing it (they weren't — confirmed by grep).
- **Assumptions:** Caller pre-sorts collections by `createdAt` ASC (Risk 5).
  Formatter is naive about ordering — drops from the end. Documented in the
  doc comment.
- **Uncertainties:** Truncation eviction loop (`:144-160`) recomputes the
  `[+N more]` marker as it sheds rows; this is O(rows²) in the worst case
  but `rows ≤ ~50` in practice (1000-char budget / ~20-char rows), so
  effectively negligible.
- **Deviations:** Used a multi-line format with blank line between
  collections; spec just said "sub-headers", not the spacing. Matches the
  format in `formatGlossary` (POLICY sections separated by blank lines).

### T-06: `DictionaryContext` wire type + `EntryOrigin` collection variant

- **Shortcuts:** None.
- **Assumptions:** Importing `PartOfSpeech` from `@papia/text-core` into
  `llm-core` does not create a circular dep (verified — text-core does not
  depend on llm-core).
- **Uncertainties:** `DictionaryContextEntry.english` is `string` (required,
  non-nullable). Caller must filter out collection entries with empty
  english before constructing the wire payload. The plan's data flow
  diagram implies this is the caller's job; we documented it but the type
  cannot enforce it.
- **Deviations:** None.

---

## Wave Review Result

### Stage 1: Spec Compliance — **PASS**

All 6 tasks (T-01..T-06) compliant. No missing requirements, no out-of-scope
work, no ADR-0014 / ADR-0021 violations. `EntryOrigin` `'collection'` variant
is selector-only (`mergeGlossaries` body untouched). Confessions accepted.

### Stage 2: Code Quality — **PASS (after fixes)**

First pass flagged 1 Critical + 2 Important issues — all fixed before close:

1. **[Critical fixed]** `glossary-formatter.ts:177-184` —
   `droppedEntries` was double-counted when a collection's first row overflowed
   (inner-loop counted `entries.length - i`, then `else if` block counted the
   full `entries.length` again). Added `truncatedHere` flag so the post-loop
   branch only fires when the for-loop didn't already record truncation.
   Regression test:
   `dictionary-formatter.test.ts:" counts [+N more] correctly when a second collection's first row overflows"`.

2. **[Important fixed]** `glossary-formatter.ts:201-204` —
   Tail-eviction in the marker-fit loop could leave a dangling
   `Collection:` header with no body. Added a post-eviction
   header-only-line-strip loop. Regression test:
   `dictionary-formatter.test.ts:" never emits a dangling 'Collection:' header after tail eviction"`.

3. **[Nit fixed]** `glossary-formatter.ts:162` —
   Removed dead ternary `(sectionAdded ? 1 : 1)` → `1`; comment now explains
   the actual 1-char-per-row newline cost.

Additional regression test added for the single-row-exceeds-budget edge case
(`it("handles a single oversized row by truncating the whole collection")`),
confirming `[+N more]` counts both entries when the first oversized row evicts
the entire collection.

**Final test count:** llm-core 71 pass (was 68, +3 regressions);
skrebe-web 967 pass (unchanged); lint Done; typecheck exit 0.

### Forward note for W3 (translate-route wiring)

Stage 2 reviewer flagged that `TranslateRequestBody` in
`packages/skrebe-web/src/app/api/translate/route.ts:24-29` has no
`dictionaryContext` field yet — W3 must add it AND a `MAX_DICTIONARY_ENTRIES`
cap mirroring the existing `MAX_GLOSSARY_ENTRIES` pattern. Plan §Wave 3
already calls for "cap 200 entries server-side" — consistent.

---

## Next Wave

**Wave 2 — Dictionary-side cross-ref (FR-001 + FR-002)**

Tasks:

- T-07: `useCrossRefIndex` hook + Dexie reactivity test (deps: T-01, T-06)
- T-08: `EntryDetail` glossary inlay — matched + empty states (deps: T-02, T-03, T-07)
- T-09: `DictionaryListRow` G badge + list-header legend (deps: T-02, T-07)

---

## Git State

```
Branch: feat/049-glossary-dict-integration
Status: dirty (Wave 1 not yet committed)
Modified: 3 files
Untracked: 11 files (4 spec docs + 6 component/test/snap + 1 selector + test)
Last commit before W1: 53929ad fix(skrebe-web): mount collection modals above mobile branch (spec 048 T-32)
```

---

## Resume Instructions

To continue with Wave 2:

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```
