/**
 * installFlow — orchestrates the full install pipeline for a glossary
 * preset (spec-043 T-14, FR-005).
 *
 * Pipeline:
 *   1. Fetch `manifestUrl`  → size cap → content-type check → Zod validate
 *   2. Fetch `glossaryUrl`  → size cap → content-type check → Zod validate
 *   3. Check `minSkrebeVersion` against the running app version (if set)
 *   4. Adopt each `GlossaryFileEntry` into text-core's `GlossaryEntry` shape
 *   5. Persist via `InstalledPresetService.install(record)`
 *
 * Each failure mode throws a typed error from the marketplace family so the
 * UI's `catch` site can render the right toast (per T-15 AC). No retries
 * here — the caller (InstallButton) decides whether to surface a retry.
 */

import {
  CatalogPayloadError,
  CatalogUnavailableError,
  MAX_GLOSSARY_BYTES,
  MAX_MANIFEST_BYTES,
  MarketplaceError,
  PresetValidationError,
  ACCEPTABLE_CONTENT_TYPE_PREFIXES,
  adoptPresetEntry,
  compareSemver,
  getValidators,
  type GlossaryFileEntry,
  type IndexEntry,
  type InstalledPreset,
  type PresetGlossaryFile,
  type PresetManifest,
} from "@papia/text-core";
import { InstalledPresetService } from "@/lib/storage/installed-presets";

/**
 * Raised when a preset declares a `minSkrebeVersion` that exceeds the
 * running app's version. UI surfaces this as
 * "Update Skrebe to install this preset" (FR-005, T-15).
 */
export class PresetVersionMismatchError extends MarketplaceError {
  constructor(
    message: string,
    public readonly presetId: string,
    public readonly required: string,
    public readonly running: string
  ) {
    super(message);
  }
}

/**
 * Source of the running app version. Reads `NEXT_PUBLIC_APP_VERSION` (set
 * at build time via Next.js); returns `null` when unset so the version
 * check becomes a no-op in dev / preview builds. Surfaced as a function
 * to keep installFlow testable — tests stub it via `vi.spyOn`.
 */
export function getRunningAppVersion(): string | null {
  const v = process.env.NEXT_PUBLIC_APP_VERSION;
  if (typeof v !== "string" || v.length === 0) return null;
  return v;
}

async function fetchAndValidate<T>(
  url: string,
  presetId: string,
  options: {
    sizeCap: number;
    label: "manifest" | "glossary";
    validate: (value: unknown) =>
      | { success: true; data: T }
      | {
          success: false;
          issues: ReadonlyArray<{
            path: ReadonlyArray<string | number>;
            message: string;
          }>;
        };
  }
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch (cause) {
    throw new CatalogUnavailableError(
      `${options.label} fetch failed for ${url}`,
      { cause }
    );
  }

  if (!response.ok) {
    throw new CatalogUnavailableError(
      `${options.label} fetch returned ${response.status} ${response.statusText} for ${url}`
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const contentTypeOk = ACCEPTABLE_CONTENT_TYPE_PREFIXES.some((prefix) =>
    contentType.toLowerCase().startsWith(prefix)
  );
  if (!contentTypeOk) {
    throw new CatalogPayloadError(
      `${options.label} response has unexpected content-type ${JSON.stringify(contentType)}`,
      { kind: "content-type", url, observed: contentType }
    );
  }

  const text = await response.text();
  // `text.length` is UTF-16 code units, not UTF-8 bytes; non-ASCII payloads
  // (e.g. accented Kriolu/Portuguese vocabulary) can exceed the byte cap
  // while passing a `.length` check. Measure the actual byte length so the
  // OOM guard matches the constant's documented intent (`MAX_*_BYTES`).
  const byteLength = new TextEncoder().encode(text).byteLength;
  if (byteLength > options.sizeCap) {
    throw new CatalogPayloadError(
      `${options.label} payload ${byteLength} bytes exceeds limit ${options.sizeCap}`,
      {
        kind: "oversize",
        url,
        observed: byteLength,
        limit: options.sizeCap,
      }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new PresetValidationError(
      `${options.label} body is not valid JSON`,
      presetId,
      undefined
    );
  }

  const result = options.validate(parsed);
  if (!result.success) {
    throw new PresetValidationError(
      `${options.label} payload failed schema validation`,
      presetId,
      result.issues
    );
  }
  return result.data;
}

/**
 * Result of the fetch + validate stages of the install pipeline, *without*
 * the final Dexie persist. Surfaced so UI can preview the soon-to-be-installed
 * payload (e.g. {@link UpdateDialog} diffing the new glossary against the
 * currently-installed entries before the user confirms — spec-043 T-19).
 */
export interface FetchedPresetPayload {
  manifest: PresetManifest;
  glossaryFile: PresetGlossaryFile;
  /** Adopted into text-core's `GlossaryEntry` shape — same shape that
   *  {@link installPreset} writes to Dexie on confirm. */
  entries: ReturnType<typeof adoptPresetEntry>[];
}

/**
 * Run the fetch + validate stages of the install pipeline without writing
 * anything to Dexie. Useful for "diff before confirm" flows; after the user
 * confirms, callers should still call {@link installPreset} (which re-fetches
 * to guarantee atomic last-fetch-wins semantics — same throw contract).
 *
 * The "fetch twice" tradeoff is intentional: keeping the persist call coupled
 * to its own fetch means there's no window where the diff preview disagrees
 * with what landed (e.g. the upstream glossary changed between preview and
 * confirm). Worst case: a few hundred KB redundant. See call site in
 * UpdateDialog for the rationale.
 *
 * Throws the same typed errors as {@link installPreset}:
 *   - {@link CatalogUnavailableError} — network failure or non-2xx
 *   - {@link CatalogPayloadError}     — oversize / wrong content-type
 *   - {@link PresetValidationError}   — invalid JSON / schema mismatch
 *   - {@link PresetVersionMismatchError} — `minSkrebeVersion` too high
 */
export async function fetchAndValidatePreset(
  indexEntry: IndexEntry
): Promise<FetchedPresetPayload> {
  const { presetManifestValidator, glossaryFileValidator } =
    await getValidators();

  const manifest = await fetchAndValidate<PresetManifest>(
    indexEntry.manifestUrl,
    indexEntry.id,
    {
      sizeCap: MAX_MANIFEST_BYTES,
      label: "manifest",
      validate: (value) => {
        const r = presetManifestValidator.safeParse(value);
        return r.success
          ? { success: true, data: r.data as PresetManifest }
          : {
              success: false,
              issues: r.error.issues.map((issue) => ({
                path: issue.path.map((seg) =>
                  typeof seg === "symbol" ? String(seg) : seg
                ),
                message: issue.message,
              })),
            };
      },
    }
  );

  // Catalog-entry `id` and manifest `id` must match. The installed record
  // is keyed on `manifest.id` but update detection looks up by catalog
  // `indexEntry.id` — a mismatch (custom/misconfigured catalog) silently
  // breaks update mapping or, worse, lets one catalog entry overwrite an
  // unrelated installed preset that happens to share the manifest id.
  if (manifest.id !== indexEntry.id) {
    throw new PresetValidationError(
      `manifest id "${manifest.id}" does not match catalog entry id "${indexEntry.id}"`,
      indexEntry.id,
      [
        {
          path: ["id"],
          message: `expected "${indexEntry.id}", got "${manifest.id}"`,
        },
      ]
    );
  }

  // `minSkrebeVersion` is the gate to "this preset uses APIs your app
  // doesn't ship yet". Skip the check when the build doesn't expose
  // `NEXT_PUBLIC_APP_VERSION` (dev mode) so we don't accidentally block
  // local install of every preset that declares a min version.
  if (manifest.minSkrebeVersion) {
    const running = getRunningAppVersion();
    if (
      running !== null &&
      compareSemver(running, manifest.minSkrebeVersion) === -1
    ) {
      throw new PresetVersionMismatchError(
        `preset ${indexEntry.id} requires Skrebe ${manifest.minSkrebeVersion}, running ${running}`,
        indexEntry.id,
        manifest.minSkrebeVersion,
        running
      );
    }
  }

  const glossaryFile = await fetchAndValidate<PresetGlossaryFile>(
    indexEntry.glossaryUrl,
    indexEntry.id,
    {
      sizeCap: MAX_GLOSSARY_BYTES,
      label: "glossary",
      validate: (value) => {
        const r = glossaryFileValidator.safeParse(value);
        return r.success
          ? { success: true, data: r.data as PresetGlossaryFile }
          : {
              success: false,
              issues: r.error.issues.map((issue) => ({
                path: issue.path.map((seg) =>
                  typeof seg === "symbol" ? String(seg) : seg
                ),
                message: issue.message,
              })),
            };
      },
    }
  );

  const entries = glossaryFile.entries.map((e: GlossaryFileEntry) =>
    adoptPresetEntry(e, manifest)
  );

  return { manifest, glossaryFile, entries };
}

/**
 * Run the full install pipeline for a catalog entry. On success, the
 * returned record is already persisted in Dexie — the caller does not
 * need to call `InstalledPresetService.install()` itself.
 *
 * Throws typed errors per the marketplace family:
 *   - {@link CatalogUnavailableError} — network failure or non-2xx
 *   - {@link CatalogPayloadError}     — oversize / wrong content-type
 *   - {@link PresetValidationError}   — invalid JSON / schema mismatch
 *   - {@link PresetVersionMismatchError} — `minSkrebeVersion` too high
 *   - {@link MarketplaceError}        — Dexie write failure
 */
export async function installPreset(
  indexEntry: IndexEntry
): Promise<InstalledPreset> {
  const { manifest, entries } = await fetchAndValidatePreset(indexEntry);

  const record: InstalledPreset = {
    id: manifest.id,
    manifest,
    entries,
    installedAt: Date.now(),
    installedVersion: manifest.version,
  };

  return InstalledPresetService.install(record);
}
