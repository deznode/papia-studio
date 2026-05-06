import { z } from "zod";

// `papia.tm.json` is a project-root translation memory that all three Papia
// surfaces honor when present (skrebe-web, vscode-papia, @papia/text-cli).
// Deliberately leaner than the IDB-side `TMEntry` (which carries
// confidence/approved/bundleId/timestamps): the project file is a portable
// interchange artifact, so the persisted shape is the minimum needed for
// fuzzy/exact lookup — `source`, `target`, optional `score`, optional `hash`.
// Literal `version: "1.0"` matches the glossary schema's forward-migration
// posture.

export const PAPIA_TM_VERSION = "1.0" as const;

export const projectTMEntrySchema = z
  .object({
    source: z.string().min(1),
    target: z.string().min(1),
    score: z.number().min(0).max(1).optional(),
    hash: z.string().min(1).optional(),
  })
  .strict();
export type ProjectTMEntry = z.infer<typeof projectTMEntrySchema>;

export const papiaTMSchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(PAPIA_TM_VERSION),
    entries: z.array(projectTMEntrySchema),
  })
  .strict();
export type ProjectTM = z.infer<typeof papiaTMSchema>;

export interface ParsePapiaTMError {
  ok: false;
  issues: z.core.$ZodIssue[];
}
export interface ParsePapiaTMSuccess {
  ok: true;
  value: ProjectTM;
}
export type ParsePapiaTMResult = ParsePapiaTMSuccess | ParsePapiaTMError;

export function parsePapiaTM(input: unknown): ParsePapiaTMResult {
  const result = papiaTMSchema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, issues: result.error.issues };
}
