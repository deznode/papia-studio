# Skrebe MVP Requirements

These are the non-negotiable constraints for the Skrebe MVP. All features must be built within these boundaries.

## Core Architecture

1. **Document Bundle is the spine**
   All features attach to the `.papia.json` format. The bundle contains source, target, segments, annotations, versions, glossary, and metadata.

2. **Single-user, local-first**
   IndexedDB with Dexie for storage. No accounts, no server sync for MVP.

3. **Export/import bundles**
   `.papia.json` files for portability. Users can backup, share, and restore their work.

## Editor Constraints

4. **Markdown stays valid**
   AST-safe editing. Never break formatting. The target output must always be valid Markdown.

5. **Split-view editor**
   Source (English) + target (Kriolu) side-by-side. Users see context while editing.

6. **CodeMirror 6**
   Chosen editor component. Provides syntax highlighting, undo/redo, and extensibility.

7. **Autosave**
   Wire editor to bundle with automatic persistence. No manual save required.

## Quality Enforcement

8. **ALUPEC consistency required**
   Linting is non-negotiable. Flag orthography violations immediately.

9. **Glossary enforcement**
   Terminology constraints from day one. Consistent translations of key terms.

## Data Flywheel

10. **Review log from start**
    Store approvals/edits even if not used immediately. This data powers translation memory, evaluation datasets, and fine-tuning later.

---

## Related Documents

- [phase0.md](./phase0.md) — Immediate implementation steps
- [roadmap.md](./roadmap.md) — Full spec with Definition of Done
- [integration-strategy.md](../20-architecture/integration-strategy.md) — 4 primitives architecture
