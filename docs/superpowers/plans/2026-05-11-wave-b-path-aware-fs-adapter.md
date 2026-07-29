# Wave B: Path-Aware FS Adapter + Editor Route Unification — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Skrebe's `FilesystemStorageAdapter` resolve, save, delete, and rename bundles at any folder depth — not just at the granted workspace root. Unify the editor route's bundle-load and FileTree-navigation paths so root and nested files share one code path. Add a one-time toast for IDB-mode users who arrive with a deep-link. Fix the latent `handleSelectFile` silent-data-divergence bug as a side-effect of the unification.

**Architecture:** Extract three private helpers in `fs-adapter.ts` (`readMarkdown`, `readSidecar`, `reconstructBundle`) — they already accept a `FileSystemDirectoryHandle` argument — so a new `loadByPath(path)` adapter method can compose them at any depth via `resolveDirectory({ create: false })`. Add `path?: string` to `BundleMeta` (one-line interface change; no Zod migration, no `validateBundle` change, no `splitBundleSidecar` change — proven by the Wave B prototype). `save()`, `delete()`, and `rename()` branch on `meta.path` presence: path-set → operate at the nested location via existing `splitRelativePath` + `resolveDirectory({ create: true })` machinery; path-unset → existing root-only behavior. The editor route mounts via `loadByPath` when `?file=` is present, drops the `path.includes("/")` branch in `handleSelectFile`, and migrates rename URL construction to the Wave A helper. IDB adapter throws `NotSupportedError` for `loadByPath`, matching its posture on the other path-based methods.

**Tech Stack:** TypeScript (strict), Vitest, React 19, Next.js 16. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md` Wave B

**Prototype findings:** `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-wave-b-prototype-findings.md`

**Depends on:** Wave A merged — `buildSkrebeEditorUrl` and `parseSkrebeEditorUrl` must be exported from `@papia/text-core`. Tasks 12 + 14 import them.

**Reference during implementation:** `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter-path-aware.prototype.test.ts` — the throwaway prototype validates the design and shows the exact load → save → reload round-trip shape. **Delete it in Task 16.**

---

## File Structure

| File                                                                                                            | Action     | Responsibility                                                                                    |
| --------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| `packages/text-core/src/bundle/types.ts`                                                                        | Modify     | Add `path?: string` to `BundleMeta`                                                               |
| `packages/text-core/src/bundle/__tests__/types.test.ts` (or extend existing validate test)                      | Modify     | Confirm `meta.path` round-trips through `validateBundle`                                          |
| `packages/text-core/src/bundle/sidecar.test.ts`                                                                 | Modify     | Lock: `splitBundleSidecar` does not write `meta.path` into the sidecar                            |
| `packages/skrebe-web/src/lib/storage/adapter.ts`                                                                | Modify     | Add `loadByPath(path)` to `StorageAdapter` interface                                              |
| `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                                                             | Modify     | Extract helpers; implement `loadByPath`; branch `save`/`delete`/`rename` on `meta.path`           |
| `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                                                            | Modify     | Throw `NotSupportedError` from `loadByPath`                                                       |
| `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`                                              | Modify     | Add nested-path tests (7 cases from prototype findings + existing parity)                         |
| `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts`                                             | Modify     | Confirm `loadByPath` throws `NotSupportedError`                                                   |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                                                        | Modify     | Branch bundle-load on `?file=`; unify `handleSelectFile`; rename URL via Wave A helper; IDB toast |
| `packages/skrebe-web/src/app/(app)/editor/[id]/__tests__/page.test.tsx` (if exists, else extend FileTree tests) | Modify     | Cover unified `handleSelectFile` navigation                                                       |
| `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter-path-aware.prototype.test.ts`                         | **Delete** | Throwaway prototype; real tests subsume it                                                        |

---

## Sequencing rationale

Schema-first → adapter contract → adapter implementation → editor route. The order isolates failure modes: schema/contract changes are reviewable in isolation; adapter implementation surfaces FS-Access edge cases before the route layer; editor-route work runs against a green adapter test suite. Each phase is a natural review checkpoint.

---

## Phase 1 — Schema + adapter contract

### Task 1: Add `path?: string` to `BundleMeta`

**Files:**

- Modify: `packages/text-core/src/bundle/types.ts`

- [ ] **Step 1: Add the field after `fileExtension`**

```diff
   /**
    * On-disk file extension (FS mode only). Defaults to "md" when undefined.
    * Persisted via the sidecar so `.mdx` files round-trip without being
    * silently rewritten as `.md` (see fs-adapter `save()` and `rename()`).
    */
   fileExtension?: 'md' | 'mdx';
+
+  /**
+   * Workspace-relative POSIX path (FS mode only). Set by
+   * `StorageAdapter.loadByPath()` to mark a bundle that was loaded from a
+   * nested location. **In-memory only — must NOT be persisted in the
+   * sidecar.** The serializer (`splitBundleSidecar`) is structurally
+   * `path`-blind: it reads a fixed field whitelist that excludes this
+   * field, so the in-memory-only guarantee is enforced by the existing
+   * serializer's shape. When present, `save()`/`delete()`/`rename()`
+   * operate at the nested location; when absent, they operate at the
+   * workspace root (legacy behavior).
+   */
+  path?: string;
 }
```

- [ ] **Step 2: Add a sidecar exclusion test**

Modify `packages/text-core/src/bundle/sidecar.test.ts`. Add a test that locks the structural guarantee:

```typescript
import { splitBundleSidecar } from "./sidecar";
// ... existing imports ...

describe("splitBundleSidecar — meta.path exclusion", () => {
  it("does not write meta.path into the sidecar payload", () => {
    const { sidecar } = splitBundleSidecar({
      version: BUNDLE_VERSION,
      meta: {
        id: "index",
        title: "Microlearning Lesson 1", // forces sidecar via title != id
        createdAt: "2026-05-01T00:00:00Z",
        updatedAt: "2026-05-01T00:00:00Z",
        targetLanguage: LANGUAGE.KRIOLU,
        dialect_preference: "general",
        path: "drafts/microlearn/index.md",
      },
      target: { text: "Texto" },
      reviewLog: [],
      versions: [],
      glossary: [],
    });
    expect(sidecar).toBeDefined();
    expect(sidecar).not.toHaveProperty("path");
    expect(JSON.stringify(sidecar)).not.toContain("drafts/microlearn/index.md");
  });
});
```

- [ ] **Step 3: Run text-core tests and confirm they pass**

```bash
pnpm -C packages/text-core test sidecar
```

No `validateBundle` change needed — the hand-rolled validator at `packages/text-core/src/bundle/validate.ts:37-52` only checks specific fields and naturally tolerates `meta.path` (proven by the Wave B prototype). No Zod migration. No `splitBundleSidecar` change.

---

### Task 2: Extract `readMarkdown` / `readSidecar` reuse seam

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts`

These helpers already take a `FileSystemDirectoryHandle` argument (lines 57–107). They are already reusable at any depth. No code change needed — but **before extending the interface in Task 3**, confirm by reading the helpers and noting in this plan that no refactor is required.

- [ ] **Step 1: Read `fs-adapter.ts:57-107`** and confirm `readMarkdown(dirHandle, id)` and `readSidecar(dirHandle, id)` are already directory-handle-parameterized.

- [ ] **Step 2: Confirm `reconstructBundle(id, …, sidecar)` at line 292 is directory-handle-agnostic** — it only reads from its arguments, no `this.dirHandle` access.

- [ ] **Step 3: No production code change.** Proceed to Task 3.

If during reading you discover one of these helpers does close over `this.dirHandle`, surface as a finding and refactor before Task 4.

---

### Task 3: Add `loadByPath` to the `StorageAdapter` interface

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/adapter.ts`

- [ ] **Step 1: Add the method to the interface**

```diff
 export interface StorageAdapter {
   load(id: string): Promise<DocumentBundle | undefined>;

+  /**
+   * Load a bundle by workspace-relative POSIX path. Resolves the markdown
+   * file at `path` and the colocated `<dir>/<basename>.papia.json` sidecar
+   * (if any), and reconstructs a `DocumentBundle` with `meta.id` set to the
+   * basename without extension and `meta.path` set to the input path.
+   *
+   * The presence of `meta.path` on the returned bundle is the in-memory
+   * marker that downstream `save()` / `delete()` / `rename()` calls branch
+   * on to operate at the nested location.
+   *
+   * Returns `undefined` when the markdown file does not exist. Throws
+   * `FilesystemPermissionError` on permission failures at any directory
+   * level. Rejects absolute paths and `..` segments via the existing
+   * `splitRelativePath` invariants (surfaced as `Error`).
+   *
+   * IDB-mode adapters throw `NotSupportedError`.
+   */
+  loadByPath(path: string): Promise<DocumentBundle | undefined>;
+
   save(bundle: DocumentBundle): Promise<void>;
   ...
 }
```

- [ ] **Step 2: Stub `loadByPath` in `IndexedDBStorageAdapter`**

```typescript
// packages/skrebe-web/src/lib/storage/idb-adapter.ts

async loadByPath(_path: string): Promise<DocumentBundle | undefined> {
  throw new NotSupportedError("loadByPath", "idb");
}
```

- [ ] **Step 3: Add the IDB-mode rejection test**

```typescript
// packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts

it("throws NotSupportedError on loadByPath", async () => {
  const adapter = new IndexedDBStorageAdapter();
  await expect(adapter.loadByPath("drafts/x.md")).rejects.toBeInstanceOf(
    NotSupportedError
  );
});
```

- [ ] **Step 4: Stub `loadByPath` in `FilesystemStorageAdapter`** with a `throw new Error("not implemented")` placeholder so the interface compiles. Task 4 fills it in.

```typescript
// packages/skrebe-web/src/lib/storage/fs-adapter.ts

async loadByPath(_path: string): Promise<DocumentBundle | undefined> {
  throw new Error("loadByPath not yet implemented");
}
```

- [ ] **Step 5: Confirm both packages compile**

```bash
pnpm -C packages/skrebe-web typecheck
```

---

## Phase 2 — `loadByPath` implementation

### Task 4: Write failing tests for `FilesystemStorageAdapter.loadByPath`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`

The existing test file's `createFakeDir` helper is flat. **Extend it** to support nested directories — the prototype file (`fs-adapter-path-aware.prototype.test.ts:74-160`) shows the exact shape. Lift the nested-fake-dir helpers (`createNestedFakeDir`, `seedFile`, `listAllFiles`) into the existing test file (or, if the existing file is getting unwieldy, into a new `__tests__/fake-dir.ts` helper module so both flat and nested tests share it). The flat `createFakeDir` should be preserved or replaced with a thin wrapper around `createNestedFakeDir` that pre-seeds only root files.

- [ ] **Step 1: Extend the fake-dir helper to support `getDirectoryHandle` and recursive `values()`**

Mirror `prototypeLoadByPath`'s setup. Verify by running the existing root-level tests against the new helper — they should still pass unchanged.

- [ ] **Step 2: Add `loadByPath` test cases**

```typescript
describe("FilesystemStorageAdapter — loadByPath()", () => {
  it("loads a nested markdown file with no sidecar", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "# Mikrolerni\n\nOlá mundu");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");

    expect(bundle).toBeDefined();
    expect(bundle!.meta.id).toBe("index");
    expect(bundle!.meta.title).toBe("index");
    expect(bundle!.meta.path).toBe("drafts/microlearn/index.md");
    expect(bundle!.target?.text).toBe("# Mikrolerni\n\nOlá mundu");
  });

  it("loads a nested markdown + colocated sidecar", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "Texto");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify({
        sidecarVersion: SIDECAR_VERSION,
        title: "Lição 1",
        annotations: [],
        glossaryRefs: [],
        tmPointers: [],
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-05-01T10:00:00Z" },
        ],
      })
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");
    expect(bundle!.meta.title).toBe("Lição 1");
    expect(bundle!.reviewLog).toHaveLength(1);
    expect(bundle!.meta.path).toBe("drafts/microlearn/index.md");
  });

  it("loads a root-level markdown with meta.path set", async () => {
    const root = createNestedFakeDir({ "intro.md": "Texto" });
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("intro.md");
    expect(bundle!.meta.id).toBe("intro");
    expect(bundle!.meta.path).toBe("intro.md");
  });

  it("returns undefined when the markdown is missing at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/other.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    expect(
      await adapter.loadByPath("drafts/microlearn/index.md")
    ).toBeUndefined();
  });

  it("returns undefined when an intermediate directory is missing", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    expect(
      await adapter.loadByPath("drafts/microlearn/index.md")
    ).toBeUndefined();
  });

  it("loads a nested .mdx file and propagates the extension", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.mdx", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.mdx");
    expect(bundle!.meta.fileExtension).toBe("mdx");
  });

  it("merges a non-empty glossary from the sidecar at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify({
        sidecarVersion: SIDECAR_VERSION,
        annotations: [],
        glossaryRefs: [{ id: "g1" }, { id: "g2" }],
        tmPointers: [],
        reviewLog: [],
      })
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");
    // glossary refs are hydrated against IDB at the editor layer; the
    // adapter surfaces the raw id list shape.
    expect(bundle!.glossary.length).toBeGreaterThan(0);
  });

  it("rejects absolute paths", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("/etc/passwd")).rejects.toThrow(
      /relative/i
    );
  });

  it("rejects parent-traversal segments", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("drafts/../escape.md")).rejects.toThrow(
      /\.\./
    );
  });

  it("rejects empty paths", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("")).rejects.toThrow(/empty/i);
  });

  it("wraps permission failures during traversal", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    // Deny on getDirectoryHandle so the traversal trips before reaching the leaf.
    // Implementation detail: mirror the existing deny mechanism used in
    // createFakeDir for getFileHandle.
    root.deny("getDirectoryHandle");

    await expect(
      adapter.loadByPath("drafts/microlearn/index.md")
    ).rejects.toBeInstanceOf(FilesystemPermissionError);
  });
});
```

- [ ] **Step 3: Run and confirm all tests fail** (`loadByPath` is the placeholder throw from Task 3).

---

### Task 5: Implement `loadByPath`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts`

- [ ] **Step 1: Replace the placeholder with the real implementation**

```typescript
async loadByPath(path: string): Promise<DocumentBundle | undefined> {
  // Reject malformed paths early — same invariants as readFile/writeFile.
  const { parents, leaf } = splitRelativePath(path);

  // Resolve the parent directory; missing dir → return undefined (matches
  // the "markdown is missing" contract). Permission errors surface as
  // FilesystemPermissionError via the existing resolveDirectory wrapping.
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await resolveDirectory(this.dirHandle, parents, { create: false });
  } catch (err) {
    if (isNotFoundError(err)) return undefined;
    throw err;
  }

  // Derive basename + canonical id from the leaf. readMarkdown probes
  // .md then .mdx, so passing the basename without extension matches the
  // existing root-level contract.
  const basename = leaf.replace(MD_RE, "");

  const md = await readMarkdown(dir, basename);
  if (!md) return undefined;

  const sidecar = await readSidecar(dir, basename);
  const bundle = reconstructBundle(
    basename,
    md.text,
    md.lastModified,
    md.extension,
    sidecar
  );

  // Wave B in-memory marker — must NOT round-trip through sidecar. The
  // serializer is structurally path-blind (sidecar.test.ts locks this).
  return { ...bundle, meta: { ...bundle.meta, path } };
}
```

- [ ] **Step 2: Run tests and confirm all `loadByPath` cases pass** (`pnpm -C packages/skrebe-web test fs-adapter`).

- [ ] **Step 3: Run the existing root-level test suite** to confirm no regression. The flat helpers should still work because `createNestedFakeDir` is a superset.

---

## Phase 3 — Path-aware `save` / `delete` / `rename`

### Task 6: Write failing tests for nested `save()`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`

- [ ] **Step 1: Add the test block**

```typescript
describe("FilesystemStorageAdapter — save() with meta.path", () => {
  function makeNestedBundle(
    path: string,
    overrides?: Partial<DocumentBundle>
  ): DocumentBundle {
    const leaf = path.split("/").pop()!;
    const id = leaf.replace(/\.(md|mdx)$/i, "");
    return {
      version: BUNDLE_VERSION,
      meta: {
        id,
        title: id,
        createdAt: "2026-04-01T00:00:00Z",
        updatedAt: "2026-04-01T00:00:00Z",
        targetLanguage: LANGUAGE.KRIOLU,
        dialect_preference: "general",
        fileExtension: "md",
        path,
      },
      target: { text: "Texto" },
      reviewLog: [],
      versions: [],
      glossary: [],
      ...overrides,
    };
  }

  it("writes the markdown at the nested location", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(makeNestedBundle("drafts/microlearn/index.md"));

    expect(listAllFiles(root)).toContain("drafts/microlearn/index.md");
    expect(listAllFiles(root)).not.toContain("index.md");
  });

  it("creates intermediate directories on first save (mkdir -p)", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(makeNestedBundle("lessons/01/intro.md"));
    expect(listAllFiles(root)).toContain("lessons/01/intro.md");
  });

  it("writes the sidecar colocated with the markdown when payload appears", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/microlearn/index.md", {
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );

    expect(listAllFiles(root)).toContain("drafts/microlearn/index.papia.json");
    expect(listAllFiles(root)).not.toContain("index.papia.json");
  });

  it("removes the colocated sidecar when payload empties (T-10 parity)", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/x.md", {
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );
    expect(listAllFiles(root)).toContain("drafts/x.papia.json");

    await adapter.save(makeNestedBundle("drafts/x.md", { reviewLog: [] }));
    expect(listAllFiles(root)).not.toContain("drafts/x.papia.json");
    expect(listAllFiles(root)).toContain("drafts/x.md");
  });

  it("honors meta.fileExtension over the path extension", async () => {
    // Path says .md, bundle says .mdx. The bundle's fileExtension is
    // authoritative — the on-disk file is written as .mdx.
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/x.md", {
        meta: {
          ...makeNestedBundle("drafts/x.md").meta,
          fileExtension: "mdx",
        },
      })
    );

    expect(listAllFiles(root)).toContain("drafts/x.mdx");
    expect(listAllFiles(root)).not.toContain("drafts/x.md");
  });

  it("does not leak meta.path into the persisted markdown or sidecar", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/microlearn/index.md", {
        meta: {
          ...makeNestedBundle("drafts/microlearn/index.md").meta,
          title: "Custom Title",
        },
      })
    );

    const md = root.subdirs
      .get("drafts")!
      .subdirs.get("microlearn")!
      .files.get("index.md")!.content;
    expect(md).toBe("Texto");
    expect(md).not.toContain("drafts/microlearn/index.md");

    const sidecarText = root.subdirs
      .get("drafts")!
      .subdirs.get("microlearn")!
      .files.get("index.papia.json")!.content;
    const parsed = JSON.parse(sidecarText);
    expect(parsed).not.toHaveProperty("path");
    expect(JSON.stringify(parsed)).not.toContain("microlearn");
  });
});

describe("FilesystemStorageAdapter — save() without meta.path (regression)", () => {
  it("still writes at the workspace root", async () => {
    // Existing AC-3.4/5.2 behavior preserved when meta.path is absent.
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);
    await adapter.save(makeBundle()); // existing makeBundle, no meta.path
    expect(listAllFiles(root)).toContain("doc1.md");
  });
});
```

- [ ] **Step 2: Run and confirm the nested cases fail** (save still writes at root).

---

### Task 7: Implement nested `save()`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts`

- [ ] **Step 1: Branch `save()` on `meta.path`**

```typescript
async save(bundle: DocumentBundle): Promise<void> {
  const updated: DocumentBundle = {
    ...bundle,
    meta: {
      ...bundle.meta,
      updatedAt: new Date().toISOString(),
    },
  };
  const { markdown, sidecar } = splitBundleSidecar(updated);
  const ext: FileExtension = updated.meta.fileExtension ?? "md";
  const id = updated.meta.id;

  if (updated.meta.path) {
    // Path-aware branch — resolve the parent directory once and write both
    // markdown + sidecar at the nested location. Path's extension is
    // informational; meta.fileExtension is authoritative for the on-disk
    // filename (so a sidecar with fileExtension="mdx" wins over a path
    // ending in .md, mirroring the root-level reconstructBundle contract).
    const { parents } = splitRelativePath(updated.meta.path);
    const dir = await resolveDirectory(this.dirHandle, parents, {
      create: true,
    });

    await writeFile(dir, `${id}.${ext}`, markdown);

    if (sidecar) {
      await writeFile(
        dir,
        `${id}.papia.json`,
        JSON.stringify(sidecar, null, 2)
      );
    } else {
      await removeIfExists(dir, `${id}.papia.json`);
    }

    // If meta.fileExtension differs from the path's extension (e.g. path
    // said .md but the bundle says .mdx), the old file at the path-derived
    // extension must be removed to avoid leaving stale duplicates.
    const leaf = updated.meta.path.split("/").pop() ?? "";
    const pathExt = /\.mdx$/i.test(leaf) ? "mdx" : "md";
    if (pathExt !== ext) {
      await removeIfExists(dir, `${id}.${pathExt}`);
    }
    return;
  }

  // Root-level branch — unchanged from existing behavior.
  await writeFile(this.dirHandle, `${id}.${ext}`, markdown);
  if (sidecar) {
    await writeFile(
      this.dirHandle,
      `${id}.papia.json`,
      JSON.stringify(sidecar, null, 2)
    );
  } else {
    await removeIfExists(this.dirHandle, `${id}.papia.json`);
  }
}
```

- [ ] **Step 2: Run tests and confirm all `save()` cases pass** — both new nested and existing root-level.

---

### Task 8: Path-aware `delete()`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/adapter.ts`
- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts`
- Modify: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`

Current `delete(id)` takes only an id. For nested bundles, callers know the path. Two viable signatures:

- **(a) Add overload:** `delete(id: string, opts?: { path?: string }): Promise<void>`.
- **(b) New method:** `deleteByPath(path: string): Promise<void>`.

**Choose (a).** It's strictly additive on existing call sites (no flag = root-level, mirrors today's behavior). Match the existing pattern where `meta.path` presence drives the branching, even though the bundle is gone by the time delete is called.

- [ ] **Step 1: Extend the interface**

```diff
-  delete(id: string): Promise<void>;
+  /**
+   * Delete a bundle by ID. No-op if the bundle does not exist.
+   *
+   * In FS mode, when `opts.path` is set, the markdown + sidecar are
+   * removed from that path's parent directory. When `opts.path` is
+   * absent, the operation targets the workspace root (legacy behavior).
+   */
+  delete(id: string, opts?: { path?: string }): Promise<void>;
```

- [ ] **Step 2: Update IDB stub** — accept the optional second arg and ignore it (IDB has no concept of paths; `opts.path` is silently no-op).

- [ ] **Step 3: Implement in FS adapter**

```typescript
async delete(id: string, opts?: { path?: string }): Promise<void> {
  const dir = opts?.path
    ? await resolveDirectory(
        this.dirHandle,
        splitRelativePath(opts.path).parents,
        { create: false }
      )
    : this.dirHandle;
  await removeIfExists(dir, `${id}.md`);
  await removeIfExists(dir, `${id}.mdx`);
  await removeIfExists(dir, `${id}.papia.json`);
}
```

If `resolveDirectory` throws `NotFoundError` (parent dir gone), surface as no-op — matches the "delete is idempotent" contract.

- [ ] **Step 4: Add tests**

```typescript
describe("FilesystemStorageAdapter — delete() with path", () => {
  it("removes markdown + sidecar at the nested location", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    seedFile(root, "drafts/microlearn/index.papia.json", "{}");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.delete("index", { path: "drafts/microlearn/index.md" });

    expect(listAllFiles(root)).not.toContain("drafts/microlearn/index.md");
    expect(listAllFiles(root)).not.toContain(
      "drafts/microlearn/index.papia.json"
    );
  });

  it("is a no-op when the nested directory does not exist", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(
      adapter.delete("index", { path: "drafts/microlearn/index.md" })
    ).resolves.toBeUndefined();
  });

  it("still targets the root when opts.path is absent", async () => {
    const root = createNestedFakeDir({ "x.md": "y" });
    const adapter = new FilesystemStorageAdapter(root.handle);
    await adapter.delete("x");
    expect(listAllFiles(root)).not.toContain("x.md");
  });
});
```

- [ ] **Step 5: Run tests and confirm**.

---

### Task 9: Same-directory `rename()` at depth

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts`
- Modify: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`

- [ ] **Step 1: Update `rename()` to branch on the loaded bundle's `meta.path`**

The current `rename(oldId, newTitle)` loads via `this.load(oldId)`. For nested bundles, the caller must have loaded the bundle via `loadByPath()` to know the path — but `rename()` re-loads. Two options:

- **(a) Add overload:** `rename(oldId: string, newTitle: string, opts?: { path?: string })`.
- **(b) Caller responsibility:** require callers to pass the current path when nested.

**Choose (a).** Same pattern as Task 8.

```typescript
async rename(
  oldId: string,
  newTitle: string,
  opts?: { path?: string }
): Promise<{ newId: string; newPath: string | null }> {
  const newId = slugifyTitle(newTitle);
  if (!newId) {
    throw new Error("Title produces empty slug");
  }
  if (newTitle.includes("/")) {
    throw new Error("Cross-directory rename is not supported");
  }

  if (opts?.path) {
    const { parents } = splitRelativePath(opts.path);
    const dir = await resolveDirectory(this.dirHandle, parents, {
      create: false,
    });
    const ext = await detectMarkdownExtension(dir, oldId);
    if (ext === undefined) {
      throw new Error(`Cannot rename: no markdown file at "${opts.path}"`);
    }

    // Same-dir rename. Load via loadByPath to get the current bundle,
    // adjust meta.id / title / path, write at the new path, then remove
    // the old leaf.
    const bundle = await this.loadByPath(opts.path);
    if (!bundle) {
      throw new Error(`Cannot rename: bundle at "${opts.path}" not found`);
    }
    if (newId === oldId) {
      // Title-only update — save in place.
      const updated: DocumentBundle = {
        ...bundle,
        meta: { ...bundle.meta, title: newTitle, fileExtension: ext },
      };
      await this.save(updated);
      const parentDir = parents.join("/");
      const newPath = parentDir
        ? `${parentDir}/${newId}.${ext}`
        : `${newId}.${ext}`;
      return { newId, newPath };
    }

    // Collision check in the same directory.
    if ((await detectMarkdownExtension(dir, newId)) !== undefined) {
      throw new FileExistsError(newId);
    }

    const parentDir = parents.join("/");
    const newPath = parentDir
      ? `${parentDir}/${newId}.${ext}`
      : `${newId}.${ext}`;

    const renamed: DocumentBundle = {
      ...bundle,
      meta: {
        ...bundle.meta,
        id: newId,
        title: newTitle,
        fileExtension: ext,
        path: newPath,
      },
    };
    await this.save(renamed);

    // Two-phase: remove the old files only after the new ones are written.
    await removeIfExists(dir, `${oldId}.md`);
    await removeIfExists(dir, `${oldId}.mdx`);
    await removeIfExists(dir, `${oldId}.papia.json`);

    return { newId, newPath };
  }

  // Existing root-level branch — unchanged.
  // ... (preserve current rename() body verbatim) ...
}
```

- [ ] **Step 2: Add tests** for: same-dir rename moves both `.md` and `.papia.json` within the directory; collision in the same directory throws `FileExistsError`; slash-in-title throws "Cross-directory rename" error; title-only update preserves the file in place.

- [ ] **Step 3: Run tests and confirm**.

---

## Phase 4 — Editor route

### Task 10: Branch bundle load on `?file=` presence

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

- [ ] **Step 1: Update the bundle-load effect (lines 260–298)**

Use the existing `activeFilePath` state (which already mirrors `?file=`) to decide between `load(bundleId)` and `loadByPath(activeFilePath)`.

```typescript
useEffect(() => {
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      // Wave B: FS-mode deep-links resolve via loadByPath when ?file= is
      // present. activeFilePath mirrors ?file= for FS mode (see
      // active-file derivation effect below). IDB mode falls through to
      // load(bundleId) — the in-page IDB toast (Task 13) explains why
      // ?file= is non-actionable there.
      const useLoadByPath = storageMode === "fs" && activeFilePath !== null;
      const loaded = useLoadByPath
        ? await adapter.loadByPath(activeFilePath)
        : await adapter.load(bundleId);
      // ... rest of the effect unchanged
    } catch (err) {
      // ... unchanged
    } finally {
      setLoading(false);
    }
  };
  load();
}, [bundleId, adapter, storageMode, activeFilePath]);
```

**Subtlety:** the existing effect depends on `[bundleId, adapter]`. Adding `activeFilePath` as a dep means the effect re-runs when the user navigates to a different `?file=` within the same bundleId. That's the intended behavior for FileTree clicks, but it does mean every navigation triggers a re-load — confirm this matches today's behavior for root-level navigation (existing `handleSelectFile` does `router.push(/editor/<newId>)` which changes `bundleId` and triggers the effect anyway).

- [ ] **Step 2: Run skrebe-web tests** and confirm no regression.

- [ ] **Step 3: Manual smoke**

```bash
pnpm dev:web
```

- Visit `/editor/<existing-root-id>` — should load via `load(id)`.
- Visit `/editor/index?file=drafts/microlearn/index.md` against a real FS-mode workspace — should load the nested file with `meta.title` from the sidecar.

---

### Task 11: Unify `handleSelectFile` — drop the `path.includes("/")` branch

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

This is the latent silent-data-divergence bug the spec called out.

- [ ] **Step 1: Replace the conditional with a single navigation path**

Today (lines 562–577 approx):

```typescript
function handleSelectFile(path: string) {
  const isRootLevel = !path.includes("/");
  if (isRootLevel) {
    const id = bundleIdFromPath(path);
    router.push(
      `/editor/${encodeURIComponent(id)}?file=${encodeURIComponent(path)}`
    );
  } else {
    // nested: only update ?file=, leave bundleId pointing at the wrong bundle
    setActiveFile(path);
  }
}
```

After:

```typescript
function handleSelectFile(path: string) {
  // Wave B: root and nested files share the same navigation path. The
  // bundle-load effect resolves via loadByPath() whenever ?file= is set,
  // so the route segment can stay informational. Captures session state
  // for the previous active file before navigating, matching the
  // bundleId-change effect's pattern.
  captureSessionStateForActive();
  const basename = path
    .split("/")
    .pop()!
    .replace(/\.(md|mdx)$/i, "");
  router.push(
    buildSkrebeEditorUrl({ filePath: path }).replace(/^https?:\/\/[^/]+/, "")
  ); // keep same-origin
}
```

Note: `buildSkrebeEditorUrl` produces an absolute URL; the router needs a path. Strip the origin (or, cleaner, add a helper export to `@papia/text-core` like `buildSkrebeEditorPath` — consider as a Wave A follow-up if the pattern repeats).

- [ ] **Step 2: Cover with a FileTree-integration test**

```typescript
it("navigates with both <basename> route segment and ?file= for nested clicks", async () => {
  // ... mount editor with adapter that returns nested files in listFiles ...
  // Click on "drafts/microlearn/index.md"
  // Assert router.push was called with "/editor/index?file=drafts%2Fmicrolearn%2Findex.md"
});

it("renders the correct bundle's metadata after a nested click", async () => {
  // Regression test for the silent-data-divergence bug.
  // Pre-Wave-B: editor would render the wrong bundle's sidecar / review log.
  // Post-Wave-B: editor renders the bundle loaded from the clicked path.
});
```

- [ ] **Step 3: Run tests and manual smoke**.

---

### Task 12: Migrate rename URL update to `buildSkrebeEditorUrl`

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

- [ ] **Step 1: Find both rename URL-update call sites** (lines 572 and 656 in the current file; line numbers may have shifted after Task 10/11 edits — grep for `?file=${encodeURIComponent`).

- [ ] **Step 2: Replace with Wave A helper**

```typescript
// Before
router.push(
  `/editor/${encodeURIComponent(newId)}?file=${encodeURIComponent(newPath)}`
);

// After
router.push(
  buildSkrebeEditorUrl({ filePath: newPath }).replace(/^https?:\/\/[^/]+/, "")
);
```

- [ ] **Step 3: Add a unit test** asserting the post-rename URL matches the canonical Wave A shape.

---

### Task 13: IDB-mode `?file=` arrival toast

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

- [ ] **Step 1: Add a one-time toast in the active-file derivation effect (lines 343–356 approx)**

```typescript
useEffect(() => {
  if (storageMode === "fs") {
    // ... existing FS-mode derivation unchanged
    return;
  }
  // IDB mode: ?file= is non-actionable. Surface a non-blocking toast
  // exactly once per route mount so the user understands why their
  // deep-link is being ignored.
  const fromUrl = getActiveFile();
  if (fromUrl) {
    toast(
      "Deep-link requires filesystem mode — opening the bundle by ID instead.",
      { id: "idb-deeplink-fallback" } // sonner dedupes by id
    );
    clearActiveFile();
  }
  setActiveFilePath(null);
}, [storageMode, bundleId]);
```

- [ ] **Step 2: Add a unit test**: render the editor in IDB mode with `?file=` set; assert toast.show was called once and `setActiveFilePath(null)` ran.

---

## Phase 5 — Verification + housekeeping

### Task 14: Full repo regression

- [ ] **Step 1: Build all packages**

```bash
pnpm build:core && pnpm build:web
```

- [ ] **Step 2: Run all tests**

```bash
pnpm test:core && pnpm test:web
```

- [ ] **Step 3: Lint**

```bash
pnpm lint
```

- [ ] **Step 4: Typecheck**

```bash
pnpm -C packages/skrebe-web typecheck && pnpm -C packages/text-core typecheck
```

---

### Task 15: End-to-end smoke against a real FS workspace

- [ ] **Step 1: Create a representative fixture on disk** (outside the repo, e.g. `~/Desktop/papia-smoke-b/`):

```
papia-smoke-b/
├── intro.md
├── drafts/
│   ├── cheatsheet.md
│   └── microlearn/
│       ├── index.md
│       └── index.papia.json   (with title="Microlearning Lesson 1")
└── lessons/
    └── 01/
        └── intro.md
```

- [ ] **Step 2: Boot the dev server**: `pnpm dev:web`.

- [ ] **Step 3: Grant the workspace handle** via the existing "Open folder" UI to `~/Desktop/papia-smoke-b/`.

- [ ] **Step 4: Validate**:

- Navigate to `/editor/cheatsheet?file=drafts%2Fcheatsheet.md` — loads root-of-subdir file.
- Navigate to `/editor/index?file=drafts%2Fmicrolearn%2Findex.md` — loads with title "Microlearning Lesson 1" (from sidecar).
- Navigate to `/editor/intro?file=lessons%2F01%2Fintro.md` — loads, save edits, reload page, edits persist.
- Click around the FileTree — both root-level and nested clicks land on the correct bundle (no silent-data-divergence).
- Rename a nested bundle via the title bar — file moves within the same directory; URL updates; reload from the new URL works.
- Visit `/editor/anything?file=drafts/cheatsheet.md` after switching to IDB mode — toast appears, editor falls back to `load(anything)`.

- [ ] **Step 5: Document any surprises** in the spec's "Open questions" section before merging.

---

### Task 16: Housekeeping

- [ ] **Step 1: Delete the prototype file**

```bash
rm packages/skrebe-web/src/lib/storage/__tests__/fs-adapter-path-aware.prototype.test.ts
```

Confirm tests still pass without it (`pnpm -C packages/skrebe-web test`).

- [ ] **Step 2: Add a release note** to `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md` Wave B section: "Pipeline-app can now revert its 'only emit Skrebe links for root-level files' workaround. Cross-repo coordination: notify the pipeline-app maintainer on Wave B merge."

- [ ] **Step 3: Optional — update `pipeline-app/CLAUDE.md` Shared Contracts table** (separate repo, only if you have write access in this session). Otherwise, leave a TODO in the spec's release note.

---

## Done criteria

- `BundleMeta.path?: string` exists; `splitBundleSidecar` does not persist it (locked by sidecar exclusion test).
- `StorageAdapter.loadByPath(path)` exists on the interface; FS adapter implements it; IDB adapter throws `NotSupportedError`.
- FS adapter `save()`, `delete()`, `rename()` branch on `meta.path` / `opts.path` and operate at the nested location.
- Editor route mounts via `loadByPath` when `?file=` is present; falls back to `load(id)` otherwise.
- `handleSelectFile` unified — no `path.includes("/")` branch; root and nested clicks share one navigation path; latent silent-data-divergence bug fixed.
- IDB-mode `?file=` arrival surfaces a one-time toast.
- Rename URL updates route through `buildSkrebeEditorUrl` (Wave A helper).
- Prototype file deleted.
- All tests pass; full manual smoke completed against a real FS workspace.
- Spec release note prompts pipeline-app coordination.

---

## Rollback story

If Wave B needs to revert:

1. Revert the editor route changes (Tasks 10–13) — `loadByPath` calls disappear, `handleSelectFile` returns to the `path.includes("/")` branch, IDB toast removed. This alone unblocks any deep-link regression; pipeline-app's "root-level only" workaround keeps the system safe.
2. Revert `save()` / `delete()` / `rename()` branching (Tasks 7–9). The adapter goes back to root-only writes.
3. Revert `loadByPath` (Tasks 3–5). The interface contracts.
4. `BundleMeta.path?` can stay tolerated in the schema for forward compat — no migration risk.

Each task is independently revertable. The order matches the reverse of implementation order.
