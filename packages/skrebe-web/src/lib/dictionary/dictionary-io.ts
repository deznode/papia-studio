/**
 * dictionary-io — CSV + JSON serialize/parse for spec-048 collection
 * import/export. Follows the structural template of `glossary-io.ts`
 * (RFC-4180 CSV escaping, type-guard JSON validation) and emits a JSON
 * shape that round-trips through the CLI's `parsePapiaDictionary`
 * (after the additive schema extension in
 * `text-core/src/config/papia-dictionary-schema.ts`).
 *
 * Workbench-import contract (FR-010): `word` + `english` required;
 * `pos`/`dialect`/`example`/`notes` optional and enum-validated.
 * Invalid rows surface as `SkipReason[]` so the import preview can show
 * the first five skip causes per spec.
 */
import {
  PAPIA_DICTIONARY_VERSION,
  parsePapiaDictionary,
  type Dialect,
  type PartOfSpeech,
} from "@papia/text-core";
import type { CollectionEntry } from "@/lib/storage/db";

export interface SkipReason {
  /** 1-based line / row index (CSV: line; JSON: array index + 1). */
  line: number;
  /** Human-readable cause. */
  reason: string;
}

/**
 * Validated row ready for a `db.collectionEntries.add({ id, collectionId,
 * createdAt, ...input })` call. Mirrors `CollectionEntry` minus the
 * caller-owned fields.
 */
export interface CollectionEntryInput {
  word: string;
  english: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  example?: string;
  notes?: string;
}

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

const CSV_COLUMNS = [
  "word",
  "english",
  "pos",
  "dialect",
  "example",
  "notes",
] as const;
type CsvColumn = (typeof CSV_COLUMNS)[number];

// ---------- CSV ----------

/**
 * RFC-4180 CSV serializer. Header row is `word,english,pos,dialect,example,notes`.
 * Empty fields emit as bare empty strings (not quoted).
 */
export function formatCollectionCSV(entries: CollectionEntry[]): string {
  const header = CSV_COLUMNS.join(",");
  const rows = entries.map((e) =>
    [
      csvEscape(e.word),
      csvEscape(e.english ?? ""),
      csvEscape(e.pos ?? ""),
      csvEscape(e.dialect ?? ""),
      csvEscape(e.example ?? ""),
      csvEscape(e.notes ?? ""),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

/**
 * RFC-4180 CSV parser. Header row required; column order tolerated by
 * name (per FR-010 AC). `word` + `english` are required columns;
 * everything else optional. Returns `valid` rows plus per-line `skipped`
 * causes so the import dialog can show the first five.
 */
export function parseCollectionCSV(text: string): {
  valid: CollectionEntryInput[];
  skipped: SkipReason[];
} {
  const valid: CollectionEntryInput[] = [];
  const skipped: SkipReason[] = [];
  const records = parseCSVRecords(text);
  if (records.length === 0) {
    return { valid, skipped };
  }
  const header = records[0]!;
  const headerCells = header.fields.map((h) => h.trim().toLowerCase());
  const cols = mapHeaderColumns(headerCells);
  if (cols.word === undefined || cols.english === undefined) {
    skipped.push({
      line: header.line,
      reason:
        "header missing required columns (word, english) — got: " +
        (headerCells.join(",") || "(empty)"),
    });
    return { valid, skipped };
  }
  for (let i = 1; i < records.length; i++) {
    const record = records[i]!;
    const fields = record.fields;
    const get = (col: CsvColumn): string => {
      const idx = cols[col];
      if (idx === undefined) return "";
      const v = fields[idx];
      return v === undefined ? "" : v.trim();
    };
    const word = get("word");
    const english = get("english");
    if (!word) {
      skipped.push({ line: record.line, reason: "missing word" });
      continue;
    }
    if (!english) {
      skipped.push({
        line: record.line,
        reason: `missing english: "${word}"`,
      });
      continue;
    }
    const pos = get("pos");
    const dialect = get("dialect");
    const example = get("example");
    const notes = get("notes");
    if (pos && !VALID_POS.includes(pos as PartOfSpeech)) {
      skipped.push({
        line: record.line,
        reason: `invalid pos "${pos}" on "${word}"`,
      });
      continue;
    }
    if (dialect && !VALID_DIALECT.includes(dialect as Dialect)) {
      skipped.push({
        line: record.line,
        reason: `invalid dialect "${dialect}" on "${word}"`,
      });
      continue;
    }
    valid.push({
      word: word.toLowerCase(),
      english,
      ...(pos ? { pos: pos as PartOfSpeech } : {}),
      ...(dialect ? { dialect: dialect as Dialect } : {}),
      ...(example ? { example } : {}),
      ...(notes ? { notes } : {}),
    });
  }
  return { valid, skipped };
}

// ---------- JSON ----------

/**
 * Canonical workbench JSON shape — additive superset of the CLI's
 * `papia.dictionary.json`. Passes `parsePapiaDictionary` after the
 * text-core schema extension that adds optional `name` + per-word
 * `pos` / `dialect` / `example`.
 */
export interface CollectionJSON {
  $schema?: string;
  version: typeof PAPIA_DICTIONARY_VERSION;
  name?: string;
  words: CollectionJSONWord[];
}

export interface CollectionJSONWord {
  word: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  example?: string;
  notes?: string;
}

/**
 * Serialize a collection to the CLI-compatible JSON shape. Output is
 * stable: keys emitted in `word, english, pos, dialect, example, notes`
 * order; optional fields are dropped (not emitted as `null`).
 */
export function formatCollectionJSON(payload: {
  name: string;
  entries: CollectionEntry[];
}): string {
  const out: CollectionJSON = {
    version: PAPIA_DICTIONARY_VERSION,
    name: payload.name,
    words: payload.entries.map((e) => ({
      word: e.word,
      ...(e.english !== undefined ? { english: e.english } : {}),
      ...(e.pos !== undefined ? { pos: e.pos } : {}),
      ...(e.dialect !== undefined ? { dialect: e.dialect } : {}),
      ...(e.example !== undefined ? { example: e.example } : {}),
      ...(e.notes !== undefined ? { notes: e.notes } : {}),
    })),
  };
  return JSON.stringify(out, null, 2);
}

/**
 * Parse a workbench JSON file. Delegates schema validation to the CLI's
 * `parsePapiaDictionary` (cross-package contract), then layers the
 * workbench-import rules (`english` required, enum-validated `pos` /
 * `dialect`) on top. Throws on schema errors so the dialog can surface
 * a clean message; partial-validity surfaces via `skipped`.
 */
export function parseCollectionJSON(text: string): {
  name?: string;
  valid: CollectionEntryInput[];
  skipped: SkipReason[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON: ${msg}`);
  }
  const result = parsePapiaDictionary(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(`Schema error: ${issues}`);
  }

  const valid: CollectionEntryInput[] = [];
  const skipped: SkipReason[] = [];
  result.value.words.forEach((w, i) => {
    const lineNo = i + 1;
    const word = typeof w === "string" ? w : w.word;
    if (!word) {
      skipped.push({ line: lineNo, reason: "missing word" });
      return;
    }
    const obj = typeof w === "string" ? undefined : w;
    const english = obj?.english ?? "";
    if (!english) {
      skipped.push({
        line: lineNo,
        reason: `missing english: "${word}"`,
      });
      return;
    }
    if (obj?.pos && !VALID_POS.includes(obj.pos as PartOfSpeech)) {
      skipped.push({
        line: lineNo,
        reason: `invalid pos "${obj.pos}" on "${word}"`,
      });
      return;
    }
    if (obj?.dialect && !VALID_DIALECT.includes(obj.dialect as Dialect)) {
      skipped.push({
        line: lineNo,
        reason: `invalid dialect "${obj.dialect}" on "${word}"`,
      });
      return;
    }
    valid.push({
      word: word.toLowerCase(),
      english,
      ...(obj?.pos ? { pos: obj.pos as PartOfSpeech } : {}),
      ...(obj?.dialect ? { dialect: obj.dialect as Dialect } : {}),
      ...(obj?.example ? { example: obj.example } : {}),
      ...(obj?.notes ? { notes: obj.notes } : {}),
    });
  });
  return { name: result.value.name, valid, skipped };
}

// ---------- helpers (CSV primitives mirror glossary-io.ts) ----------

function mapHeaderColumns(
  headerCells: string[]
): Partial<Record<CsvColumn, number>> {
  const cols: Partial<Record<CsvColumn, number>> = {};
  headerCells.forEach((cell, i) => {
    if ((CSV_COLUMNS as readonly string[]).includes(cell)) {
      cols[cell as CsvColumn] = i;
    }
  });
  return cols;
}

/** RFC-4180 quote-if-needed (comma, quote, or newline). */
function csvEscape(value: string): string {
  if (
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

interface CSVRecord {
  /** Parsed field values for this record (one per CSV column). */
  fields: string[];
  /** 1-based physical line on which this record begins. */
  line: number;
}

/**
 * RFC-4180 record tokenizer. Walks the input char-by-char tracking quote
 * state, so embedded `\n`/`\r` inside quoted fields are preserved instead
 * of splitting a single record into multiple broken rows. Each emitted
 * record carries its starting physical line so `SkipReason.line` stays
 * meaningful even when prior records contained multiline content.
 *
 * Handles `\r`, `\n`, and `\r\n` as record terminators (unquoted) and
 * preserves them verbatim inside quoted fields. Blank input lines between
 * records are skipped silently (matching the prior line-split behavior).
 */
function parseCSVRecords(text: string): CSVRecord[] {
  const records: CSVRecord[] = [];
  let fields: string[] = [];
  let current = "";
  let inQuotes = false;
  let physicalLine = 1;
  let recordStartLine = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else if (ch === "\r") {
        current += ch;
        physicalLine++;
        if (text[i + 1] === "\n") {
          current += "\n";
          i++;
        }
      } else if (ch === "\n") {
        current += ch;
        physicalLine++;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current);
      current = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      physicalLine++;
      if (fields.length > 0 || current.length > 0) {
        fields.push(current);
        records.push({ fields, line: recordStartLine });
        fields = [];
        current = "";
      }
      recordStartLine = physicalLine;
    } else {
      current += ch;
    }
  }

  if (fields.length > 0 || current.length > 0) {
    fields.push(current);
    records.push({ fields, line: recordStartLine });
  }

  return records;
}
