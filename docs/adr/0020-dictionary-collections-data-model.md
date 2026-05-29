# ADR-0020: Dictionary Collections — Data Model & Migration

**Date:** 2026-05-28
**Status:** Accepted (2026-05-29 — spec 048 W6 close)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/048-dictionary-collections/](../../arkhe/specs/048-dictionary-collections/)
**Related ADRs:** ADR-0011 (typed variant fields / corrections), ADR-0014 (normative vs descriptive), ADR-0018 (cspell-kea sunset)

## Context

The skrebe-web dictionary workbench (shipped via spec-047) currently shows three "datasets" to the user: Peace Corps (bundled JSON, ~3,240 entries), Lopes da Silva (a stub with zero entries), and Community (a single Dexie-backed bucket of user-added words). Adding a real way to **author multiple peer collections** ("My class vocab", an imported CSV from a curator, a personal Brava word list) exposes several model-layer problems with the current shape:

1. The `CommunityProvider` (`packages/skrebe-web/src/lib/dictionary/community-provider.ts`) hardwires a single `sourceId: "community"` and a single `db.userWords`-backed snapshot — no way to namespace per collection.
2. `selectedId` in the workbench (`useDictionaryEntries.ts:455, 504, 510`) is a raw headword string, so two collections each containing `kaza` are ambiguous.
3. There is no Dexie `upgrade(tx => ...)` callback anywhere in the codebase — every v1→v9 bump is purely a `stores({...})` declaration. The first real data migration must establish the pattern (and the idempotency guard) for this repo.
4. The existing `WordCorrection` overlay (ADR-0011, FK-keyed to `(sourceId, originalWord)`) IS the right shape for "this bundled entry is wrong, here is the fix" and must NOT be confused with the new "peer collection" lane (per the design synthesis at `~/.claude/plans/playful-frolicking-hopper.md`).

The forces in play: the design discussion (two rounds of `/think` with the deep-think-partner) explicitly rejected an "override resolution" model in favor of **two independent primitives** — _corrections_ (FK overlay, untouched) and _collections_ (peer datasets with source-pill disambiguation). The data model has to land that conceptual separation cleanly, without sneaking new behavior into the corrections lane.

A secondary constraint: cross-consumer surface. The `papia text-cli` reads `papia.dictionary.json` from disk and is deliberately blind to Dexie (per ADR-0018 cautionary tale). Whatever shape the workbench writes must be exportable to a CLI-parseable file via `parsePapiaDictionary`, but the Dexie schema itself stays a skrebe-web-only concern.

## Decision

Introduce **two new Dexie tables** in a v10 schema bump:

- `db.collections` — one row per user-owned collection, schema `"id, createdAt, updatedAt"`.
- `db.collectionEntries` — one row per entry, schema `"id, collectionId, word, pos, dialect, createdAt, [collectionId+word]"`.

Ship the **first real `upgrade(tx => ...)` callback** in this codebase to:

1. Seed a default collection with the stable literal id `"default-user-collection"` (NOT a `nanoid()`) so re-runs are idempotent.
2. `bulkAdd` every existing `db.userWords` row into `db.collectionEntries` with that default `collectionId`, preserving every field (`word`, `english`, `pos`, `dialect`, `example`, `notes`, `flags`, `createdAt`).
3. Guard with a pre-flight count check on `collectionEntries.where("collectionId").equals("default-user-collection").count() > 0` as defense-in-depth against re-runs.
4. **Preserve `db.userWords` untouched** in v10 (rollback safety). A separate future v11 spec drops it after a validation window.

The corrections lane (`db.wordCorrections`, the `WordCorrection` overlay, the `useDictionaryEntries.ts:241-246` per-`activeProvider` livequery) is **explicitly NOT modified by this decision**. `sourceId` for corrections continues to be the FK to whichever provider the correction is scoped to — bundled or user-collection. Corrections rows scoped to a deleted collection become harmless orphans; sweep is out of scope.

`DictEntry` gains a typed `uid: string` field populated by each provider. **Bundled providers synthesize `uid = ${sourceId}:${headword}`** (preserving the spec-047 PR #116 fix #2 readable-URL semantics). **User-collection providers use the stored `db.collectionEntries.id` (a `nanoid()`)** directly, buying rename-stability for the curator workflow. `selectedId` and `checkedIds` hold uids. URL `?selectedId=` parses three shapes: bundled compound, opaque collection uid, and a bare-headword legacy fallback (resolved in the active provider).

## Considered Options

### Option 1: Two new tables + mixed-UID identity (this ADR — chosen)

Add `collections` + `collectionEntries`; preserve `userWords` for rollback; migrate via the codebase's first `upgrade()` callback. `DictEntry.uid` is a typed field. **Bundled providers synthesize `uid = ${sourceId}:${headword}`** (readable URLs); **user-collection providers use the stored `db.collectionEntries.id` nanoid** (rename-stable for curator workflows).

**Pros:**

- Clean conceptual separation between "corrections lane" (ADR-0011) and "collections lane" (this ADR).
- Per-collection livequery dispatch is straightforward (`where("collectionId").equals(id)`).
- Bundled URLs stay readable (`?selectedId=peace-corps:kaza`) preserving the spec-047 PR #116 fix #2 deep-link feel.
- User-collection entries get stable identity that survives renames — a real curator-workflow benefit when polishing imported wordlists.
- Identity is centralized in each provider's `toEntry` mapping, not scattered across consumers as string composition/parsing logic.
- `db.userWords` survives the migration, so a rollback to v9 binary still reads the data.
- Mirrors the established `useEffectiveGlossary` pattern (parallel, source-tagged data; no shared abstraction).
- Each provider owns its identity strategy — forward-compatible with future bundled packages that ship native ids (e.g., Wiktionary `wikt_id`).

**Cons:**

- First-ever `upgrade()` callback in this codebase — no prior precedent for shape, error handling, or idempotency in this repo.
- Two tables instead of one means delete-cascade has to be a transaction (low cost; documented in data-models.md).
- Mixed-shape URLs (readable for bundled, opaque for collections) — UI never surfaces the raw uid, but URL bar will show two different formats. Minor cognitive overhead.
- The `uid` field addition to the `DictEntry` interface ripples through ~6 consumers (workbench, sidebar, list row, entry detail, mobile detail, URL parser). Mechanical but pervasive.

### Option 2: Uniform compound `selectedId = ${sourceId}:${headword}` for all sources

`DictEntry` identity is uniformly `${sourceId}:${headword}` everywhere. No new field — derived at consumption time. (Originally documented in this ADR as the chosen option; Phase 2 Tier 1 deliberation flipped the recommendation.)

**Pros:**

- Uniformly readable URLs.
- Simpler implementation (no new field on the interface).
- Bare-string identity that's debuggable in devtools.

**Cons:**

- User-collection renames break deep-links (uid is derived from headword).
- Identity logic is scattered across consumers (every place that needs to compose or parse the compound string).
- Throws away the existing `nanoid()` row id in `db.collectionEntries` (which is already a perfectly good stable identifier).
- Future bundled packages with native ids can't use them — every bundled source ends up synthesizing the same compound shape regardless of available identifiers.

### Option 3: Pure opaque UUIDs everywhere

Synthesized opaque uids for bundled (e.g., hash of `(sourceId, headword)`), nanoid for collections. Uniformly opaque URLs.

**Pros:**

- Cleanest identity model conceptually.

**Cons:**

- Bundled-provider uids are derived from headword either way — opaqueness costs URL debuggability with no offsetting stability gain.
- Legacy `?word=` URL handler needs a per-provider resolver pass.
- Uniformly opaque URLs lose the spec-047 PR #116 fix #2 shareable-link semantics for canonical bundled entries.

### Option 4: Single multi-tenant `userWords` with a `collectionId` tag column

Don't add new tables; tag each existing `userWords` row with a `collectionId` field; add a sibling `collections` table for metadata only.

**Pros:**

- Smallest schema change.
- No table-explosion.

**Cons:**

- Delete-all-in-collection is N rows of write (vs a single `.where("collectionId").equals(id).delete()` — which is also N writes but expressed atomically by Dexie). Marginal.
- Re-importing the same file produces conflicting `userWords` rows ("which collection do these belong to?"). Untangling on collection delete is messy.
- Mixes the corrections lane and the collections lane on a single table. The fields don't really overlap (corrections have `corrections: CorrectionFields`, collections have `english`, `pos`, etc. directly), and the conceptual mixing is the smell the design rounds explicitly rejected.
- `papia.dictionary.json` export shape would need to filter by `collectionId` at serialization time — still doable, but the schema doesn't communicate the intent.

## Consequences

### Positive

- The conceptual separation between corrections (FK overlay) and collections (peer datasets) is enforced by table boundaries, not by convention.
- The `WordCorrection` lane is **unchanged**. Spec-047 W5d (Mark-resolved virtual-flag fix) and PR #116 fix #1 (corrections-merge in handleSave) continue to work without modification.
- The CLI / vscode-papia consumers stay blind to Dexie. The bridge to those consumers is `papia.dictionary.json`, generated via `dictionary-io.ts` export. No new cross-consumer pathway.
- The `useEffectiveGlossary` precedent (`useEffectiveGlossary.ts:39-48` `EntryOrigin` discriminated union) extends naturally — a future cross-reference inlay (Spec B) can attach `_origin: { kind: 'collection', collectionId, name }` to entries without changing the storage shape.
- Idempotent migration with stable default-collection id is a good template for the second-ever `upgrade()` callback (whenever that comes).

### Negative / Tradeoffs Accepted

- **First `upgrade()` callback risk.** No prior precedent in this codebase. The idempotency guard (pre-flight count check) and the testing pattern (in-memory Dexie via `fake-indexeddb` with two consecutive boots) have to be established correctly in spec-048 W1. If something goes wrong, every browser that has ever loaded skrebe-web will run the broken upgrade.
- **`db.userWords` lingers** through v10 (and probably one more release). Two tables hold conceptually-the-same data during the rollback window. The latent risk: a developer reads `userWords` thinking it's authoritative. Mitigation: code search + a `@deprecated` JSDoc on the type + an explicit comment in `db.ts`.
- **Mixed-shape URLs.** Bundled entries get `?selectedId=peace-corps:kaza`; user-collection entries get `?selectedId=<nanoid>`. The UI always renders headword + source pill (never the raw uid), but URL-bar inspection shows two formats. Acceptable cost for the curator-rename-stability benefit.

### Neutral

- Default collection cannot be deleted by the user (UI hard-gate). Renaming it is fine. This is a constraint, not really a positive or negative — it's just the consequence of the stable-id strategy.
- Orphan `WordCorrection` rows after collection delete: harmless (the provider that would consume them no longer exists). A future cleanup pass can sweep; not in scope.

## References

- [Approved design plan](/Users/jcosta/.claude/plans/playful-frolicking-hopper.md) — two-round `/think` synthesis
- [Spec 048 reuse matrix](../../arkhe/specs/048-dictionary-collections/reuse-matrix.md)
- [Spec 048 data models](../../arkhe/specs/048-dictionary-collections/data-models.md)
- ADR-0011 — typed variant fields, corrections lane
- ADR-0014 — normative vs descriptive boundary (glossary stays separate)
- ADR-0018 — cspell-kea sunset cautionary tale on cross-consumer surfaces
- Spec 047 — predecessor dictionary workbench refresh (`arkhe/specs/047-dictionary-workbench-refresh/`)
- `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:39-48, 98-134` — the parallel pattern
