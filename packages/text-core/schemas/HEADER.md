# Bundled JSON Schemas — spec-043 glossary marketplace

This directory holds the JSON Schemas that drive runtime validation for the
glossary marketplace catalog and presets. Validation is performed by
`text-core/src/marketplace/validators.ts` via Zod 4's `z.fromJSONSchema()`
on the existing Zod dependency — no Ajv. See spec.md FR-015 and plan.md
"Dependencies" for the rationale.

| File                          | Source                                                                     | Synced on  |
| ----------------------------- | -------------------------------------------------------------------------- | ---------- |
| `preset-manifest.schema.json` | mirror of `deznode/papia-presets:main:schema/preset-manifest.schema.json`  | 2026-05-19 |
| `glossary-entry.schema.json`  | mirror of `deznode/papia-presets:main:schema/glossary-entry.schema.json`   | 2026-05-19 |
| `catalog-index.schema.json`   | **canonical here** — no upstream version exists yet; contribute back later | 2026-05-19 |
| `integrity.json`              | generated at build time by `scripts/build-schema-integrity.mjs` (T-02b)    | per-build  |

Canonical raw URLs (for the mirrored pair):

- https://raw.githubusercontent.com/deznode/papia-presets/main/schema/preset-manifest.schema.json
- https://raw.githubusercontent.com/deznode/papia-presets/main/schema/glossary-entry.schema.json

## Drift policy

The mirrored files (`preset-manifest.schema.json`, `glossary-entry.schema.json`)
are consumer-side copies. The nightly `.github/workflows/schema-drift.yml` job
(T-22) fetches the canonical files from raw.githubusercontent.com and opens an
issue tagged `schema-drift` if they diverge from the local copies. **Do not**
edit the mirrored files locally to "fix drift" — fix the canonical version in
`papia-presets` and re-mirror.

`catalog-index.schema.json` is canonical in this directory. The drift workflow
excludes it. When papia-presets is ready to own an index schema upstream,
submit a PR contributing this file there and flip its row in the drift workflow.

## Integrity

`integrity.json` is regenerated on every `pnpm --filter @papia/text-core build`
and committed. `validators.ts` asserts each schema's runtime SHA-256 matches
the recorded hash at module load (per FR-015 and plan.md "Risks"). A mismatch
throws `CatalogIntegrityError` and fails fast — a tampered schema in the
published bundle cannot construct a validator.

If you intentionally edit a schema (e.g. re-mirroring after upstream changes),
the build will regenerate `integrity.json`. Commit both the schema change and
the integrity update in the same commit.
