# Skrebe Deep-Link Contract

The URL shape Skrebe consumers (papia CLI, pipeline-app, vscode-papia, future LSP / CI gates) use to deep-link into the editor. Single source of truth — hand-rolling URLs is forbidden.

**Status:** Active (Wave A shipped 2026-05-11)
**Implementation:** `@papia/text-core` exports `buildSkrebeEditorUrl` and `parseSkrebeEditorUrl`
**Related:** [ADR-0010](../../adr/0010-skrebe-app-domain-redirect.md) (domain), [Spec — deep-link contract design (2026-05-11)](../../superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md)

## Canonical URL shape

```
http(s)://<host>/editor/<basename>?file=<relpath>
```

| Segment              | Required   | Meaning                                                                                                                                          |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<host>`             | yes        | Scheme + host + (optional) port. Defaults to `http://localhost:3001` in dev; deployed builds use the production host (currently `papia.studio`). |
| `/editor/<basename>` | yes        | `<basename>` is the POSIX leaf of the target file with `.md` or `.mdx` stripped. URL-encoded so spaces and non-ASCII characters round-trip.      |
| `?file=<relpath>`    | optional\* | Workspace-relative POSIX path including extension. URL-encoded as a single segment — slashes encode as `%2F`.                                    |

\*`?file=` is optional in the URL shape but required for nested-file resolution in FS mode. Without it, Skrebe falls back to `adapter.load(basename)` (root-only). See "Resolution behavior" below.

## Derivation rules

- **basename:** POSIX `path.basename(filePath).replace(/\.(md|mdx)$/i, "")`. For `drafts/microlearn/index.md` the basename is `index`. Empty basename after extension stripping (`.md`, `.MDX`) is rejected.
- **relpath:** Workspace-relative POSIX path from the granted directory root. Absolute paths and any `..` / `.` segments are rejected at build time.
- **Encoding:** Always `encodeURIComponent` on both segments. Slashes in `<relpath>` encode as `%2F` — they survive `URLSearchParams.get` decoding back to `/`.

## FS-mode bootstrap requirement

Filesystem-mode editing is scoped to a granted `FileSystemDirectoryHandle` that cannot be reconstructed from a URL alone. The user must grant a directory handle once per session before any deep-link resolves. No query parameter can change that.

Direct URL hits to `/editor/...` with no granted handle fall back to the home page where the user can re-grant the folder. This is the same pattern as Spec 035 (sidecar/.papia.json) — URLs identify which file inside an already-granted project to open, not which project to open.

## IDB-mode behavior

In IndexedDB-mode (the default storage backend), `?file=` is currently ignored — Skrebe loads the bundle keyed on `<basename>` from IDB. Wave B will add a one-time toast surfacing this asymmetry: "Deep-link requires filesystem mode."

## Resolution behavior (Wave B, in progress)

When `?file=` is present and FS mode is active, Skrebe will resolve via `adapter.loadByPath(<relpath>)` — opening the file at the exact workspace-relative path regardless of folder depth. Without `?file=`, the existing root-only `adapter.load(<basename>)` path runs unchanged.

Wave A (this doc) only ships the URL helper. Wave B ships path-aware FS resolution. See the spec for the full sequencing.

## Build and parse via `@papia/text-core`

Downstream consumers MUST use the helper. Hand-rolling URLs is forbidden — it's how the contract drifted in the first place (see the 2026-05-11 retro on `intro-python`).

```ts
import { buildSkrebeEditorUrl, parseSkrebeEditorUrl } from "@papia/text-core";

// Build (e.g., from the papia CLI markdown reporter)
const url = buildSkrebeEditorUrl({
  host: "https://papia.studio",
  filePath: "drafts/microlearn/index.md",
});
// → "https://papia.studio/editor/index?file=drafts%2Fmicrolearn%2Findex.md"

// Parse (e.g., from skrebe-web's active-file reader)
const parsed = parseSkrebeEditorUrl(window.location.href);
// → { basename: "index", filePath: "drafts/microlearn/index.md" }
```

Both functions are pure — no IO, no React, no DOM. Build rejects absolute paths and `..` segments; parse accepts either a full URL or the relative `/editor/...` form.

## Version policy

The URL shape is the contract — schema-style migrations are expensive across the consumer set. Policy:

- **Backward-compatible additions** (new optional query params, new placeholder substitutions) bump no version — consumers that don't know the new params ignore them.
- **Breaking changes** (rename `?file=`, change `/editor/` route segment, swap encoding rules) require a version bump on the helper plus a dual-shape support window. The plan is to expose a `DEEP_LINK_SCHEMA_VERSION` constant alongside the helpers when the first breaking change lands; consumers can soft-pin.
- Today, neither the helpers nor this doc carry a version literal — the contract is implicit "v1." Wave B's `loadByPath` adapter method is the first breaking-resolution change in Skrebe, but the URL shape itself stays stable across A/B/C.

## Known consumers

| Consumer                                    | Status          | Notes                                                                                                                                                                                                                                |
| ------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/skrebe-web`                       | Active          | Reads via `parseSkrebeEditorUrl` (Wave A). Writes via `setActiveFile` (hand-rolled — kept simple because it only mutates the existing URL).                                                                                          |
| `@papia/text-cli` (`papia` CLI)             | Active (Wave C) | Emits deep-links from the markdown reporter. Flags: `--editor=skrebe,vscode,finder` (csv), `--editor-url-template=<template>`, `--skrebe-host=<url>`. See [text-cli README](../../../packages/text-cli/README.md#editor-deep-links). |
| `pipeline-app/lib/cli-jobs/papia-report.ts` | Downstream      | Today hand-rolls URLs for root-level files only. After Wave B + C, will switch to either piping CLI markdown output or calling `buildSkrebeEditorUrl` directly.                                                                      |
| Future LSP / CI gates                       | Planned         | Same helper, no special-casing.                                                                                                                                                                                                      |
| `vscode-papia`                              | Out of scope    | Does not currently emit Skrebe URLs. Joins this list if/when it grows that feature.                                                                                                                                                  |

## Rollback

The helpers can be deleted and skrebe-web reverted to ad-hoc `?file=` reads in a single revert. Until downstream consumers (text-cli, pipeline-app) wire in, there is no cross-package coupling to manage.
