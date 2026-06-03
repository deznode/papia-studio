# ADR-0023: FS-Mode is Monolingual-Only

**Date:** 2026-06-03
**Status:** Accepted (2026-06-03 — shipped on `feat/050-proofread-refactor`)
**Deciders:** Joaquim Costa
**Related spec:** [docs/superpowers/specs/2026-06-03-mode-convert-and-fs-monolingual-design.md](../superpowers/specs/2026-06-03-mode-convert-and-fs-monolingual-design.md)
**Related ADRs:** ADR-0012 (IDE-first platform architecture / FS adapter), ADR-0022 (monolingual proofread mode)

## Context

The web app's filesystem storage adapter (`FsAdapter`) writes one `<id>.md` per
document plus an optional `<id>.papia.json` sidecar with metadata. The sidecar
schema (v1) deliberately omits `bundle.source` — only the target text, meta,
and annotations are persisted. As a result, every bilingual bundle created in
folder mode silently loses its source pane on first save: the in-memory bundle
carries `source.text`, but the on-disk `<id>.md` is the target text only and
reloads as a single-pane document. `listWithPreview` reflects this by
hardcoding `mode: "monolingual"` for every entry.

PR #123 Finding #5 surfaced the resulting "chip drift" — the Home preview lists
all FS bundles as monolingual regardless of the in-memory state at creation
time. The original proposed fix was a `SIDECAR_VERSION` v1→v2 bump to persist
`source` + `mode` on disk, with a migration path.

The migration path was rejected as disproportionate. Folder mode is rarely used
(it's opt-in via the File System Access API and only the storage-mode bar in
the header offers the switch). Schema versioning + migration buys little if the
underlying constraint — that no FS user has been able to round-trip a bilingual
bundle in practice anyway — is more naturally encoded by the type system at the
adapter boundary.

## Decision

FS-mode is monolingual-only by construction.

1. `FsAdapter.create()` throws when `source !== undefined`. The error message
   tells the user to switch to browser storage from the home screen.
2. `StartChooser` disables the Bilingual `ChoiceCard` when the active adapter
   is FS; the disabled card carries a tooltip explaining the constraint and
   a `sr-only` reason for assistive tech.
3. `listWithPreview` keeps `mode: "monolingual"` as a by-construction invariant.
   The comment at that site references this ADR.
4. The editor header mode chip is **interactive** (clickable dropdown that
   lets the user convert between bilingual and monolingual) only in IDB
   mode. In FS-mode it renders as a static badge with a tooltip explaining
   that folder mode is monolingual-only.

No sidecar schema bump. No migration. The lie becomes truth at the adapter
boundary.

## Consequences

**Positive:**

- Zero schema churn, zero migration, zero new persistence format.
- The chip drift in `listWithPreview` is closed by construction rather than
  by reading a not-yet-persisted field.
- The `FsAdapter.create()` body simplifies: the now-impossible
  `mode: "bilingual"` branch and its associated meta fields
  (`sourceLanguage`, conditional `source` spread) are dead code and were
  removed in the same commit chain. Cleaner reader for future maintainers.
- StartChooser is honest about the modes the user can pick.

**Negative:**

- FS-mode users who want bilingual workflows have no in-mode path forward.
  They must switch to IDB ("browser storage") via the home screen's storage
  bar. Documented in the StartChooser tooltip + the error message thrown by
  `create()`.
- A future v2 sidecar schema that wanted to round-trip source content would
  have to revisit this ADR. The decision is deliberately reversible — the
  guard in `create()` is the single load-bearing site.

## Alternatives Considered

- **v1→v2 schema bump + migration.** Persist `mode` and `source` in the
  sidecar; migrate existing bundles on first read. Rejected: heavy for a
  rarely-used surface, and the migration would have to handle a bundle that
  was previously persisted without `source` — which is every existing FS
  bundle.
- **Inline `source` text in `<id>.md` with a sentinel separator.** Loses the
  grep- and diff-friendliness of the monolingual format. Adds parsing
  fragility at the `papia.studio` shell boundary.
- **Sibling `<id>.source.md` file.** Extra file per bundle, more sync points,
  no real benefit over the v2 schema approach. Rejected for the same reason
  as the schema bump.

## References

- Spec: `docs/superpowers/specs/2026-06-03-mode-convert-and-fs-monolingual-design.md`
- Plan: `docs/superpowers/plans/2026-06-03-mode-convert-and-fs-monolingual.md`
- Supersedes memory `[[050_fs_adapter_sidecar_mode_followup]]` (RESOLVED 2026-06-03)
- Closes PR #123 Finding #5
