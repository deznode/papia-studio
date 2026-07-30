# ADR-0012 Phase 1 (P0.5): Implementation Plan

**Spec:** 029-adr0012-target-optional
**Status:** In Progress
**Created:** 2026-04-30

---

## Architecture

Three layers, in dependency order. **Layer 1 (text-core schema) must merge before Layer 2 (skrebe-web storage), which must merge before Layer 3 (skrebe-web UI).** Each layer is independently testable.

```
┌─ Layer 3 ──────────────────────────────────────────────────┐
│ skrebe-web UI                                              │
│   SplitView (single-pane mode)                             │
│   EditorView (null-coalesce hasSourceText/hasTargetText)   │
│   app/editor/[id]/page.tsx (null-coalesce 7 sites)         │
│   demo-fixtures.ts (DEMO_BUNDLE_4 = greenfield Kriolu)     │
└──────────────────────────────┬─────────────────────────────┘
                               │ depends on
┌─ Layer 2 ──────────────────────────────────────────────────┐
│ skrebe-web storage + hooks                                 │
│   storage/bundles.ts (createBundle accepts optional sides) │
│   storage/versions.ts (null-coalesce in snapshot/restore)  │
│   storage/export.ts (clear error on missing target)        │
│   hooks/useSegments, useVersionHistory, useTMIngestion     │
└──────────────────────────────┬─────────────────────────────┘
                               │ depends on
┌─ Layer 1 ──────────────────────────────────────────────────┐
│ text-core schema + migration                               │
│   types.ts (source?/target? optional)                      │
│   constants.ts (BUNDLE_VERSION = '0.3')                    │
│   migrate.ts (NEW: migrateBundle v0.2→v0.3)                │
│   validate.ts (call migrate first; (source||target) rule)  │
│   validate.test.ts + migrate.test.ts (NEW)                 │
└────────────────────────────────────────────────────────────┘
```

---

## Layer 1 — text-core schema (`packages/text-core/src/bundle/`)

### Files to modify

**`types.ts`** (lines 20, 23, header comment, BundleMeta lang fields)

- `source?: DocumentContent`
- `target?: DocumentContent`
- `meta.sourceLanguage?: string`
- `meta.targetLanguage?: string`
- File header comment: bump v0.2 → v0.3 ("DocumentBundle v0.3 — bilingual or single-language documents")

**`constants.ts`** (line 6)

- `export const BUNDLE_VERSION = '0.3';`

**`validate.ts`** (lines 14-49)

- Call `migrateBundle(data)` first to coerce v0.2 → v0.3.
- Validate version is `'0.3'` (post-migration).
- Replace `if (!raw.meta || !raw.source || !raw.target)` with: require `meta`, require `(raw.source || raw.target)`.
- `meta.sourceLanguage` / `meta.targetLanguage` checks: only validate as string when present (not required).
- `source.text` validation: only when `source` is present.
- `target.text` validation: only when `target` is present.

### Files to create

**`migrate.ts`** (NEW)

```ts
export function migrateBundle(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  if (data.version === "0.2") return migrateV02toV03(data);
  return data; // already v0.3 or unknown — let validate handle
}

function migrateV02toV03(
  data: Record<string, unknown>
): Record<string, unknown> {
  return { ...data, version: "0.3" };
  // v0.2 always had source+target, so the shape is already valid v0.3
}
```

**`migrate.test.ts`** (NEW)

- Verify v0.2 bundle migrates to v0.3 with version field rewritten.
- Verify v0.3 bundle passes through unchanged.
- Verify malformed input passes through (validation will reject).
- Verify all other fields (meta, source, target, reviewLog, versions) are preserved.

### Tests to update

**`validate.test.ts`** (lines 47-52 + new cases)

- Update existing rejection tests: bundle missing both source AND target → rejected.
- New: bundle with only target → accepted, returns v0.3.
- New: bundle with only source → accepted, returns v0.3.
- New: bundle with neither → rejected.
- New: v0.2 input bundle → migrates and validates as v0.3.
- New: bundle with no meta.sourceLanguage and no meta.targetLanguage → accepted (greenfield).

---

## Layer 2 — skrebe-web storage & hooks (`packages/skrebe-web/src/`)

### `lib/storage/bundles.ts`

- **Lines 22-23**: `createBundle()` signature accepts `{ source?, target?, title? }`. Defaults preserved: zero-arg → bilingual empty (back-compat). When called with only `target`, omit source field entirely.
- **Bundle stamping**: import `BUNDLE_VERSION` from `@papia/text-core` and stamp on creation (already does, just make sure it follows the new constant).
- **Lines 99-101**: `listBundlesWithPreview()` — change `b.source.text` to `b.source?.text` for preview generation.

### `lib/storage/versions.ts`

- **Lines 16-17** (`createVersion`): `source: bundle.source?.text ?? ''`, `target: bundle.target?.text ?? ''`. Snapshot shape unchanged.
- **Lines 60-63** (`restoreVersion`): conditional spread:
  ```ts
  source: bundle.source ? { ...bundle.source, text: snapshot.source } : { text: snapshot.source },
  target: bundle.target ? { ...bundle.target, text: snapshot.target } : { text: snapshot.target },
  ```
  When restoring on a target-only bundle and the snapshot has a non-empty `source` value, the bundle becomes bilingual. (Acceptable — restoring brings back what was saved.)
- **Lines 120-121** (`hasContentChanged`): null-coalesce `bundle.source?.text ?? ''` and `bundle.target?.text ?? ''`.

### `lib/storage/export.ts`

- **Line 34** (`exportMarkdown`): if `!bundle.target?.text` (or no `target` at all), throw `Error('Cannot export markdown: bundle has no target')`. Caller in UI surfaces this as a toast.

### `lib/storage/db.ts`

- **No change.** Dexie record type is `DocumentBundle`; validation handles version drift on read. Confirmed via Phase 0 analysis: this is the first migration in the repo, but it does not require a Dexie `version()` upgrade because the structural shape stays compatible.

### `hooks/useSegments.ts`

- **Line 49**: `const text = bundle.target?.text ?? '';`
- **Line 96**: `const paragraphs = deriveSegments(prev.target?.text ?? '');`
- **Line 78**: existing guard `if (targetText === undefined) return;` — already handles absence; lift the same null-coalesce pattern at line 49 so the guard still triggers for explicitly missing target.

### `hooks/useVersionHistory.ts`

- **Lines 70-71** and **79-80**: null-coalesce both snapshot and current bundle text in diff inputs.

### `hooks/useTMIngestion.ts`

- **Lines 40-41**: `deriveSegments(bundle.source?.text ?? '')`, `deriveSegments(bundle.target?.text ?? '')`. Existing alignment check (`sourceParas.length === targetParas.length`) gracefully fails on empty arrays — no extra logic needed.

---

## Layer 3 — skrebe-web UI (`packages/skrebe-web/src/`)

### `components/SplitView.tsx` (biggest UI change)

- Detect bundle mode at render: `const hasSource = bundle.source !== undefined;`, `const hasTarget = bundle.target !== undefined;`. Compute `isSinglePane = !hasSource || !hasTarget`.
- **Container:** when `isSinglePane`, wrap the lone editor in a `flex w-full flex-col` container (full-width sidebar-to-sidebar). The single-pane editor matches the bilingual editor's pane width — both treat the editor as a working surface, not a reading surface. (Originally specced as `mx-auto max-w-4xl`; revised in Wave 5 user review based on live smoke feedback.)
- **Mobile branch** (lines ~144-222):
  - When `isSinglePane`: render a single editor (the present side) with NO `<TabBar />`. Mode header strip (`KRIOLU` + variant chip, or `SOURCE` + `EN` chip) replaces it.
  - When bilingual: unchanged.
- **Desktop branch** (lines ~225-336):
  - When `isSinglePane`: render the present side only inside the centered container. Hide the resize divider and the opposing pane wrapper entirely (do not render with `display:none`; conditionally omit from JSX so layout calculations don't include them).
  - When bilingual: unchanged.
- **Header strip rules:**
  - **Target-only:** `<span>KRIOLU</span>` (drop the existing "KRIOLU TRANSLATION" — implied) + variant chip. Drop the divider before the chip if present (no second metadata to separate).
  - **Source-only:** `<span>SOURCE</span>` + `<span>EN</span>` chip. NO `READ_ONLY_REF` indicator (the source pane is editable when it is the only side).
  - **Bilingual:** unchanged.
- All `bundle.source.text` and `bundle.target.text` reads → null-coalesce (`?? ''`) or guard.
- Glossary-gap callout (lines 169, 253): only render when `hasSource && hasTarget`.
- AI Translate button (`targetHeaderActions` prop): SplitView already accepts it as a prop; in single-pane mode the parent (`EditorView`) MUST pass `undefined`. SplitView's render path simply renders `targetHeaderActions` if present — no conditional needed in SplitView itself.
- Empty-state CTA (`targetEmptyAction` prop): same pattern — parent passes `undefined` in single-pane mode. SplitView falls back to CodeMirror's built-in placeholder via the `Editor` component (set placeholder text via Editor prop: `"Start writing in Kriolu…"` for target-only, `"Start writing in English…"` for source-only — verify Editor supports a `placeholder` prop or thread it through).

### `components/EditorView.tsx`

- **Line 114**: `const hasSourceText = (bundle.source?.text ?? '').trim().length > 0;`
- **Line 176**: `const hasTargetText = (bundle.target?.text ?? '').trim().length > 0;`
- **Lines 126, 133**: translate calls — guarded by `hasSourceText`, but defensively null-coalesce input strings.
- **Single-pane gating (NEW):** when `bundle.source === undefined`, pass `targetHeaderActions={undefined}` and `targetEmptyAction={undefined}` to `<SplitView>`. This hides the AI Translate button and CTA without SplitView needing to know about modes.
- Rationale: keeps `SplitView` rendering rules mechanical (no business logic about which buttons to show) and preserves the existing prop contract.

### `app/editor/[id]/page.tsx`

- **Lines 211, 252**: `lastSavedSourceRef.current = data.source?.text ?? '';`
- **Lines 212, 253**: `lastSavedTargetRef.current = data.target?.text ?? '';`
- **Line 1176**: `targetText={bundle.target?.text ?? ''}` (IssuesPanel)
- **Line 1265**: footer stat — `{(bundle.source?.text ?? '').length} chars`. When `bundle.source` is undefined, render "—" instead.
- **Line 1268**: footer stat — `{(bundle.target?.text ?? '').split(...).filter(Boolean).length}`. When `bundle.target` is undefined, render "—" instead.

### `lib/seed/demo-fixtures.ts`

- Bump existing demos to `version: '0.3'`.
- Add `DEMO_BUNDLE_4`: greenfield Kriolu with NO `source` field, target text in Kriolu, exercises the single-pane render path.

---

## Critical files (path index)

| Path                                                 | Layer | Change type |
| ---------------------------------------------------- | ----- | ----------- |
| `packages/text-core/src/bundle/types.ts`             | 1     | Modify      |
| `packages/text-core/src/bundle/constants.ts`         | 1     | Modify      |
| `packages/text-core/src/bundle/validate.ts`          | 1     | Modify      |
| `packages/text-core/src/bundle/migrate.ts`           | 1     | **New**     |
| `packages/text-core/src/bundle/validate.test.ts`     | 1     | Modify      |
| `packages/text-core/src/bundle/migrate.test.ts`      | 1     | **New**     |
| `packages/skrebe-web/src/lib/storage/bundles.ts`     | 2     | Modify      |
| `packages/skrebe-web/src/lib/storage/versions.ts`    | 2     | Modify      |
| `packages/skrebe-web/src/lib/storage/export.ts`      | 2     | Modify      |
| `packages/skrebe-web/src/hooks/useSegments.ts`       | 2     | Modify      |
| `packages/skrebe-web/src/hooks/useVersionHistory.ts` | 2     | Modify      |
| `packages/skrebe-web/src/hooks/useTMIngestion.ts`    | 2     | Modify      |
| `packages/skrebe-web/src/components/SplitView.tsx`   | 3     | Modify      |
| `packages/skrebe-web/src/components/EditorView.tsx`  | 3     | Modify      |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`   | 3     | Modify      |
| `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`  | 3     | Modify      |

---

## Visual decisions (reference)

Single-pane render rules, validated via brainstorming visual companion (2026-04-30):

| Element                   | Bilingual (unchanged)                   | Target-only                             | Source-only                             |
| ------------------------- | --------------------------------------- | --------------------------------------- | --------------------------------------- |
| Container                 | full-width split                        | full-width sidebar-to-sidebar (desktop) | full-width sidebar-to-sidebar (desktop) |
| Mobile container          | full-width with TabBar                  | full-width, no TabBar                   | full-width, no TabBar                   |
| Header label              | `SOURCE CONTENT` / `KRIOLU TRANSLATION` | `KRIOLU`                                | `SOURCE`                                |
| Header chip               | `EN/PT` / variant                       | variant only                            | `EN` only                               |
| `READ_ONLY_REF` indicator | shown on source                         | n/a                                     | hidden (source is editable)             |
| Resize divider            | shown                                   | hidden                                  | hidden                                  |
| AI Translate button       | shown when target has content           | hidden                                  | hidden                                  |
| AI Translate empty CTA    | shown when target empty                 | hidden                                  | hidden                                  |
| Glossary-gap callout      | shown when bands diverge                | hidden                                  | hidden                                  |
| Empty placeholder         | existing                                | "Start writing in Kriolu…"              | "Start writing in English…"             |
| Footer source stat        | "X chars"                               | `—`                                     | "X chars"                               |
| Footer target stat        | "Y chars · Z words"                     | "Y chars · Z words"                     | `—`                                     |
| `exportMarkdown`          | works                                   | works (target → md)                     | throws clear error                      |

**Mode transitions in Phase 1:** none. No "Add source" button, no toggle. Single-pane is a passive render fallback. Entry-points to bilingual creation deferred to Phase 2 (P0 — VS Code extension) per scope.

## Verification

1. **Unit:** `pnpm test:core` and `pnpm test:web` — green.
2. **Type:** `pnpm lint` — no new TS errors after making `source`/`target` optional.
3. **Build:** `pnpm build:core && pnpm build:web` — clean.
4. **Manual** (`pnpm dev:web` → http://localhost:3001):
   - Existing v0.2 demo bundle loads → silently upgrades to v0.3 → edits work.
   - DEMO_BUNDLE_4 (target-only) renders single-pane → linter runs → save version → restore version → all OK.
   - Bilingual demo unchanged.
   - Export markdown on target-only bundle → clean `.md` file.
5. **Roadmap update:** mark Phase 1 (P0.5) as done in `arkhe/roadmap/next-actions.md` after merge.
