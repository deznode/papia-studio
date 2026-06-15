import { z } from "zod";

// `papia.glossary.json` is a project-root artifact consumed by every Papia
// surface (skrebe-web, vscode-papia, @papia/text-cli) per ADR-0012 P2/P4. The
// schema mirrors the in-memory `GlossaryEntry` shape from `../glossary.ts`,
// minus the legacy DictionaryEntry fields, so a project file round-trips
// through the runtime without translation. Literal `version: "1.0"` keeps the
// door open for forward migrations the way spec 035's `sidecarVersion` does.

export const PAPIA_GLOSSARY_VERSION = "1.0" as const;

// `prefer` (spec 056 / ADR-0028) is an additive enum value — the `version` literal stays
// "1.0" because the entry *shape* is unchanged (Fork 1 = Option B). Older readers reject
// `prefer` as an unknown policy and degrade gracefully.
export const glossaryPolicySchema = z.enum([
  "must",
  "should",
  "avoid",
  "prefer",
]);
export type GlossaryPolicyValue = z.infer<typeof glossaryPolicySchema>;

export const projectGlossaryEntrySchema = z
  .object({
    id: z.string().min(1),
    source: z.string().min(1),
    targets: z.array(z.string().min(1)).min(1),
    policy: glossaryPolicySchema,
    context: z.string().optional(),
    notes: z.string().optional(),
  })
  .strict();
export type ProjectGlossaryEntry = z.infer<typeof projectGlossaryEntrySchema>;

export const papiaGlossarySchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(PAPIA_GLOSSARY_VERSION),
    entries: z.array(projectGlossaryEntrySchema),
  })
  .strict();
export type ProjectGlossary = z.infer<typeof papiaGlossarySchema>;

export interface ParsePapiaGlossaryError {
  ok: false;
  issues: z.core.$ZodIssue[];
}
export interface ParsePapiaGlossarySuccess {
  ok: true;
  value: ProjectGlossary;
}
export type ParsePapiaGlossaryResult =
  | ParsePapiaGlossarySuccess
  | ParsePapiaGlossaryError;

export function parsePapiaGlossary(input: unknown): ParsePapiaGlossaryResult {
  const result = papiaGlossarySchema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, issues: result.error.issues };
}
