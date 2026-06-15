/**
 * preset-bundle-io — joint collection + glossary export/import envelope
 * (spec-049 FR-007 / FR-008). The `.papia-preset.json` file pairs an
 * exported collection with every device-local global-glossary entry so a
 * curator can hand off their full translation policy + dictionary to a
 * teammate in a single file.
 *
 * **Validation lives here, not at the DB layer.** `parsePresetBundle`
 * fully validates the envelope before any caller writes to Dexie (spec-049
 * Risk 4). On the export side `formatPresetBundle` mirrors the field-
 * omission semantics of `formatCollectionJSON` so a round-trip through
 * parse → format produces byte-equivalent JSON modulo `exportedAt`.
 */
import {
  PAPIA_DICTIONARY_VERSION,
  type Dialect,
  type GlossaryEntry,
  type GlossaryPolicy,
  type PartOfSpeech,
} from "@papia/text-core";
import type { CollectionEntry } from "@/lib/storage/db";
import type {
  CollectionJSON,
  CollectionJSONWord,
} from "@/lib/dictionary/dictionary-io";

/** Bundle envelope version. Increment + adjust `parsePresetBundle` on schema breaks. */
export const PRESET_BUNDLE_VERSION = 1 as const;

/** Envelope discriminator. Sniffed during file-pick before format selection. */
export const PRESET_BUNDLE_KIND = "papia-preset-bundle" as const;

/**
 * Joint export envelope. `collection` mirrors the on-disk JSON shape
 * produced by `formatCollectionJSON`; `glossary` mirrors
 * `exportGlossaryJSON` (lossless array of every device-local
 * `GlossaryEntry`).
 */
export interface PapiaPresetBundle {
  version: typeof PRESET_BUNDLE_VERSION;
  kind: typeof PRESET_BUNDLE_KIND;
  /** ISO-8601 UTC timestamp produced at export time. */
  exportedAt: string;
  collection: CollectionJSON;
  glossary: GlossaryEntry[];
}

/**
 * Discriminated error union returned by `parsePresetBundle`. Each kind
 * has just enough payload for the dialog to render a precise message
 * without hand-rolling a string at the call site.
 */
export type PresetBundleValidationError =
  | { kind: "parse-error"; message: string }
  | { kind: "not-an-object" }
  | { kind: "wrong-kind"; actual: unknown }
  | { kind: "wrong-version"; actual: unknown }
  | { kind: "missing-collection" }
  | { kind: "missing-glossary" };

/** Discriminated-union Result wrapper for parse outcomes. */
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

const VALID_POS: readonly PartOfSpeech[] = [
  "noun",
  "verb",
  "adj",
  "adv",
  "prep",
  "conj",
  "pron",
  "intj",
  "art",
  "other",
  "unknown",
];
const VALID_DIALECT: readonly Dialect[] = ["badiu", "sanpajudu", "common"];
const VALID_POLICIES: readonly GlossaryPolicy[] = [
  "must",
  "should",
  "avoid",
  "prefer",
];

/**
 * Serialize a collection + glossary pair to the bundle envelope. Field-
 * omission semantics for collection words mirror `formatCollectionJSON`
 * (optional fields dropped rather than emitted as `null`) so a re-export
 * after a parse-then-format round-trip stays byte-equivalent modulo
 * `exportedAt`.
 *
 * `glossary` entries are passed through verbatim; callers should pre-load
 * via `GlobalGlossaryService.getAll()`.
 */
export function formatPresetBundle(
  collection: { name: string; entries: CollectionEntry[] },
  glossary: GlossaryEntry[],
  options: { exportedAt?: string } = {}
): string {
  const collectionPayload: CollectionJSON = {
    version: PAPIA_DICTIONARY_VERSION,
    name: collection.name,
    words: collection.entries.map((e): CollectionJSONWord => {
      const out: CollectionJSONWord = { word: e.word };
      if (e.english !== undefined) out.english = e.english;
      if (e.pos !== undefined) out.pos = e.pos;
      if (e.dialect !== undefined) out.dialect = e.dialect;
      if (e.example !== undefined) out.example = e.example;
      if (e.notes !== undefined) out.notes = e.notes;
      return out;
    }),
  };
  const bundle: PapiaPresetBundle = {
    version: PRESET_BUNDLE_VERSION,
    kind: PRESET_BUNDLE_KIND,
    exportedAt: options.exportedAt ?? new Date().toISOString(),
    collection: collectionPayload,
    glossary,
  };
  return JSON.stringify(bundle, null, 2);
}

/**
 * Validate + parse a `.papia-preset.json` file. Returns a discriminated
 * `Result` so callers can render a precise error without throwing. **No
 * DB writes happen here** — the dialog inspects the result and decides
 * whether to commit (spec-049 Risk 4 mitigation).
 *
 * Validation is structural only (envelope kind + version, collection
 * presence + minimum shape, glossary array). Per-word and per-policy
 * row validation runs later inside `preset-bundle-import.ts` so partial
 * imports surface row-level skip reasons separately from envelope
 * failures.
 */
export function parsePresetBundle(
  raw: string
): Result<PapiaPresetBundle, PresetBundleValidationError> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      error: {
        kind: "parse-error",
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: { kind: "not-an-object" } };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.kind !== PRESET_BUNDLE_KIND) {
    return { ok: false, error: { kind: "wrong-kind", actual: obj.kind } };
  }
  if (obj.version !== PRESET_BUNDLE_VERSION) {
    return {
      ok: false,
      error: { kind: "wrong-version", actual: obj.version },
    };
  }
  if (!isCollectionJSON(obj.collection)) {
    return { ok: false, error: { kind: "missing-collection" } };
  }
  if (!Array.isArray(obj.glossary)) {
    return { ok: false, error: { kind: "missing-glossary" } };
  }
  return {
    ok: true,
    value: {
      version: PRESET_BUNDLE_VERSION,
      kind: PRESET_BUNDLE_KIND,
      exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : "",
      collection: obj.collection,
      glossary: obj.glossary,
    },
  };
}

/**
 * Human-readable message for a validation error. Kept here (next to the
 * union) so call sites stay free of error-formatting concerns.
 */
export function formatBundleError(err: PresetBundleValidationError): string {
  switch (err.kind) {
    case "parse-error":
      return `Could not read bundle file — ${err.message}`;
    case "not-an-object":
      return "Bundle file is not a JSON object";
    case "wrong-kind":
      return `Not a preset bundle (kind="${String(err.actual ?? "")}")`;
    case "wrong-version":
      return `Unsupported bundle version (${String(err.actual ?? "")})`;
    case "missing-collection":
      return "Bundle is missing the `collection` payload";
    case "missing-glossary":
      return "Bundle is missing the `glossary` array";
  }
}

// ---------- internal validators ----------

/**
 * Minimum-shape check for the embedded `CollectionJSON`. Mirrors the
 * positive validation in `parseCollectionJSON` (delegated to
 * `parsePapiaDictionary` there) without taking a hard dependency on the
 * CLI schema validator — bundle import wants envelope-level pass/fail,
 * and lets the inner-row CSV-style validator surface per-word skips.
 */
function isCollectionJSON(value: unknown): value is CollectionJSON {
  if (typeof value !== "object" || value === null) return false;
  const c = value as Record<string, unknown>;
  if (c.version !== PAPIA_DICTIONARY_VERSION) return false;
  if (!Array.isArray(c.words)) return false;
  for (const w of c.words) {
    if (typeof w !== "object" || w === null) return false;
    const obj = w as Record<string, unknown>;
    if (typeof obj.word !== "string") return false;
    if (obj.english !== undefined && typeof obj.english !== "string")
      return false;
    if (obj.pos !== undefined && !VALID_POS.includes(obj.pos as PartOfSpeech))
      return false;
    if (
      obj.dialect !== undefined &&
      !VALID_DIALECT.includes(obj.dialect as Dialect)
    )
      return false;
    if (obj.example !== undefined && typeof obj.example !== "string")
      return false;
    if (obj.notes !== undefined && typeof obj.notes !== "string") return false;
  }
  return true;
}

/**
 * Public utility — narrows `unknown` to a `GlossaryEntry` row-by-row.
 * Used by `preset-bundle-import.ts` when iterating over the bundle's
 * glossary side so callers can drop malformed rows without aborting the
 * whole import.
 */
export function isValidGlossaryEntryRow(
  value: unknown
): value is GlossaryEntry {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Record<string, unknown>;
  if (typeof e.id !== "string") return false;
  if (typeof e.source !== "string") return false;
  if (!Array.isArray(e.targets) || e.targets.length === 0) return false;
  if (!e.targets.every((t) => typeof t === "string")) return false;
  if (!VALID_POLICIES.includes(e.policy as GlossaryPolicy)) return false;
  if (e.notes !== undefined && typeof e.notes !== "string") return false;
  return true;
}
