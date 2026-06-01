# Glossary ↔ Dictionary Integration

**Spec:** [049-glossary-dict-integration](../../../arkhe/specs/049-glossary-dict-integration/)
**ADR:** [ADR-0021](../../adr/0021-glossary-dictionary-integration-contracts.md)
**Shipped:** v0.13.0 (2026-05-31)

This page documents the integration layer between Skrebe's **global glossary** (ADR-0014 normative store) and the **dictionary collections** (ADR-0020 descriptive store).

## What the integration does

- **Bidirectional cross-references.** Dictionary entries display a small `G` badge when a glossary policy matches their English gloss; glossary entries display a `D` badge with `×N` count when their `targets` appear in one or more dictionary collections. Both sides offer click-through to the matched entry.
- **"Create glossary policy" composer.** A modal launched from a dictionary entry pre-fills a new glossary entry (`source = entry.english`, `targets = [entry.headword]`, `policy = should`, optional context + notes). The same modal — in new-from-scratch mode — powers the `/glossary` toolbar "New policy" action.
- **Per-collection "Use for translation" toggle.** Each writable collection in the My Collections sidebar has a `MiniToggle`; flipping it adds the collection ID to `db.userPreferences["translationContextCollections"]`. When ≥1 collection is enabled, a "Translation context: on" pill appears in the toolbar and each translation request payload carries the corresponding entries.
- **`<dictionary_context>` LLM prompt block.** When the dictionary toggle is on, `buildTranslateUserPrompt` emits a `<dictionary_context>` XML block between `<accepted_vocabulary>` and `<source_text>`. Empty input → block omitted entirely (prompt-cache invariance).
- **Joint preset bundle (`.papia-preset.json`).** A single file containing one collection + the entire device-local global glossary. Export from the per-collection kebab; import via the My Collections eyebrow with a preview-before-commit modal.

## Routes

| Route                               | Purpose                                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `/dictionary`                       | Dictionary workbench (ADR-0020). Spec-049 layered the `G` badge + glossary inlay on entries with matching policies.                     |
| `/dictionary?selectedId={entryUid}` | Deep-link to a single entry. Used by the `D` badge click-through from `/glossary`.                                                      |
| `/glossary`                         | Global glossary editor (new in spec 049). Two-pane list+detail; toolbar `Export` + `New policy`.                                        |
| `/glossary?selectedId={glossaryId}` | Deep-link to a single glossary policy. Used by the dictionary side's "Open in glossary" inlay link and the composer's duplicate-banner. |

## Stores touched

| Store                                                 | Read           | Written                                                                       |
| ----------------------------------------------------- | -------------- | ----------------------------------------------------------------------------- |
| `db.globalGlossary`                                   | Cross-ref + UI | Composer create, glossary detail update, bundle import (skip-on-source merge) |
| `db.collections`                                      | Cross-ref + UI | Bundle import (`(N)` suffix on collision)                                     |
| `db.collectionEntries`                                | Cross-ref + UI | Bundle import                                                                 |
| `db.userPreferences["translationContextCollections"]` | UI + translate | Sidebar toggle, collection-delete reconcile                                   |

## Key files

| File                                                                                              | Role                                                                                             |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `packages/skrebe-web/src/lib/dictionary/cross-ref.ts`                                             | Pure selectors: `buildCrossRefIndex` + `glossaryForEntry` + `dictHitsForTargets`.                |
| `packages/skrebe-web/src/hooks/useCrossRefIndex.ts`                                               | Live-Dexie wrapper around the selectors; single hook for both sides.                             |
| `packages/skrebe-web/src/components/ui/{XRefBadge,PolicyChip,MiniToggle}.tsx`                     | Visual primitives shared across dictionary + glossary surfaces.                                  |
| `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx`                     | FR-004 composer (`entry={null}` for new-from-scratch).                                           |
| `packages/skrebe-web/src/components/Glossary/{GlossaryEditor,GlossaryListRow,GlossaryDetail}.tsx` | `/glossary` route surface.                                                                       |
| `packages/skrebe-web/src/lib/storage/translation-context.ts`                                      | `translationContextService` (`getEnabledIds` / `add` / `remove` / `prune`).                      |
| `packages/skrebe-web/src/lib/preset/{preset-bundle-io,preset-bundle-import}.ts`                   | Joint preset bundle envelope + atomic skip-merge import.                                         |
| `packages/llm-core/src/prompts/glossary-formatter.ts`                                             | `formatDictionaryContext` (1000-char budget) + `DICTIONARY_CONTEXT_CHAR_LIMIT`.                  |
| `packages/llm-core/src/prompts/translate-prompt.ts`                                               | Emits `<dictionary_context>` between `<accepted_vocabulary>` and `<source_text>` when non-empty. |

## Invariants worth knowing

1. **Cross-refs are never persisted.** Every badge, tooltip, and inlay is derived at render time from a live `useCrossRefIndex()` snapshot. Deleting all collections wipes every `D` badge without touching the glossary; clearing the glossary wipes every `G` badge without touching collections.
2. **ADR-0014 boundary holds.** No glossary field on `CollectionEntry`. No collection field on `GlossaryEntry`. The integration is entirely render-time + service-layer.
3. **Prompt-cache invariance.** When `translationContextCollections` is empty, the translation prompt is byte-for-byte identical to the pre-spec-049 prompt. Verified by `translate-prompt.test.ts` with an explicit `expect(a).toBe(b)`.
4. **CLI is untouched.** `papia text-cli` does not read `db.userPreferences` and does not emit `<dictionary_context>`. The Dexie-side toggle is invisible to the file-based CLI lane.
5. **Bundle import is atomic.** All three tables (`collections`, `collectionEntries`, `globalGlossary`) commit inside a single `db.transaction('rw', ...)`. A mid-transaction throw rolls back everything.

## See also

- [`docs/skrebe/10-product/design-system.md`](design-system.md) — semantic tokens used by `PolicyChip`, `XRefBadge`, and the inlay surfaces.
- [`arkhe/specs/049-glossary-dict-integration/`](../../../arkhe/specs/049-glossary-dict-integration/) — full spec, plan, tasks, and per-wave context for the integration.
- [`docs/adr/0014-papia-vocabulary-architecture.md`](../../adr/0014-papia-vocabulary-architecture.md) — the normative-vs-descriptive boundary spec 049 preserves.
- [`docs/adr/0020-dictionary-collections-data-model.md`](../../adr/0020-dictionary-collections-data-model.md) — the dictionary collections layer this integration sits on top of.
- [`docs/adr/0021-glossary-dictionary-integration-contracts.md`](../../adr/0021-glossary-dictionary-integration-contracts.md) — the five contracts driven by this integration.
