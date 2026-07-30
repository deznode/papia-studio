# Reuse Matrix — Spec 035 (ADR-0012 P1, Filesystem Mode)

**Generated:** 2026-05-05 by `/core:develop` Phase 0 analysis (Explore agent over `packages/skrebe-web/src/lib/storage/`).

**Convention:**

- **REUSE** — Use existing implementation as-is.
- **ENHANCE** — Extend existing implementation; behavior compatible.
- **CREATE** — Build new; existing won't suffice.

---

## 1. Storage layer (`packages/skrebe-web/src/lib/storage/`)

11 source files. **No `StorageAdapter` seam exists today** — confirms the ADR-0012 Author's Notes claim. This is the main refactor P1 introduces.

| File                    | Decision | Notes                                                                                                                                                                       |
| ----------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`              | ENHANCE  | Re-exports barrel. Add `StorageAdapter` + adapter factory.                                                                                                                  |
| `db.ts`                 | ENHANCE  | Dexie schema; add `archived: boolean` field for FR-6 (v5 → v6 additive bump). IndexedDB adapter delegates here.                                                             |
| `bundles.ts`            | ENHANCE  | Refactor `createBundle/saveBundle/loadBundle/listBundles/listBundlesWithPreview/deleteBundle/addReviewEvent` to delegate to active adapter. Behavior unchanged in IDB mode. |
| `versions.ts`           | REUSE    | Pure functions; no DB writes. Untouched.                                                                                                                                    |
| `export.ts`             | ENHANCE  | Adapter-aware import path so `.papia.json` imports route through whichever adapter is active.                                                                               |
| `global-glossary.ts`    | REUSE    | Device-wide glossary stays in IDB; out of scope for P1 (project-glossary lives in P4).                                                                                      |
| `glossary-io.ts`        | REUSE    | CSV/JSON parse, no DB writes.                                                                                                                                               |
| `tmx-export.ts`         | REUSE    | TMX serialization, delegates to TM service.                                                                                                                                 |
| `translation-memory.ts` | REUSE    | TM CRUD stays in IDB. Project-scoped TM is P4.                                                                                                                              |
| `user-words.ts`         | REUSE    | User word list stays in IDB.                                                                                                                                                |
| `word-corrections.ts`   | REUSE    | Dictionary corrections stay in IDB.                                                                                                                                         |

---

## 2. Storage call sites (consumers of `lib/storage/`)

### Hooks

| File                                | Imports                                                                                                                      | Wave touched                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `src/hooks/useVersionHistory.ts`    | `createVersion`, `renameVersion`, `restoreVersion`, `deleteVersion`, `pruneVersions`, `hasContentChanged` from `versions.ts` | W1 (T-04) — adapter-aware if it touches bundle table |
| `src/hooks/useEffectiveGlossary.ts` | `db` from `db.ts`; reads `globalGlossary` table                                                                              | REUSE — out of scope (project-glossary = P4)         |
| `src/hooks/useTMIngestion.ts`       | `TranslationMemoryService` from `translation-memory.ts`                                                                      | REUSE — out of scope (TM scope = P4)                 |
| `src/hooks/useDictionaryEntries.ts` | `db` from `db.ts` and type `WordCorrection`; reads `wordCorrections` table                                                   | REUSE — out of scope                                 |

### Routes

| File                                                   | Imports                                                                                                                                                         | Wave touched                |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `src/app/page.tsx`                                     | `listBundlesWithPreview`, `createBundle`, `deleteBundle` from `bundles.ts`; `parseImportedBundle` from `export.ts`                                              | W1 (T-04) + W4 (T-15, T-18) |
| `src/app/editor/[id]/page.tsx` (lines 46–47, 206, 256) | `loadBundle`, `saveBundle` from `bundles.ts`; `pruneVersions` from `versions.ts`; `exportMarkdown` from `export.ts`; `GlobalGlossaryService`; `UserWordService` | W1 (T-04)                   |

**Summary:** Bundle load/save cycle is routed through `editor/[id]/page.tsx`, which reads on mount (line 206), mutates in-memory, and writes via `saveBundle()` (line 256). Version pruning (line 214) happens on load within the same handler.

---

## 3. Bundle migration precedent

- **Path:** `packages/text-core/src/bundle/migrate.ts` (exported via `packages/text-core/src/bundle/index.ts`)
- **Called from:** `validateBundle()` in `packages/text-core/src/bundle/validate.ts` (called upstream by all import paths)
- **Function signature:** `migrateBundle(raw: unknown): unknown` — transparent, accepts any input, returns mutated copy.
- **v0.2 → v0.3 logic:** One-liner `{ ...data, version: '0.3' }` (struct copy, version bump, all fields preserved).
- **Write-back pattern:** In `bundles.ts` `loadBundle()`, if `migrated.version !== raw.version`, call `db.bundles.put(migrated)` to persist upgrade (line 79).
- **No Dexie schema bump needed** for migration; migration lives in the read path so it applies to all consumers (CLI, extension, future surfaces).

**Reuse for spec 035 (FR-4 + FR-6):**

- Sidecar schema gets its own `migrateSidecar()` in `packages/text-core/src/bundle/sidecar.ts` mirroring this pattern.
- IDB→FS migration is one-shot user-driven (not on-read), so it lives in `MigrationPrompt.tsx` rather than the read path.

---

## 4. Zod schema precedent

`packages/text-core/src/config/schema.ts`:

```ts
export const papiaConfigSchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(1),
    aiProvider: z.enum(["google", "anthropic", "openai"]).optional(),
    aiModel: z.string().min(1).optional(),
    apiKey: apiKeySourceSchema.optional(),
  })
  .strict();
```

**Style elements to reuse:**

- `.strict()` for excess-property rejection
- `.optional()` for nullable fields
- `.literal()` for version pinning
- Discriminated unions (`z.union`) where field shape varies
- Type inference via `z.infer<typeof schema>`

**Recommendation for sidecar (FR-4):** Same patterns. Sidecar holds metadata not in markdown frontmatter (annotations, glossary refs, TM snapshot markers, review-log pointers).

---

## 5. Spec format precedent

Two recent specs anchored to the same ADR (0012):

| Spec                        | Layout                                                                                                    | Notes                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 029 (P0.5 — optional sides) | `spec.md`, `plan.md`, `reuse-matrix.md`, `tasks.md`, plus `wave-{1..5}-context.md` added during execution | Closest precedent (same touch surface: `lib/storage/`, `app/editor/[id]/page.tsx`) |
| 034 (P1.5 — `text-cli`)     | Same 4-file scaffold + `verification-report.md` at completion                                             | Most recent precedent — same test posture (Vitest + ESM-clean)                     |

**Section structure in `spec.md` (both 029 and 034 use identical layout):**

1. Summary
2. Context
3. Goals / Non-goals
4. Functional Requirements (FR-NNN with acceptance criteria)
5. Non-Functional Requirements
6. Constraints / Assumptions
7. Out of Scope (explicit table)
8. Risks (numbered with mitigation)
9. Estimate
10. Acceptance Gate

**Reuse for 035:** identical scaffold + `verification-report.md` at completion.

---

## 6. File System Access API existing usage

**None found.** Zero occurrences of `showDirectoryPicker`, `showOpenFilePicker`, `FileSystemDirectoryHandle`, `getFileHandle`, `createWritable` in the repo.

This is **greenfield territory** for P1 — all FS Access API code is CREATE.

---

## 7. Bundle schema versioning

**Current state:**

- Declared in: `packages/text-core/src/bundle/constants.ts` → `BUNDLE_VERSION = '0.3'`
- Bundle types: `packages/text-core/src/bundle/types.ts` (v0.3 schema with optional `source?`/`target?`)
- Migration tests: `packages/text-core/src/bundle/migrate.test.ts` covers v0.2 → v0.3 upgrade
- Validation: `validateBundle()` calls `migrateBundle()` before structural checks, rejects if final version ≠ `BUNDLE_VERSION`

**Versioning pattern established:**

- Schema version is a string const (`'0.3'`)
- Migrations are stateless pure functions (`migrateBundle`)
- Bundled records carry the version field for on-read detection
- No major/minor/patch; just monotonic string identifiers

**Decision for spec 035 (per user, 2026-05-05):**

- **Bundle stays at v0.3.** No `BUNDLE_VERSION` change.
- **Sidecar versioned independently** with `sidecarVersion: "1.0"` field inside the sidecar payload. Matches Option B from ADR-0012 Q6.
- **Rationale:** sidecar is purely additive metadata; coupling it to bundle version would force unrelated migrations.

---

## 8. Net-new files (CREATE)

| File                                                                 | Purpose                                            | Wave            |
| -------------------------------------------------------------------- | -------------------------------------------------- | --------------- |
| `packages/skrebe-web/src/lib/storage/adapter.ts`                     | `StorageAdapter` interface                         | W1 (T-01)       |
| `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                 | `IndexedDBStorageAdapter` (extracted Dexie code)   | W1 (T-02)       |
| `packages/skrebe-web/src/lib/storage/idb-adapter.test.ts`            | Parity tests                                       | W1 (T-05)       |
| `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                  | `FilesystemStorageAdapter` (FS Access API)         | W3 (T-09–T-11)  |
| `packages/skrebe-web/src/lib/storage/fs-adapter.test.ts`             | Mocked-handle tests                                | W3 (T-12, T-13) |
| `packages/skrebe-web/src/lib/storage/feature-detect.ts`              | `isFilesystemModeAvailable()`                      | W4 (T-14)       |
| `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx` | React context + localStorage                       | W1 (T-03)       |
| `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`     | IDB→FS migration dialog                            | W4 (T-16)       |
| `packages/text-core/src/bundle/sidecar.ts`                           | Zod schema, types, lazy-create + migration helpers | W2 (T-06, T-08) |
| `packages/text-core/src/bundle/sidecar.test.ts`                      | Schema validation tests                            | W2 (T-07)       |

---

## 9. Risks from this analysis

- **R4 (StorageAdapter abstraction leaks):** The `useEffectiveGlossary` and `useDictionaryEntries` hooks import `db` directly from `lib/storage/db.ts`. They touch tables out of P1's scope (globalGlossary, wordCorrections). Acceptable for now — P4 (project-scoped glossary/TM) will pull these behind the same seam. Wave 1 grep audit must allow these as exceptions, not flag them as adapter leaks.
- **R5 (`archived` Dexie field):** Dexie schema bump v5 → v6. Verify the upgrade block is idempotent and additive-only. Cover with parity test in T-05 by simulating an existing v5 database.
