import { z } from "zod";
import { nanoid } from "nanoid";
import type { UserWordEntry } from "../alupec/wordlist-merged.js";

// `papia.dictionary.json` is a project-root artifact (sibling of
// `papia.glossary.json`, per ADR-0012 P2/P4) listing words the project treats
// as valid Kriolu/foreign tokens so ALUPEC rules stop flagging them. It feeds
// the linter's `userWords` suppression path (see ALUPECLinter.lint) — a word
// listed here suppresses ANY rule that matches the full word containing it
// (C_HARD, C_SOFT, DIGRAPH_TX, Q, …).
//
// Suppression is by FULL WORD (see getFullWord in word-utils.ts), so multi-word
// brands need each constituent token: "VS Code" → "code", "Command Prompt" →
// "command". Matching is case-insensitive.

export const PAPIA_DICTIONARY_VERSION = 1 as const;

/**
 * A dictionary word is either a bare token string or an object carrying
 * optional documentation metadata. Only `word` affects linting; the
 * remaining fields are for human maintainers — `english` / `notes` flow
 * into the `UserWordEntry`, while `pos` / `dialect` / `example` exist so
 * curator-emitted exports (spec 048 collections) round-trip through this
 * schema without losing fields. The CLI consumer (`toUserWordEntries`)
 * ignores the curator fields.
 */
export const dictionaryWordSchema = z.union([
  z.string().min(1),
  z
    .object({
      word: z.string().min(1),
      english: z.string().optional(),
      notes: z.string().optional(),
      pos: z.string().optional(),
      dialect: z.string().optional(),
      example: z.string().optional(),
    })
    .strict(),
]);
export type DictionaryWord = z.infer<typeof dictionaryWordSchema>;

export const papiaDictionarySchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(PAPIA_DICTIONARY_VERSION),
    /**
     * Optional display name carried by collection exports (spec 048). The CLI
     * ignores it; the workbench uses it to seed the imported collection's
     * `db.collections.name` when present.
     */
    name: z.string().optional(),
    words: z.array(dictionaryWordSchema),
  })
  .strict();
export type PapiaDictionary = z.infer<typeof papiaDictionarySchema>;

export interface ParsePapiaDictionaryError {
  ok: false;
  issues: z.core.$ZodIssue[];
}
export interface ParsePapiaDictionarySuccess {
  ok: true;
  value: PapiaDictionary;
}
export type ParsePapiaDictionaryResult =
  | ParsePapiaDictionarySuccess
  | ParsePapiaDictionaryError;

export function parsePapiaDictionary(
  input: unknown
): ParsePapiaDictionaryResult {
  const result = papiaDictionarySchema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, issues: result.error.issues };
}

/**
 * Map a parsed `papia.dictionary.json` into the runtime `UserWordEntry[]` the
 * linter consumes. Fills the synthetic fields (`id`, `createdAt`, `source`)
 * the file omits; `createdAt` is set to load time since the file carries no
 * provenance timestamp.
 */
export function toUserWordEntries(dict: PapiaDictionary): UserWordEntry[] {
  const createdAt = new Date().toISOString();
  return dict.words.map((w) => {
    const word = typeof w === "string" ? w : w.word;
    const english = typeof w === "string" ? undefined : w.english;
    const notes = typeof w === "string" ? undefined : w.notes;
    return {
      id: nanoid(),
      word,
      source: "user" as const,
      createdAt,
      ...(english !== undefined && { english }),
      ...(notes !== undefined && { notes }),
    };
  });
}
