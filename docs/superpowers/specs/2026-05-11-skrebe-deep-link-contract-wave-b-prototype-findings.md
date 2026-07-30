# Wave B Prototype Findings — Colocated-Sidecar Round-Trip

**Date:** 2026-05-11
**Spec:** [`2026-05-11-skrebe-deep-link-contract-design.md`](./2026-05-11-skrebe-deep-link-contract-design.md) Wave B
**Prototype:** `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter-path-aware.prototype.test.ts`
**Status:** ✅ Design validated. Wave B plan can lock with minor adjustments.

---

## What the prototype exercised

A throwaway test file that constructs an in-memory nested File System Access stand-in, exercises an inline `loadByPath` / `saveByPath` pair against `drafts/microlearn/index.md` (and a deeper `lessons/01/intro.md`), and verifies:

- nested markdown loads with `meta.id = basename` and `meta.path = full path`
- nested markdown + colocated `<basename>.papia.json` loads with sidecar payload merged
- missing nested markdown returns `undefined`
- load → mutate → save → reload round-trips at depth without sidecar drift
- `meta.path` does **not** leak into the persisted sidecar
- `meta.path` does **not** leak into the markdown bytes
- brand-new nested file save uses `mkdir -p` semantics via the existing `writeFile(path)` machinery

**Result:** 7/7 tests passed first run. No design adjustments required.

---

## Findings that confirm the spec

### 1. `splitBundleSidecar` is structurally `path`-blind

`splitBundleSidecar` in `packages/text-core/src/bundle/sidecar.ts:117` reads exactly six bundle fields (`annotations`, `glossary`, `translationMemory`, `reviewLog`, `meta.title`, `meta.fileExtension`) plus the markdown body. It does **not** read `meta.path`. Adding `path?: string` to `BundleMeta` is therefore a no-op for the serializer — the in-memory-only guarantee promised by spec D1 is enforced by the existing whitelist, not by any new strip-on-write logic.

**Implication:** Wave B does not need to modify `splitBundleSidecar`. The Wave B plan's "schema change" task is reduced to a one-line addition in `BundleMeta`.

### 2. `validateBundle` is interface-typed and field-whitelisted

`BundleMeta` is a plain TypeScript interface; `validateBundle` in `packages/text-core/src/bundle/validate.ts` does hand-rolled runtime checks for specific fields only. Adding `meta.path` requires no Zod schema migration and no validator change. The field is silently tolerated today and will be type-safe once the interface gains it.

**Implication:** Wave B's schema change is the minimum-cost edit. No migration story, no `validateBundle` rewrite.

### 3. `writeFile(path)` already does `mkdir -p` at depth

The prototype's "brand-new nested file" test passed by calling `adapter.writeFile("lessons/01/intro.md", …)` into an empty root. The existing `resolveDirectory({ create: true })` machinery created the intermediate directories transparently.

**Implication:** Wave B's `save()` branch for `meta.path`-bearing bundles can route through `writeFile(path)` directly. No new directory-creation logic needed.

### 4. `readFile(path)` and `statFile(path)` work at any depth

Both methods accept POSIX relative paths today (`fs-adapter.ts:576-616`) and reach nested locations through `splitRelativePath` + `resolveDirectory({ create: false })`. The prototype reuses them without modification.

**Implication:** `loadByPath` and `statFile`-driven external-edit detection compose at depth with zero additional plumbing.

---

## Findings that adjust the Wave B plan (minor)

### 5. Two implementation paths for `loadByPath`; the production choice is style, not capability

The prototype proves `loadByPath` can be expressed using only the public path-aware adapter methods plus exported text-core helpers (`sidecarSchema`, `migrateSidecar`, `validateBundle`). That works but duplicates the `reconstructBundle` logic.

The production implementation has two paths, both valid:

- **(a) Refactor existing private helpers** (`readMarkdown`, `readSidecar`, `reconstructBundle` in `fs-adapter.ts`) to accept an arbitrary `FileSystemDirectoryHandle`. Then `loadByPath` resolves the parent directory via `resolveDirectory({ create: false })` and reuses them.
- **(b) Implement `loadByPath` against the public path-aware methods**, as the prototype does. Slight duplication of `reconstructBundle`, but localized in one new method.

**Recommendation:** (a). Reuse beats duplication, and the helpers already take a `dirHandle` argument — extracting them was the original design intent. Wave B's plan should call this out explicitly: the structural change is "extract + reuse," not "implement in parallel."

### 6. The prototype's reconstructed bundle was minimal — production needs the full glossary/TM merge

The prototype's `prototypeLoadByPath` populates `glossary: []` rather than merging sidecar `glossaryRefs` back into a `DocumentBundle.glossary` array. The existing root-level `reconstructBundle` does this merge (`fs-adapter.ts:292-326`). When Wave B reuses `reconstructBundle` for `loadByPath`, that merge comes along for free — but the Wave B plan should add a test case that exercises a nested bundle with non-empty `glossary` to lock the behavior down.

**Plan adjustment:** Add to Wave B's `fs-adapter.test.ts` task: "nested file with non-empty glossary round-trips via `loadByPath` → `save` → `loadByPath`."

### 7. `meta.fileExtension` semantics at depth

The prototype derives the extension from the file path itself when no sidecar is present, and trusts the sidecar's `fileExtension` override when one exists. Same logic as root-level today. No surprise.

But there's a subtle question Wave B should pin down: if `loadByPath("drafts/x.md")` finds a sidecar with `fileExtension: "mdx"`, should it prefer the sidecar override or treat the actual on-disk filename as authoritative? Root-level today prefers the sidecar (`reconstructBundle: sidecar?.fileExtension ?? extension`), which is benign because `save()` writes `<id>.<sidecar-ext>` and the next load picks up the right file. At depth, this still works as long as `save()` also derives extension from the bundle's `fileExtension`, not from `meta.path`. The prototype's `prototypeSaveByPath` does this correctly.

**Plan adjustment:** Wave B's `save()` task should explicitly state: when `meta.path` is set, the on-disk file written is `<dir>/<basename>.<meta.fileExtension>`, not `<dir>/<original-leaf>`. The path's extension is informational; the bundle's `fileExtension` is authoritative. Add a test where the path says `.md` but the bundle says `.mdx`, and assert the saved file is `.mdx`.

### 8. Delete-stale-sidecar at depth

The prototype does not exercise sidecar removal-on-empty (the existing root-level T-10 covers it). Wave B inherits the behavior automatically once `save()` is rerouted through `writeFile(path)` + an analogous `removeIfExists(path)`. No surprise — but Wave B's plan should include a test: "saving a nested bundle that empties its sidecar payload removes the colocated `.papia.json`."

---

## What the prototype did **not** validate

These remain open and either become later Wave B test cases or are handled in subsequent waves:

- **Rename at depth.** Not exercised. Wave B's `rename()` task already calls out same-directory-only semantics; a test there closes the loop.
- **External-edit detection at depth.** `useExternalEditDetection` calls `statFile(activeFilePath)`; the prototype proved `statFile` works at depth, but the hook itself wasn't run.
- **`handleSelectFile` unified navigation.** UI-layer behavior. Validated separately in Wave B's editor-page test task.
- **Permission errors at depth.** The fake-dir doesn't simulate `NotAllowedError` on `getDirectoryHandle()` traversal. Wave B's tests should add at least one case where a mid-path directory denies access, to confirm the existing `isPermissionError` wrapping (`fs-adapter.ts:243-265`) surfaces through to `loadByPath`.
- **`splitRelativePath` rejection cases under `loadByPath`.** `..` segments, absolute paths, empty strings. The existing private helper rejects them; Wave B should add tests at the `loadByPath` seam to confirm the rejection surfaces as a clear domain error rather than a bare `Error`.

---

## Net adjustments to the Wave B plan

When the plan is drafted, add these specific items to the appropriate tasks:

| Task                        | Adjustment                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema change               | Confirmed minimal: one line in `BundleMeta`. No Zod, no `validateBundle` change, no `splitBundleSidecar` change.                                               |
| `loadByPath` implementation | Recommend (a) refactor-and-reuse over (b) parallel implementation. Extract `readMarkdown`, `readSidecar`, `reconstructBundle` to accept arbitrary `dirHandle`. |
| `save()` at depth           | Test: extension override (`.md` path + `.mdx` bundle → `.mdx` file written).                                                                                   |
| `save()` at depth           | Test: empty-payload bundle removes the colocated sidecar.                                                                                                      |
| Tests                       | Test: nested bundle with non-empty `glossary` round-trips.                                                                                                     |
| Tests                       | Test: permission denial during `getDirectoryHandle()` traversal wraps in `FilesystemPermissionError`.                                                          |
| Tests                       | Test: `loadByPath` rejection cases (`..`, absolute, empty) surface a clear error.                                                                              |

None of these are blocking. All are additive on top of the spec's existing Wave B outline.

---

## Prototype file cleanup

`fs-adapter-path-aware.prototype.test.ts` should be **deleted** when Wave B's real tests subsume it — they will, by design. It is intentionally tagged in its header comment as throwaway. Do not let it land as permanent infrastructure; it duplicates `reconstructBundle` and `createFakeDir` in ways that drift from the production code's evolving shape.

Recommendation: keep the file in-tree only until Wave B's plan is locked; delete it on Wave B's first commit.

---

## References

- Prototype: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter-path-aware.prototype.test.ts`
- Spec: `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md`
- Production touchpoints surveyed:
  - `packages/skrebe-web/src/lib/storage/fs-adapter.ts:175` `walkDir`
  - `packages/skrebe-web/src/lib/storage/fs-adapter.ts:216-265` `splitRelativePath` + `resolveDirectory`
  - `packages/skrebe-web/src/lib/storage/fs-adapter.ts:357` `load(id)`
  - `packages/skrebe-web/src/lib/storage/fs-adapter.ts:576-616` `readFile` / `writeFile` / `statFile`
  - `packages/text-core/src/bundle/sidecar.ts:117` `splitBundleSidecar`
  - `packages/text-core/src/bundle/validate.ts:37-52` hand-rolled meta checks
  - `packages/text-core/src/bundle/types.ts:45` `BundleMeta` interface
