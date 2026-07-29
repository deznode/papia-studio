# Skrebe Deep-Link Contract — Design

**Date:** 2026-05-11
**Status:** Implemented — Waves A/B merged to `main` 2026-05-12 (`39d5f1f`); Wave C complete on `feat/skrebe-deep-link-contract-wave-c`, pending merge. See "Post-implementation findings" below.
**Source retro:** [`skola-claude-plugins/docs/retrospectives/2026-05-11-spec-031-skrebe-deeplinks.md`](../../../../skola.dev/skola-claude-plugins/docs/retrospectives/2026-05-11-spec-031-skrebe-deeplinks.md)
**Related ADRs:** [ADR-0010](../../adr/0010-skrebe-app-domain-redirect.md) (URL shape), [ADR-0012](../../adr/0012-ide-first-platform-architecture.md) (IDE/CLI-first posture)
**Scope:** `@papia/text-core`, `@papia/text-cli`, `packages/skrebe-web`; cross-repo coordination point for pipeline-app

---

## Context

After Spec 031 (Kriolu proofread integration, skola.dev) shipped Gate 7, a smoke test on `intro-python` surfaced a contract mismatch: pipeline-app's `kriolu-report.md` emits Skrebe deep-links of the form `/editor/<basename>?file=<relpath>`, but Skrebe's `FilesystemStorageAdapter.load(id)` only probes `${id}.md` at the granted folder root. Every nested file deep-link fails with "Document not found", while the same files appear correctly in the recursive `<FileTree/>` listing.

The retro names four opportunities. The think pass reframed them as **two causes** (implicit URL contract; flat-namespace bundle identity) presenting as **four symptoms**:

| #   | Opportunity                                                | Kind                      |
| --- | ---------------------------------------------------------- | ------------------------- |
| 1   | Document the contract + ship `@papia/text-core` URL helper | Cause — contract location |
| 2   | Path-aware bundle resolution in FS mode                    | Cause — identity model    |
| 3   | Native deep-link emission from `papia` CLI                 | Amplification of #1       |
| 4   | Workspace mode / recursive discovery in Skrebe             | Amplification of #2       |

Beyond what the retro names, the think pass found a **latent silent-data-divergence bug** in Skrebe today: `handleSelectFile` at `editor/[id]/page.tsx:562-577` branches on `path.includes("/")` and only navigates for root-level paths. Clicking a nested file in the FileTree updates `?file=` but leaves `bundleId` pointing at the wrong root-level bundle. The editor presents that bundle's sidecar / review log / glossary while autosave writes the nested file's bytes. This bug exists right now, independent of deep-links, and is fixed as a side-effect of Wave B.

## Outcome

After this spec ships:

- Every consumer (pipeline-app, papia CLI, vscode-papia, future LSP, CI gates) constructs Skrebe URLs via a single helper exported from `@papia/text-core`. The URL shape `/editor/<basename>?file=<relpath>` is documented, versioned, and tested.
- Deep-links to nested files (`drafts/microlearn/index.md`, `lessons/01/intro.md`, etc.) open the correct bundle, with the correct sidecar, review log, and glossary, regardless of folder depth.
- The latent `handleSelectFile` nested-click bug is resolved.
- The `papia` CLI's markdown reporter emits per-finding deep-links natively (`--editor=skrebe` / `--editor-url-template=<template>`); pipeline-app's `formatKriolueReport()` sheds its hand-rolled URL emitter.
- Workspace mode is deferred to a follow-up spec, but the identity model leaves room for it.

## Non-goals

- **Cross-directory rename / move UX.** Same-directory rename only; "Move to…" is a separate spec.
- **Path-as-identity migration of existing IDB bundles.** IDB-mode bundles continue to use slug IDs unchanged.
- **`meta.path` persistence in `.papia.json` sidecars.** Stays in-memory only (see D1 below).
- **Multi-root "Open workspace" UX.** Single-root FS mode plus recursive resolution is the ceiling for this spec.
- **VSCode-extension URL emission.** vscode-papia does not emit Skrebe URLs today (verified 2026-05-11). It joins the helper consumers only if/when it grows that feature.
- **Migrating away from `?file=` to a cleaner URL shape.** Keeping the shape is the contract-preservation lever.

---

## Design decisions

Each is load-bearing for the spec. Marked leans become the default unless review pushes back.

| ID     | Decision                          | Lean                                                                                          | Alternative considered                                                                 |
| ------ | --------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **D1** | Identity model                    | `meta.id` stays a slug; add `meta.path?: string` (in-memory only, not persisted in sidecar)   | (a) `meta.id` becomes path; (b) opaque UUID + path; (c) overload id semantics per mode |
| **D2** | Sidecar location for nested files | Colocated `<dir>/<basename>.papia.json`, lazy-create                                          | Centralized `.papia/<hash>.json` at root                                               |
| **D3** | Rename semantics for nested       | Same-directory only via title bar; reject cross-dir titles                                    | Title-with-slashes = move (rejected — conflates concerns)                              |
| **D4** | URL shape                         | Keep `/editor/<basename>?file=<relpath>`                                                      | Migrate to `/editor?path=<relpath>` with redirect                                      |
| **D5** | CLI flag shape                    | Both `--editor=<name>` (named registry) and `--editor-url-template=<template>` (escape hatch) | Either alone                                                                           |
| **D6** | Workspace mode                    | Defer to follow-up spec; Wave B enables recursive single-root resolution as a side-effect     | Multi-root now (out of scope)                                                          |
| **D7** | IDB-mode + `?file=` arrival       | Non-blocking toast: "Deep-link requires filesystem mode"; fall back to `load(bundleId)`       | Silently ignore (existing) / hard redirect                                             |

### Notes on D1

`meta.id` continues to be the slug-derived stable identifier used for IDB keys, sidebar rendering, TM entries, and route segments. `meta.path` is _only_ set on bundles loaded via `loadByPath()`; it carries the workspace-relative POSIX path and disappears on the next `load(id)`. This avoids stale-on-external-rename and skips migration of existing TM rows. The cost is two code paths in `save()` — handled by branching on `meta.path` presence.

### Notes on D2

The retro's "scatters sidecars" concern is real but already true today (sidecars sit next to markdown at root). Colocation keeps the on-disk layout self-describing — moving a folder out of the workspace carries its sidecars with it. Centralized storage would require a manifest, breaking single-folder portability.

### Notes on D4

The retro is explicit that pipeline-app and skrebe-web release cycles should not couple. Keeping the URL shape stable is the contract preservation. The `<basename>` route segment becomes informational once the resolver prefers `?file=` when present — useful for back-button breadcrumbs but not load-bearing for resolution.

---

## Architecture

### URL contract (canonical)

```
http(s)://<host>/editor/<basename>?file=<relpath>

  <host>      configurable per consumer; defaults to localhost:3001 in dev
  <basename>  POSIX basename of the file without extension; URL-encoded
  <relpath>   POSIX relative path from the granted workspace root,
              URL-encoded as a single segment (slashes survive encoding)
```

Resolution precedence inside Skrebe (FS mode):

1. If `?file=` is present → `adapter.loadByPath(file)`
2. Else → `adapter.load(basename)` (existing root-only path)
3. On failure: existing "Document not found" UX

In IDB mode, `?file=` is non-actionable. Skrebe surfaces a one-time toast and falls back to `load(basename)`.

### Identity flow

```
FS deep-link arrives  ────►  parseSkrebeEditorUrl(url) ──► { basename, file }
                                                              │
                                                              ▼
                              loadByPath(file) ──► DocumentBundle{ meta.id=basename, meta.path=file }
                                                              │
                                                              ▼
                              Editor mounts; ?file= drives activeFilePath; save() branches on meta.path
```

### Wave-level diagram

```
Wave A (helper + docs)         ──► @papia/text-core exports
        │                          buildSkrebeEditorUrl()
        │                          parseSkrebeEditorUrl()
        ▼
Wave B (path-aware FS adapter) ──► FilesystemStorageAdapter.loadByPath()
        │                          save/delete/sidecar branch on meta.path
        │                          handleSelectFile unified
        ▼
Wave C (CLI native emission)   ──► papia --editor=<name>
                                   papia --editor-url-template=<tmpl>
                                   pipeline-app sheds hand-rolled URLs
        │
        ▼
Wave D (workspace mode)        ──► (deferred — separate spec)
```

---

## Wave A — Helper + docs

**Size:** 1–2 days. Ships independently of B and C.

### Components

**1. `@papia/text-core/src/deep-link/` (new module)**

```ts
// build.ts
export interface BuildSkrebeUrlInput {
  /** Host origin including scheme, no trailing slash. Defaults to "http://localhost:3001". */
  host?: string;
  /** Workspace-relative POSIX path, e.g. "drafts/microlearn/index.md". Absolute paths are rejected. */
  filePath: string;
}

export function buildSkrebeEditorUrl(input: BuildSkrebeUrlInput): string;

// parse.ts
export interface ParsedSkrebeUrl {
  basename: string;
  /** Present when ?file= is set; undefined otherwise. */
  filePath?: string;
}

export function parseSkrebeEditorUrl(url: string): ParsedSkrebeUrl;
```

Pure functions. No IO. No React. URL-encoding handled centrally so consumers never reach for `encodeURIComponent` themselves. Rejects absolute paths and `..` segments at build time (same invariants `splitRelativePath` enforces today).

**2. `docs/skrebe/20-architecture/deep-link-contract.md` (new doc)**

Single-page reference covering: URL shape, basename derivation rules, encoding rules (RFC 3986 vs `encodeURIComponent` corner cases), FS-mode bootstrap requirement (the user must grant a directory handle before any URL resolves — no `?file=` value can change that), IDB-mode behavior, version bumping policy.

**3. `packages/skrebe-web` consumes the parser**

Editor route (`app/(app)/editor/[id]/page.tsx`) replaces ad-hoc reads of `?file=` with `parseSkrebeEditorUrl(window.location.href)` in the active-file derivation effect. Single source of truth for the contract on the read side.

**4. Tests**

- Paths with spaces, Unicode, mixed-case extensions.
- Absolute path rejected (`/foo.md` → throws).
- `..` segment rejected.
- Trailing slashes stripped from host.
- Round-trip: `parse(build({ host, filePath })) === { basename, filePath }`.

### Rollback

Delete the new exports and the doc. Editor route reverts to ad-hoc `?file=` reads (one effect). Nothing downstream depends on it yet.

---

## Wave B — Path-aware bundle resolution

**Size:** 1–2 weeks. The structural change. Depends on Wave A (uses `parseSkrebeEditorUrl`).

### Schema change

`@papia/text-core/src/bundle/types.ts` adds an optional `path` field to `BundleMeta`:

```diff
 export interface BundleMeta {
   id: string;
+  /**
+   * Workspace-relative POSIX path. Set only on bundles loaded via
+   * StorageAdapter.loadByPath() in FS mode. Not persisted in sidecar —
+   * derived at load time from the path used to call loadByPath. In-memory
+   * marker that downstream save/delete logic branches on.
+   */
+  path?: string;
   title: string;
   ...
 }
```

`validateBundle()` accepts `meta.path` when present but does not require it. Existing IDB-mode bundles remain valid without the field. `splitBundleSidecar()` strips `meta.path` so it never reaches `.papia.json`.

### Adapter contract change

`packages/skrebe-web/src/lib/storage/adapter.ts`:

```diff
 export interface StorageAdapter {
   load(id: string): Promise<DocumentBundle | undefined>;
+  /**
+   * Load a bundle by workspace-relative POSIX path. Resolves the markdown
+   * file at `path`, the colocated `<basename>.papia.json` sidecar (if any),
+   * and reconstructs a DocumentBundle with `meta.id = basename(path)` and
+   * `meta.path = path`.
+   *
+   * FS adapter only. IDB-mode adapters throw NotSupportedError.
+   */
+  loadByPath(path: string): Promise<DocumentBundle | undefined>;
   save(bundle: DocumentBundle): Promise<void>;
   ...
 }
```

### FilesystemStorageAdapter changes (`packages/skrebe-web/src/lib/storage/fs-adapter.ts`)

- **`loadByPath(path)` (new):** Reuses `splitRelativePath` + `resolveDirectory({ create: false })` to reach the parent directory. Probes `<basename>.md` then `<basename>.mdx` (via the existing `readMarkdown` extracted to accept an arbitrary directory handle). Probes `<basename>.papia.json` in the same directory for the sidecar. Builds the bundle with `meta.path = path`. Returns `undefined` if the markdown file is absent.
- **`save(bundle)`:** Branches on `bundle.meta.path`. Path-set → resolve to that directory (`mkdir -p` semantics from `resolveDirectory({ create: true })`), write `<basename>.<ext>` and `<basename>.papia.json` (or remove the sidecar) at that location. Path-unset → existing root-level behavior.
- **`delete(id)`:** Now takes an optional path via a small overload (or: thread through the bundle reference). Tests covered below.
- **`readSidecar` / `readMarkdown`:** Extracted to accept an arbitrary `FileSystemDirectoryHandle` so `loadByPath` can reuse them at any depth.
- **`rename(oldId, newTitle)`:** When the current bundle has `meta.path`, rename happens in the same parent directory. Slugify new title → check collision in that directory only → two-phase write/delete in that directory. URL update produces `/editor/<newId>?file=<newDir>/<newId>.<ext>`. Cross-directory titles (containing `/`) are rejected with a clear error.
- **`create(input)`:** Unchanged. Always lands at root. Nested-bundle creation is out of scope; the file tree gets new files via filesystem operations or external tooling.

### Editor route changes (`packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`)

- **Bundle load effect (line 260):** When FS mode + `?file=` present → call `adapter.loadByPath(file)`. Otherwise → existing `adapter.load(bundleId)`. Branching happens at the call site; nothing else in the effect changes.
- **`handleSelectFile` (line 562):** Drop the `path.includes("/")` branch. Both root and nested clicks navigate via `router.push("/editor/<basename>?file=<path>")`. URL change drives the existing bundle-load effect.
- **Rename success URL update (lines 572, 656):** Use `buildSkrebeEditorUrl()` from Wave A rather than hand-rolling.
- **IDB-mode `?file=` arrival:** Add one-time toast in the active-file derivation effect when `storageMode === "idb"` and `?file=` is present. Falls back to `load(bundleId)` as today.

### Hidden coupling resolved

| Touchpoint                                     | Status                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `handleSelectFile` nested-click bug            | Fixed by unified navigation                                                                          |
| `save()` root-only                             | Fixed by `meta.path` branching                                                                       |
| `delete()` root-only                           | Fixed by parent-dir resolution                                                                       |
| `readSidecar()` root-only                      | Fixed by accepting directory handle                                                                  |
| `useExternalEditDetection`                     | No change — already path-aware via `statFile(activeFilePath)`                                        |
| `useAutosaveOnSwitch`                          | No change — already path-aware via `writeFile(activePath)`                                           |
| `FileTree` active highlighting                 | No change — already path-aware (`activeFilePath === file.path`)                                      |
| Session state restore                          | No change — already keyed on `activeFilePath`                                                        |
| TM keys (`meta.id` references)                 | No change — IDs stay slug-shaped                                                                     |
| `loadProjectConfig` (root-only)                | No change for this spec; flagged for Wave D                                                          |
| `create()` slug collision                      | No change — root-scoped is intentional                                                               |
| `meta.fileExtension` vs path-derived extension | Path is authoritative when present; `meta.fileExtension` is treated as a hint for the root-only flow |
| ASR `provenance: "asr"`                        | No change — ASR-created bundles stay root-level by design                                            |
| Mode switch FS→IDB                             | Preexisting "Document not found" behavior unchanged; flagged as known                                |

### Tests

- `fs-adapter.test.ts`: `loadByPath` happy path (root file, nested file, mdx variant), sidecar resolution at depth, missing markdown, missing sidecar, permission errors.
- `fs-adapter.test.ts`: `save()` with `meta.path` writes to the correct nested location; without `meta.path` stays at root; sidecar lazy-create at depth; sidecar removal at depth when payload empties.
- `fs-adapter.test.ts`: `rename()` of a nested bundle moves within the same directory; collision in same directory throws `FileExistsError`; slash-in-title throws a descriptive error.
- `editor/[id]/page.test.tsx`: `handleSelectFile` navigates for both root and nested files with identical URL shape.
- Integration / E2E: pipeline-app smoke fixture (`intro-python` shape) — load a deep-link to `drafts/microlearn/index.md`, verify the editor mounts that bundle's content and sidecar metadata.

### Rollback

Revert the `loadByPath` adapter method, the editor branching, and the `handleSelectFile` unification. `meta.path` field stays tolerated in the schema for forward compat. Pipeline-app's "only emit Skrebe links for root-level files" workaround keeps the system in a safe state.

### Release note (Wave B merge) — pipeline-app coordination

Once Wave B lands on `main`, pipeline-app can revert its "only emit Skrebe links for root-level files" defense — `buildSkrebeEditorUrl` (and the new `buildSkrebeEditorPath`) from `@papia/text-core` now produce URLs that resolve correctly at any depth via the FS adapter's `loadByPath()`. Cross-repo TODO: notify the pipeline-app maintainer on merge and update `pipeline-app/CLAUDE.md`'s Shared Contracts table to reflect that nested deep-links are now supported end-to-end.

---

## Wave C — CLI native deep-link emission

**Size:** 3–5 days. Depends on Wave A (consumes the helper). Independent of Wave B for delivery, but its value is dependent on B being merged (otherwise the CLI emits authoritative URLs that still fail for nested files).

### Components

**1. New markdown reporter in `@papia/text-cli`**

Lives alongside the existing JSON reporter under `packages/text-cli/src/reporters/`. Emits a per-file section with one row per diagnostic and three deep-link variants per row (Skrebe, VSCode, Finder — matching the retro's existing report shape).

**2. Two new flags on the `lint` command**

```
--reporter=markdown|json     (existing JSON, new markdown; default: json)
--editor=skrebe|vscode|finder  (named-editor registry; multiple OK; default: none)
--editor-url-template=<tmpl>   (escape hatch; repeatable; format below)
```

Named-editor registry imports `buildSkrebeEditorUrl` from `@papia/text-core` and adds sibling helpers `buildVSCodeUrl`, `buildFinderUrl` in the same module.

Template format:

```
--editor-url-template="zed://file/{absPath}:{line}:{col}"
```

Supported placeholders: `{relPath}`, `{absPath}`, `{line}`, `{col}`, `{basename}`. Placeholders are URL-encoded by default; `{absPath:raw}` etc. opt out for shell-style consumers.

**3. Pipeline-app coordination**

After Wave C ships, pipeline-app's `formatKriolueReport()` switches from constructing URLs to either (a) passing CLI markdown output through, or (b) calling `buildSkrebeEditorUrl` directly. Both options live downstream; the retro's "drop misleading tip" action item resolves the same way.

### Rollback

Remove the markdown reporter and the two flags. Pipeline-app keeps its existing emitter — no regression.

---

## Wave D — Workspace / recursive discovery (deferred)

Two distinct variants the retro folds together:

- **(a) Recursive discovery in single-root mode.** Wave B's `loadByPath` already enables this functionally — what's missing is surfacing nested files as first-class entries in the bundle list / homepage / Open Recent. Small follow-up.
- **(b) Multi-root "Open workspace".** Structural — adds N directory handles, per-root config, identity prefixing for collisions across roots. Deserves its own spec.

Decision deferred until usage signal accumulates. Wave B's identity model (`meta.id` + optional `meta.path`) leaves room for either.

---

## Open questions

These are the genuinely uncertain calls flagged by the think pass:

1. **D2 confirmation by prototype.** Validate the colocated-sidecar story by loading `drafts/microlearn/index.md` from a real `intro-python` checkout before Wave B's adapter changes are finalized.
2. **`meta.path` round-trip.** Confirm that save → reload → save with `meta.path` set produces byte-identical sidecars across the cycle (no stale path leakage).
3. **Workspace-mode glossary precedence.** Wave D will need to decide: shared glossary across roots or per-root? Asks a content-owner question (Skola courses likely want per-topic glossaries).
4. **Cross-directory move UX.** D3 ships same-dir-only. Validate via a quick paper prototype before Wave D that title-with-slashes is in fact the wrong UX (my strong prior, but worth pressure-testing).
5. **Pipeline-app workaround removal.** Once Wave B ships, pipeline-app can revert its "only emit Skrebe links for root-level files" defense. Flag this in Wave B's release notes so the cross-repo coordination is explicit.

---

## Post-implementation findings

Captured during Wave B's Task 15 manual smoke and Wave C's final code review. Resolved items reference their fix commits; open items become follow-up tasks.

### Wave B (path-aware FS adapter)

- **Sonner timing race on cold deep-link arrival.** Cold-loading `/editor/<id>?file=…` in IDB mode fired `toast()` from the active-file `useEffect` _before_ `<SonnerToaster />` (a layout sibling) subscribed to sonner's store, so the toast landed in the void. Microtask and `setTimeout(0)` defers were tried and proved insufficient. Fix: wrap the toast in `requestAnimationFrame(...)` — a full paint frame for the toaster to mount its subscription (commit `3f352d0`). The rAF-wrapped helper was subsequently extracted to `packages/skrebe-web/src/lib/project/idb-deep-link-fallback-toast.ts` with a regression-guard test that asserts the dispatch is deferred (not synchronous). A heavier EditorPage RTL harness was scoped out — the page has ~80 imports and a deep context tree, and the regression we care about is purely the defer semantics, which the helper-level test covers.
- **FileTree duplicate-basename label collision.** Two files with the same basename at different depths (e.g. root `intro.md` vs `lessons/01/intro.md`) render with identical labels in the FileTree. Pre-existing limitation, surfaced more visibly by Wave B's nesting. **Open** — file as a follow-up if deep nesting becomes common; the fix is parent-disambiguation, not a Wave B regression.
- **Asymmetric extension cleanup in path-aware save.** Switching extension at depth (`<basename>.md` ↔ `<basename>.mdx`) must remove the stale file to avoid two-file ambiguity. Locked in by a regression test (commit `749b8af`).
- **`ParsedSkrebeUrl.filePath` is untrusted input.** The deep-link parser performs syntactic validation only; semantic validation against the granted workspace handle lives in `FilesystemStorageAdapter.loadByPath`. Documented at the type to prevent consumers from treating parsed paths as sanitized (commit `7192984`).
- **Dev-only warn on malformed `/editor/` deep-links.** When the active-file effect observes a `?file=` value that doesn't round-trip through `parseSkrebeEditorUrl`, log a dev-only warning so the misencoding is visible during development without leaking to end users (commit `39d5f1f`).

### Wave C (CLI native deep-link emission)

- **Stdin diagnostic + editor URL builders.** `resolveNamedEditor` initially threw when handed a stdin diagnostic (`filePath: null` → `absPath: "<stdin>"`) because `buildVSCodeUrl` / `buildFinderUrl` reject non-absolute paths. The `skrebe` branch was guarded via try/catch; vscode/finder were not, so `echo … | papia lint --reporter=markdown --editor=vscode` crashed with an unhandled error. Fixed via an early null return for `"<stdin>"` before the dispatch switch — no editor can open a stdin diagnostic, so an empty Links cell is the correct UX (commit `27c8de4`). **Lesson:** the builders' "absolute path required" invariant is correct, but callers above them must explicitly handle the no-path case rather than relying on builder rejections.
- **`--skrebe-host` protocol guard.** Bare `//foo`-style hosts are a footgun — they parse as schemeless authorities and produce URLs that look correct but route differently per browser. Required `http`/`https` on `--skrebe-host` and added the flag to the cross-flag-warning set (commit `57b538c`).
- **Markdown cell sanitization beyond pipe-escaping.** The original `escapePipe` helper handled GFM table pipes but not embedded newlines, which silently broke table layout. Renamed to `sanitizeCell` and added newline stripping (commit `57b538c`).
- **Empty-URL guard on template links.** Custom `--editor-url-template` substitutions can resolve placeholders to empty strings; the markdown reporter now skips emitting a link in that case rather than rendering an empty `[]()` (commit `57b538c`).
- **Editor URL builders reject relative paths by design.** `buildVSCodeUrl` / `buildFinderUrl` require absolute paths — their target URI schemes are absolute-only. The named-editor registry resolves workspace-relative diagnostic paths to absolute paths before dispatch; out-of-workspace or `../`-traversal paths produce a silent omission in the Links cell, not a thrown error.

### Updates to existing Open questions

- **Q1 (D2 prototype confirmation) — Resolved.** Validated by the Task 15 smoke — `drafts/microlearn/index.md` and `lessons/01/intro.md` round-trip cleanly through colocated sidecars.
- **Q2 (`meta.path` round-trip) — Resolved.** Validated by `749b8af`'s asymmetric-extension test and Task 15 scenarios 3 + 5.
- **Q5 (pipeline-app workaround removal) — Pending.** Flagged in Wave B's release-note commit (`92d0e80`) per the spec's instruction. Cross-repo coordination still owed to pipeline-app.

---

## Rollout sequencing

| Wave | Ships                                        | Depends on               | Independent value                                              |
| ---- | -------------------------------------------- | ------------------------ | -------------------------------------------------------------- |
| A    | Helper + docs                                | —                        | Yes — pipeline-app + vscode-papia can consume immediately      |
| B    | Path-aware FS adapter + handleSelectFile fix | A                        | Yes — fixes both the deep-link gap and the latent FileTree bug |
| C    | CLI markdown reporter + editor flags         | A; value contingent on B | Yes for non-Skrebe editors; full value with B                  |
| D    | Workspace mode                               | B                        | (deferred)                                                     |

Each wave is independently revertable. Wave A and C never modify shared state. Wave B's revert path is well-defined (schema field stays, adapter method removed, route branching reverted).

---

## References

- Retro: `skola-claude-plugins/docs/retrospectives/2026-05-11-spec-031-skrebe-deeplinks.md`
- Pipeline-app emitter: `pipeline-app/lib/cli-jobs/papia-report.ts:66`
- Skrebe FS adapter: `packages/skrebe-web/src/lib/storage/fs-adapter.ts` (load 357; walkDir 175; readFile/writeFile/statFile 576–616; rename 495)
- Editor route: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (load 260–298; activeFilePath 212/343–356; handleSelectFile 562–577)
- Adapter interface: `packages/skrebe-web/src/lib/storage/adapter.ts`
- ADR-0010: `docs/adr/0010-skrebe-app-domain-redirect.md`
- ADR-0012: `docs/adr/0012-ide-first-platform-architecture.md`
- Spec 034 (papia CLI ship): per project memory, completed 2026-05-05
