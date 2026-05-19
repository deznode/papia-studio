/**
 * Glossary marketplace constants (spec-043).
 *
 * Centralized here so:
 *   - the catalog-cache layer (T-07) and catalog-client (T-03) share the
 *     same TTL constant, and
 *   - payload size caps live in one place that both fetch paths and
 *     tests can reference.
 */

/**
 * Default catalog URL. Resolves the `papia-presets` repo's `index.json`
 * from raw.githubusercontent.com. The repo is public; CORS-permissive.
 * Users can override this in Settings → Advanced (FR-013).
 */
export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/deznode/papia-presets/main/index.json";

/**
 * Time-to-live for catalog index cache entries. 24 hours per FR-001 /
 * spec.md Resolved Decision 2.
 *
 * Used by `CatalogCacheService` (T-07) to flag entries as `stale`.
 * Not exposed as a user setting — the Refresh button in the marketplace
 * header is the user-facing escape hatch.
 */
export const CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Payload size caps applied before `JSON.parse` to prevent a hostile or
 * misconfigured catalog from OOM'ing the tab. Tuned for the real shapes
 * in `papia-presets` (~1 KB seed index today; manifests ~1 KB; glossary
 * files vary). Caller throws `CatalogPayloadError` / `PresetPayloadError`
 * on overflow.
 */
export const MAX_INDEX_BYTES = 200_000;
export const MAX_MANIFEST_BYTES = 20_000;
export const MAX_GLOSSARY_BYTES = 1_000_000;

/**
 * Acceptable response Content-Type prefixes. `raw.githubusercontent.com`
 * serves `text/plain; charset=utf-8` for JSON files; the spec also allows
 * `application/json` for compatibility with other catalog hosts. Anything
 * else (notably `text/html`, which usually means a GitHub error page)
 * throws `CatalogPayloadError`.
 */
export const ACCEPTABLE_CONTENT_TYPE_PREFIXES: readonly string[] = [
  "text/plain",
  "application/json",
];

/**
 * Current catalog schema version. Catalogs that declare anything else
 * surface as `CatalogSchemaVersionError`, which the UI translates into
 * "update Skrebe to use this catalog". Bumping this means a breaking
 * change to the catalog wire format.
 */
export const CATALOG_SCHEMA_VERSION = 1 as const;
