# Wave 3+4 Context — Glossary Management

**Spec:** 022-glossary-management
**Waves:** 3 (Autocomplete) + 4 (Global Glossary)
**Generated:** 2026-03-12
**Session:** completed

---

## Feature Summary

UX enhancements for Skrebe's glossary management: autocomplete from glossary entries in target editor, and device-local global glossary merged with per-bundle entries.

**Spec path:** `arkhe/specs/022-glossary-management/`

---

## Architecture Overview

Pattern-matching approach — each feature replicates existing codebase patterns. Autocomplete uses ref-closure pattern (not Compartment) to avoid dropdown-closing bug. Global glossary uses Dexie v3 schema migration with single `useLiveQuery` for atomic merge.

---

## Completed Tasks

| Task | Title                                                            | Effort | Status    |
| ---- | ---------------------------------------------------------------- | ------ | --------- |
| T-07 | Create glossary-completion.ts + install @codemirror/autocomplete | L      | COMPLETED |
| T-08 | Wire autocomplete into Editor and extensions                     | M      | COMPLETED |
| T-09 | Dexie v3 schema + useEffectiveGlossary hook                      | L      | COMPLETED |
| T-10 | Global glossary integration in page.tsx + GlossaryPanel          | M      | COMPLETED |

## Files Changed

- `packages/skrebe-web/src/lib/editor/glossary-completion.ts` — NEW: buildGlossarySource() factory with ref-closure
- `packages/skrebe-web/src/lib/editor/extensions.ts` — Added glossarySource option, markdownLanguage.data.of() + autocompletion()
- `packages/skrebe-web/src/components/Editor.tsx` — Added glossaryAutoComplete prop, ref-closure (glossaryTermsRef + useMemo)
- `packages/skrebe-web/src/components/SplitView.tsx` — Wired autocomplete to target editors, fixed missing highlighting on desktop source
- `packages/skrebe-web/src/lib/storage/db.ts` — v3 schema: globalGlossary table (re-declares all existing tables)
- `packages/skrebe-web/src/lib/storage/global-glossary.ts` — NEW: GlobalGlossaryService CRUD
- `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts` — NEW: mergeGlossaries + useEffectiveGlossary hook
- `packages/skrebe-web/src/components/GlossaryPanel.tsx` — Added origin badge for global entries
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` — useEffectiveGlossary integration, global CRUD handlers
- `packages/skrebe-web/src/app/globals.css` — .cm-completionIcon-glossary CSS
- `packages/skrebe-web/package.json` — Added @codemirror/autocomplete, dexie-react-hooks

## Build Status

- TypeScript: Clean (only pre-existing e2e test errors)
- Next.js build: Clean

---

## Key Decisions

- Used ref-closure for autocomplete (not Compartment) to keep dropdown open during re-renders
- Used `markdownLanguage.data.of()` for extensible autocomplete registration (future TM/knowledge graph sources can register independently)
- Global glossary merge uses case-insensitive source term as key; per-bundle wins on conflict
- Added `_origin` transient field to merged entries for display purposes

---

## Next Wave: Wave 5 (Testing) — DEFERRED

| Task | Title                                      | Effort | Status   |
| ---- | ------------------------------------------ | ------ | -------- |
| T-11 | Unit tests for glossary-decorations.ts     | M      | DEFERRED |
| T-12 | Unit tests for glossary-completion.ts      | M      | DEFERRED |
| T-13 | Integration tests for useEffectiveGlossary | M      | DEFERRED |

## Resume

```
/core:develop @arkhe/specs/022-glossary-management/
```

---

## Session Metadata

- **Waves completed:** 4 of 5
- **Total tasks completed:** 10 of 13
- **Tasks deferred:** 3 (Wave 5 — tests)
- **Elapsed waves:** 1-4
- **Remaining waves:** 5
