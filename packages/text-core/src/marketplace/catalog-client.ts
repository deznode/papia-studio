/**
 * CatalogClient — fetches and validates the catalog index from a
 * configurable URL (spec-043 T-03, FR-001).
 *
 * Single responsibility: GET → size-cap → content-type check →
 * `JSON.parse` → schemaVersion gate → Zod validation. Caller (T-07's
 * `CatalogCacheService`) decides on retry/cache fallback.
 *
 * No retries here — see plan.md "Catalog cache TTL" risk row: keeping
 * fetch and cache concerns separate makes the offline-fallback path
 * explicit and testable.
 */

import {
  ACCEPTABLE_CONTENT_TYPE_PREFIXES,
  CATALOG_SCHEMA_VERSION,
  MAX_INDEX_BYTES,
} from "./constants.js";
import {
  CatalogParseError,
  CatalogPayloadError,
  CatalogSchemaVersionError,
  CatalogUnavailableError,
  type CatalogIndex,
} from "./types.js";
import { getValidators } from "./validators.js";

/**
 * Fetch and validate the catalog index from `url`.
 *
 * Throws (never returns) on any of:
 *   - network / non-2xx response: `CatalogUnavailableError`
 *   - payload larger than `MAX_INDEX_BYTES`: `CatalogPayloadError`
 *   - response `Content-Type` is not `text/plain` or `application/json`:
 *     `CatalogPayloadError`
 *   - body isn't valid JSON: `CatalogParseError`
 *   - parsed `schemaVersion` is not `CATALOG_SCHEMA_VERSION`:
 *     `CatalogSchemaVersionError`
 *   - Zod validation of the parsed object fails: `CatalogParseError`
 *     (carrying the issue path for debuggability)
 *   - bundled schema integrity fails on first call:
 *     `CatalogIntegrityError` (propagated from `getValidators()`)
 *
 * The function reads the response as text first, asserts the size cap,
 * THEN parses — so a hostile 50 MB response is rejected without going
 * through `JSON.parse`. (Sanity-check before we hand bytes to the JSON
 * engine.)
 *
 * @param url — full catalog URL (no relative path resolution here)
 * @param init — optional fetch init (e.g. `{ signal }` for abort)
 */
export async function fetchIndex(
  url: string,
  init?: RequestInit
): Promise<CatalogIndex> {
  const { catalogIndexValidator } = await getValidators();

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (cause) {
    throw new CatalogUnavailableError(`catalog fetch failed for ${url}`, {
      cause,
    });
  }

  if (!response.ok) {
    throw new CatalogUnavailableError(
      `catalog fetch returned ${response.status} ${response.statusText} for ${url}`
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const contentTypeOk = ACCEPTABLE_CONTENT_TYPE_PREFIXES.some((prefix) =>
    contentType.toLowerCase().startsWith(prefix)
  );
  if (!contentTypeOk) {
    throw new CatalogPayloadError(
      `catalog response has unexpected content-type ${JSON.stringify(contentType)}`,
      {
        kind: "content-type",
        url,
        observed: contentType,
      }
    );
  }

  const text = await response.text();
  // `text.length` is UTF-16 code units, not UTF-8 bytes; non-ASCII payloads
  // can exceed the byte cap while passing a `.length` check. Measure the
  // actual byte length so the OOM guard matches the constant's intent.
  const byteLength = new TextEncoder().encode(text).byteLength;
  if (byteLength > MAX_INDEX_BYTES) {
    throw new CatalogPayloadError(
      `catalog payload ${byteLength} bytes exceeds limit ${MAX_INDEX_BYTES}`,
      {
        kind: "oversize",
        url,
        observed: byteLength,
        limit: MAX_INDEX_BYTES,
      }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    throw new CatalogParseError(`catalog body is not valid JSON`, undefined, {
      cause,
    });
  }

  // Surface schemaVersion mismatch with the specific error type before
  // Zod gets to it. The schema's `const: 1` will fail validation anyway,
  // but the dedicated error class lets the UI render "update Skrebe to
  // use this catalog" instead of a generic parse error.
  const declaredVersion = readSchemaVersion(parsed);
  if (
    declaredVersion !== undefined &&
    declaredVersion !== CATALOG_SCHEMA_VERSION
  ) {
    throw new CatalogSchemaVersionError(
      `catalog schemaVersion ${declaredVersion} is unsupported`,
      declaredVersion,
      CATALOG_SCHEMA_VERSION
    );
  }

  const result = catalogIndexValidator.safeParse(parsed);
  if (!result.success) {
    throw new CatalogParseError(
      `catalog payload failed schema validation`,
      result.error.issues.map((issue) => ({
        // Zod's PropertyKey[] includes `symbol`, which can't occur in
        // JSON validation paths. Coerce defensively so the typed error
        // family stays JSON-serializable.
        path: issue.path.map((segment) =>
          typeof segment === "symbol" ? String(segment) : segment
        ),
        message: issue.message,
      }))
    );
  }

  // We've validated against the Zod schema, which mirrors the JSON
  // Schema's shape. The cast is safe because validators.ts builds
  // catalogIndexValidator from the same `catalog-index.schema.json`
  // that defines CatalogIndex in types.ts.
  return result.data as CatalogIndex;
}

function readSchemaVersion(value: unknown): number | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const v = (value as { schemaVersion?: unknown }).schemaVersion;
  return typeof v === "number" ? v : undefined;
}
