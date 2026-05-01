import { nanoid } from "nanoid";
import type { GlossaryEntry, GlossaryPolicy } from "@papia/text-core";

const VALID_POLICIES: GlossaryPolicy[] = ["must", "should", "avoid"];

/**
 * Export glossary entries as CSV.
 * Columns: source, targets (pipe-separated), policy, notes
 */
export function exportGlossaryCSV(entries: GlossaryEntry[]): string {
  const header = "source,targets,policy,notes";
  const rows = entries.map((e) => {
    const source = csvEscape(e.source);
    const targets = csvEscape(e.targets.join("|"));
    const policy = e.policy;
    const notes = csvEscape(e.notes ?? "");
    return `${source},${targets},${policy},${notes}`;
  });
  return [header, ...rows].join("\n");
}

/**
 * Export glossary entries as JSON (lossless format).
 */
export function exportGlossaryJSON(entries: GlossaryEntry[]): string {
  return JSON.stringify(entries, null, 2);
}

/**
 * Import glossary entries from CSV text.
 * Assigns new IDs to all imported entries.
 */
export function importGlossaryCSV(text: string): GlossaryEntry[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];

  // Skip header row
  const entries: GlossaryEntry[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line === undefined) continue;
    const fields = parseCSVLine(line);
    if (fields.length < 3) continue;

    const [source, targets, policy, notes] = fields;
    const policyValue = (policy?.trim() ?? "must") as GlossaryPolicy;

    if (!VALID_POLICIES.includes(policyValue)) continue;

    const targetList = (targets ?? "")
      .split("|")
      .map((t) => t.trim())
      .filter(Boolean);

    if (targetList.length === 0) continue;

    entries.push({
      id: nanoid(),
      source: source?.trim() ?? "",
      targets: targetList,
      policy: policyValue,
      notes: notes?.trim() || undefined,
    });
  }

  return entries;
}

/** Type guard for valid glossary entry shape */
function isValidGlossaryEntry(e: unknown): e is {
  targets: string[];
  policy: GlossaryPolicy;
  source?: unknown;
  notes?: unknown;
} {
  if (typeof e !== "object" || e === null) return false;
  const obj = e as Record<string, unknown>;
  return (
    Array.isArray(obj.targets) &&
    obj.targets.length > 0 &&
    VALID_POLICIES.includes(obj.policy as GlossaryPolicy)
  );
}

/**
 * Import glossary entries from JSON text.
 * Assigns new IDs to all imported entries.
 */
export function importGlossaryJSON(text: string): GlossaryEntry[] {
  const parsed = JSON.parse(text);

  if (!Array.isArray(parsed)) {
    throw new Error("Expected a JSON array of glossary entries");
  }

  return parsed.filter(isValidGlossaryEntry).map((e) => ({
    id: nanoid(),
    source: String(e.source ?? ""),
    targets: e.targets.map(String),
    policy: e.policy,
    notes: e.notes ? String(e.notes) : undefined,
  }));
}

/** Escape a value for CSV (wrap in quotes if it contains comma, quote, or newline) */
function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Parse a single CSV line respecting quoted fields */
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        fields.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
  }

  fields.push(current);
  return fields;
}
