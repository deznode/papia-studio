# Skrebe MVP Next Steps

Actionable checklist for building the Skrebe MVP. Complete in order.

## Phase 0: Bundle + Editor (2-4 days) ✅ COMPLETE

- [x] Create `packages/skrebe-web` Next.js scaffold
- [x] Define `DocumentBundle` TypeScript schema in `packages/text-core`
- [x] Implement Dexie IndexedDB wrapper with CRUD operations
- [x] Wire CodeMirror 6 editor to `bundle.target` with autosave
- [x] Build split-view layout (source | target)
- [x] Add export/import for `.papia.json` files

## Phase 1: Trust Guards (1-2 weeks) ✅ COMPLETE

### Phase 1a-b: Core Quality Checks — PR #3, #4
- [x] Implement ALUPEC linter (basic orthography checks)
- [x] Add glossary enforcement (term consistency) — GlossaryCheck in qc/glossary.ts
- [x] Build basic preservation checks (numbers, links, formatting) — PreservationCheck in qc/preservation.ts
- [x] Add digraph rules (DJ, LH, NH) with dictionary (3,653 entries)
- [x] Add conjunction rule (i → e)

### Phase 1c: Advanced Grammar Rules — PR #6
- [x] Implement TMA marker consistency (`ALUPEC_TMA_INCONSISTENT`)
- [x] Implement ka negation validation (`ALUPEC_NEGATION_KA`, `ALUPEC_NEGATION_NPI`)

### Phase 1d: Version History UI — commit 2fa521a
- [x] Add version history panel with inline diff viewer
- [x] Snapshot creation on explicit save (Cmd+S)
- [x] Version naming and restoration

## Phase 2: Intelligence (2-4 weeks)

- [ ] Add "Translate" button (English → Kriolu draft via LLM)
- [ ] Implement suggestions interface (2-3 alternatives per span)
- [ ] Build review log (track edits, approvals, rejections)
- [ ] Add annotation display (highlights for issues)

---

## Quick Reference

| Task | Package | Key File |
|------|---------|----------|
| Bundle schema | `text-core` | `src/bundle/types.ts` |
| IndexedDB | `skrebe-web` | `src/lib/storage/db.ts` |
| Editor | `skrebe-web` | `src/components/Editor.tsx` |
| ALUPEC lint | `text-core` | `src/alupec/` *(Phase 1)* |

## Related Documents

- [phase0.md](./phase0.md) — Detailed Phase 0 spec
- [requirements.md](./requirements.md) — Non-negotiable constraints
- [project-structure.md](../20-architecture/project-structure.md) — Where to put code
