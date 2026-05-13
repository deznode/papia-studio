import { z } from "zod";

// Per ADR-0012 Open Question 4: shared `papia.config.json` schema consumed by
// every Papia surface (skrebe-web, VS Code extension, CLI, future LSP). Lives
// in @papia/text-core so each surface validates the same way. Stays
// runtime-agnostic — no fs / keychain access here; see resolve.ts for the
// pluggable resolver.

export const aiProviderSchema = z.enum(["google", "anthropic", "openai"]);
export type AIProvider = z.infer<typeof aiProviderSchema>;

// Discriminated union of how a surface should obtain an API key. Storing a
// literal key in a config file that may be committed is a security risk; the
// `literal` variant exists for power users (e.g. ad-hoc local experiments) and
// is documented as discouraged. The envVar / keychain variants point at where
// the key actually lives.
export const apiKeySourceSchema = z.union([
  z.object({ envVar: z.string().min(1) }).strict(),
  z
    .object({
      keychain: z
        .object({
          service: z.string().min(1),
          account: z.string().min(1),
        })
        .strict(),
    })
    .strict(),
  z.object({ literal: z.string().min(1) }).strict(),
]);
export type ApiKeySource = z.infer<typeof apiKeySourceSchema>;

export const PAPIA_CONFIG_VERSION = 1 as const;

// Per spec 038-alupec-and-rule: opt-in spec-strict conjunction nudges. Surfaced
// here (not just in vscode-papia settings) so other surfaces (CLI, future LSP)
// can read the same canonical value. Additive — existing configs without an
// `alupec` key parse unchanged.
export const alupecConfigSchema = z
  .object({
    strictSpec: z.boolean().optional(),
  })
  .strict();
export type AlupecConfig = z.infer<typeof alupecConfigSchema>;

export const papiaConfigSchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(PAPIA_CONFIG_VERSION),
    aiProvider: aiProviderSchema.optional(),
    aiModel: z.string().min(1).optional(),
    apiKey: apiKeySourceSchema.optional(),
    alupec: alupecConfigSchema.optional(),
  })
  .strict();
export type PapiaConfig = z.infer<typeof papiaConfigSchema>;

export interface ParsePapiaConfigError {
  ok: false;
  issues: z.core.$ZodIssue[];
}
export interface ParsePapiaConfigSuccess {
  ok: true;
  value: PapiaConfig;
}
export type ParsePapiaConfigResult =
  | ParsePapiaConfigSuccess
  | ParsePapiaConfigError;

export function parsePapiaConfig(input: unknown): ParsePapiaConfigResult {
  const result = papiaConfigSchema.safeParse(input);
  return result.success
    ? { ok: true, value: result.data }
    : { ok: false, issues: result.error.issues };
}
