# ADR-0012 Phase 1 (P0.5): Optional source/target in DocumentBundle

**Spec ID:** 029-adr0012-target-optional
**Status:** Complete
**Created:** 2026-04-30
**ADR:** [docs/adr/0012-ide-first-platform-architecture.md](../../../docs/adr/0012-ide-first-platform-architecture.md)
**Roadmap item:** `arkhe/roadmap/next-actions.md` #1

---

## Summary

Drop the requirement that a `DocumentBundle` have both `source` and `target`, allowing greenfield Kriolu (target-only) and source-only (greenfield English) documents. Bump the bundle schema **v0.2 → v0.3** with a read-time migration helper, and adapt skrebe-web's editor to render a single-pane layout when only one side is present.

This is the cheapest first ship of the IDE-first platform roadmap (ADR-0012 Phase 1) and a precondition for Phase 2 (P0: VS Code extension) — the extension must be able to lint a Kriolu-only `.md` without synthesizing a fake source side.

---

## Goals

1. **Schema:** Both `DocumentBundle.source` and `DocumentBundle.target` become optional. At least one must be present.
2. **Migration:** Bump `BUNDLE_VERSION` to `'0.3'`. Existing v0.2 bundles in IndexedDB migrate transparently on read via a `migrateBundle()` helper in `text-core`. No Dexie schema bump.
3. **Editor:** skrebe-web renders single-pane mode when one side is missing (target-only or source-only). Bilingual flow unchanged.
4. **No regressions:** All existing v0.2 bundles continue to load, edit, save versions, restore versions, and export markdown.

## Non-goals

- New "Create greenfield Kriolu doc" UI button (entry point lands separately or with Phase 2).
- Multi-file project model (Phase 5 / P2).
- Filesystem mode / File System Access API (Phase 3 / P1).
- Sidecar `.papia.json` schema (ADR-0012 Open Question Q6).

---

## Functional Requirements

### FR-001: Schema — optional source/target

**Description:** `DocumentBundle.source`, `DocumentBundle.target`, `BundleMeta.sourceLanguage`, and `BundleMeta.targetLanguage` become optional on the type. Bundles with at least one of `source` or `target` are valid; bundles with neither are invalid.

**Acceptance criteria:**

- [ ] `packages/text-core/src/bundle/types.ts` declares `source?`, `target?`, `meta.sourceLanguage?`, `meta.targetLanguage?`
- [ ] `validateBundle()` rejects when both `source` and `target` are absent
- [ ] `validateBundle()` accepts target-only, source-only, and bilingual bundles
- [ ] `validateBundle()` validates `source.text`/`target.text` only when the side is present

### FR-002: Schema version bump v0.2 → v0.3

**Description:** `BUNDLE_VERSION` constant moves to `'0.3'`. New bundles created via `createBundle()` are stamped as v0.3.

**Acceptance criteria:**

- [ ] `packages/text-core/src/bundle/constants.ts` exports `BUNDLE_VERSION = '0.3'`
- [ ] All demo fixtures in `lib/seed/demo-fixtures.ts` carry `version: '0.3'`
- [ ] New bundles persisted to IndexedDB record `version: '0.3'`

### FR-003: Read-time migration helper

**Description:** A new `migrateBundle()` function in `text-core` upgrades v0.2 bundles to v0.3 transparently on read. Establishes the future seam for subsequent bumps.

**Acceptance criteria:**

- [ ] `packages/text-core/src/bundle/migrate.ts` exports `migrateBundle(raw: unknown): unknown`
- [ ] Given v0.2 input, returns v0.3 output with `version: '0.3'` and all other fields preserved
- [ ] Given v0.3 input, returns input unchanged
- [ ] `validateBundle()` calls `migrateBundle()` before validation
- [ ] `migrate.test.ts` covers all three cases above

### FR-004: Storage layer null-safety

**Description:** All `lib/storage/*` functions tolerate missing `source` or `target`. Markdown export fails fast with a clear error when target is missing.

**Acceptance criteria:**

- [ ] `createBundle({ source?, target?, title? })` accepts optional sides; zero-arg call still creates an empty bilingual bundle for back-compat
- [ ] `createVersion`, `restoreVersion`, `hasContentChanged` use null coalesce on `bundle.source?.text` and `bundle.target?.text`
- [ ] `exportMarkdown` throws `Error('Cannot export markdown: bundle has no target')` when target is absent or empty
- [ ] `listBundlesWithPreview` tolerates `bundle.source` being `undefined`

### FR-005: Hook null-safety

**Description:** All hooks reading `bundle.source.text` / `bundle.target.text` null-coalesce or guard. No undefined-deref crashes when one side is missing.

**Acceptance criteria:**

- [ ] `useSegments` reads `bundle.target?.text` with the existing `:78` guard intact
- [ ] `useVersionHistory` null-coalesces both source and target in diff inputs
- [ ] `useTMIngestion` null-coalesces in `deriveSegments()` calls; alignment check still passes for empty input

### FR-006: Editor single-pane mode

**Description:** When a bundle is missing one side, the split-view editor renders a centered single-pane layout. Mobile and desktop branches both adapt. Bilingual flow unchanged.

**Visual design (decided in brainstorming, 2026-04-30; width revised in Wave 5 user review, 2026-04-30):**

- **Pane width:** full-width sidebar-to-sidebar (no `max-w-4xl` cap). The brainstorming initially chose `max-w-4xl` for content-first parity with Settings/Dictionary, but live smoke testing showed it produced a large dead band of empty space between the left sidebar and the editor, looking visually broken next to the bilingual layout. The editor is a working surface, not a reading surface — full-width matches the bilingual flow's pane width.
- **Header (target-only):** `KRIOLU` label (drop "TRANSLATION" — implied) + variant chip (`SOTAVENTO` / `BARLAVENTO`). No `READ_ONLY_REF` indicator.
- **Header (source-only):** `SOURCE` label + `EN` chip. No `READ_ONLY_REF` indicator (the source pane _is_ editable in this mode).
- **Mode transitions:** none in Phase 1. Single-pane is a passive render fallback determined by the bundle's content. No "Add source" button, no mode toggle. Entry-points to bilingual creation deferred to Phase 2 per spec scope.
- **AI Translate button:** hidden in single-pane mode (no source → nothing to translate from; no opposing pane → nowhere for output to land).
- **Glossary-gap callout:** hidden in single-pane mode.
- **Empty state:** CodeMirror placeholder text only (`"Start writing in Kriolu…"` for target-only, `"Start writing in English…"` for source-only). No CTA button — the bilingual `targetEmptyAction` (AI Translate dashed CTA) does not apply.
- **Mobile:** drop the `TabBar` entirely in single-pane mode (a tab bar with one tab is noise). Mobile single-pane = same composition as desktop, just stacked, with no max-width cap on phone screens.
- **Bilingual flow:** unchanged (pixel-identical render and behavior).

**Acceptance criteria:**

- [ ] `SplitView` detects `hasSource` / `hasTarget` from the bundle
- [ ] Single-pane editor renders full-width on desktop (sidebar-to-sidebar, no `max-w-4xl` cap)
- [ ] Target-only header shows `KRIOLU` + variant chip; source-only header shows `SOURCE` + `EN` chip
- [ ] AI Translate button hidden when source is absent
- [ ] Glossary-gap callout hidden in single-pane mode
- [ ] Empty state uses CodeMirror placeholder, no `targetEmptyAction` CTA
- [ ] Mobile single-pane omits the `TabBar`
- [ ] No mode-transition controls (no "Add source" button, no toggle)
- [ ] Resize divider hidden when only one side is present
- [ ] Bilingual rendering pixel-identical to current behavior (visual regression check)

### FR-007: Page-level null guards

**Description:** `app/editor/[id]/page.tsx` null-coalesces all bundle text accesses (footer stats, IssuesPanel target, last-saved refs). Footer stats display "—" for missing sides (e.g., `SOURCE: — · TARGET: 247 chars · 38 words`).

**Acceptance criteria:**

- [ ] `lastSavedSourceRef` and `lastSavedTargetRef` use `?? ''`
- [ ] IssuesPanel `targetText` prop uses `?? ''`
- [ ] Footer "X chars" / "Y words" stats render "—" when respective side is absent
- [ ] No `undefined.split()`, `undefined.length`, or `undefined.trim()` runtime errors

### FR-008: Demo fixture for greenfield Kriolu

**Description:** Add `DEMO_BUNDLE_4` — a greenfield Kriolu document (target-only, no source field) seeded into dev environments — to exercise the single-pane render path.

**Acceptance criteria:**

- [ ] `lib/seed/demo-fixtures.ts` defines `DEMO_BUNDLE_4` with `version: '0.3'` and no `source` field
- [ ] Loading `DEMO_BUNDLE_4` in dev renders single-pane editor with no console errors
- [ ] DEMO_BUNDLE_1, \_2, \_3 also bumped to `version: '0.3'`

---

## Constraints

- **Backward compatibility:** Existing v0.2 bundles in user IndexedDB MUST continue to load and edit without manual migration steps. The migration runs transparently on read.
- **No Dexie schema bump:** The Dexie record type stays `BundleRecord = DocumentBundle`. Migration runs in the read path (validateBundle → migrateBundle), not in Dexie's `version()` upgrade hooks. This keeps the migration logic available to non-Dexie callers (future CLI, VS Code extension).
- **Snapshot shape unchanged:** `Version.snapshot` keeps `{ source: string, target: string }` as required strings. Empty string used when a side is absent. Forward-compatible with existing snapshots.
- **No new UI entry-point:** Phase 1 ships the _capability_ for single-pane editing. The "Create greenfield Kriolu doc" UI button is out of scope and lands separately or with Phase 2.
- **TS strict null:** After making fields optional, `pnpm lint` must remain green. Any missed null-coalesce will show up here.
- **No runtime dependency additions:** text-core stays at `nanoid` only.

## UI work scope

UI changes detected (`SplitView`, `EditorView`, `page.tsx`), but limited to defensive null-coalescing and a single-pane fallback layout for an existing component. No new screens, new visual design, or new components. **Stitch design workflow not applicable** — recommend skipping.

Visual decisions for the single-pane layout were validated via the brainstorming visual companion (2026-04-30). Mockups archived in `.superpowers/brainstorm/` (gitignored). See FR-006 for the consolidated decision list.

---

## Acceptance gate (overall)

- [x] `pnpm test:core` green
- [x] `pnpm test:web` green
- [x] `pnpm lint` green
- [x] `pnpm build:core && pnpm build:web` clean
- [x] Manual smoke (`pnpm dev:web`):
  - [x] Existing v0.2 demo bundle loads, edits, saves (migrate-on-read works)
  - [x] DEMO_BUNDLE_4 renders single-pane, centered max-w-4xl, with `KRIOLU` + variant chip header, no AI Translate button, no glossary-gap callout
  - [x] DEMO_BUNDLE_4 footer shows `SOURCE: —`
  - [x] DEMO_BUNDLE_4 mobile view drops the TabBar
  - [x] DEMO_BUNDLE_4: lint + save version + restore version work
  - [x] Bilingual flow (DEMO_BUNDLE_1) unchanged (pixel-identical)
  - [x] `exportMarkdown` on target-only bundle → clean `.md`
  - [x] `exportMarkdown` on source-only bundle → clear error (toast surfaced via Wave 5 fix to handleExport)

---

## Out of scope (explicit)

| Item                                              | Why deferred                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| New "create greenfield Kriolu doc" UI entry-point | Surface UX; capability ships in Phase 1, entry-point lands with Phase 2 (VS Code extension) or as separate small UX work |
| Multi-file project model                          | ADR-0012 Phase 5 / P2                                                                                                    |
| File System Access API integration                | ADR-0012 Phase 3 / P1                                                                                                    |
| Sidecar `.papia.json` schema                      | ADR-0012 Open Question Q6                                                                                                |
| LLM provider config schema (Zod)                  | Already shipped (commit 1b31c16, Q4)                                                                                     |
| Clerk localhost bypass                            | Already shipped (commit 1b31c16, Q8)                                                                                     |

---

## Risks

1. **SplitView layout**: Mobile + desktop branches both need conditional single-pane rendering. The flex/grid currently assumes bilingual; refactoring without breaking the bilingual flow is the highest single-task risk.
2. **Version snapshot shape**: Existing snapshots store `{ source: string, target: string }` as required strings. New snapshots from target-only bundles will store `source: ''`. This is forward-compatible (older bundles still restore correctly) but worth verifying.
3. **TS strict null checks**: After making `source?`/`target?` optional, any missed call site without null coalesce will fail `pnpm lint`. The Phase 0 inventory should catch most; lint will catch the rest.

## Estimate

8–12h per ADR-0012. Layer 1 (text-core) ≈ 2–3h. Layer 2 (storage + hooks) ≈ 3–4h. Layer 3 (UI single-pane + page guards + fixtures + manual test) ≈ 3–4h.
