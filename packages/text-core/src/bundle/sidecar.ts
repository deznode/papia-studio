/**
 * Sidecar schema for the on-disk `<bundleId>.papia.json` companion file
 * introduced by ADR-0012 P1 (filesystem mode).
 *
 * Per ADR-0012 Q6 (resolved 2026-05-05): the bundle on-disk format stays at
 * `BUNDLE_VERSION = "0.3"` and the sidecar carries its own `sidecarVersion`
 * so the two layers evolve independently. The sidecar holds metadata that
 * doesn't belong in the canonical `.md` file: annotations, glossary refs,
 * TM pointers, and the review log.
 *
 * Lazy-create: a sidecar is written only when it would carry payload. The
 * `splitBundleSidecar()` helper computes the lazy split for the FS adapter.
 */
import { z } from "zod";
import type { DocumentBundle } from "./types.js";

export const SIDECAR_VERSION = "1.0" as const;

// Minimal pass-through schemas for primitives the sidecar carries. These
// mirror the TS interfaces in `annotations.ts` / `glossary.ts` / `types.ts`
// without re-encoding every field — `passthrough()` keeps fields the
// validator doesn't care about, while `strict()` at the top level still
// rejects unknown sidecar root keys (AC-4.5).

const annotationSchema = z
  .object({
    id: z.string().min(1),
    type: z.string().min(1),
    severity: z.string().min(1),
    message: z.string(),
    rule_id: z.string(),
    createdAt: z.string(),
  })
  .passthrough();

const glossaryRefSchema = z
  .object({
    id: z.string().min(1),
  })
  .passthrough();

const tmPointerSchema = z
  .object({
    id: z.string().min(1),
  })
  .passthrough();

const reviewEventSchema = z
  .object({
    id: z.string().min(1),
    type: z.string().min(1),
    timestamp: z.string().min(1),
  })
  .passthrough();

export const sidecarSchema = z
  .object({
    sidecarVersion: z.literal(SIDECAR_VERSION),
    /**
     * Human-readable title — emitted only when it differs from the on-disk
     * filename (which is the canonical bundle id). Absence = title equals
     * filename, no override needed.
     */
    title: z.string().optional(),
    /**
     * File extension actually used on disk. Emitted only for `mdx` since
     * `md` is the default. Lets `.mdx` round-trip on save without being
     * silently rewritten as `.md`.
     */
    fileExtension: z.enum(["md", "mdx"]).optional(),
    annotations: z.array(annotationSchema).default([]),
    glossaryRefs: z.array(glossaryRefSchema).default([]),
    tmPointers: z.array(tmPointerSchema).default([]),
    reviewLog: z.array(reviewEventSchema).default([]),
  })
  .strict();

export type Sidecar = z.infer<typeof sidecarSchema>;

/**
 * Migrate a raw sidecar payload to the current `SIDECAR_VERSION`.
 *
 * v1.0 is the initial schema, so the migration is effectively a passthrough:
 * inputs missing `sidecarVersion` are stamped to "1.0" so downstream
 * validation succeeds. The function exists primarily to establish the
 * upgrade seam — future versions can branch on the existing
 * `sidecarVersion` field, mirroring `migrateBundle()`.
 */
export function migrateSidecar(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  if (typeof data.sidecarVersion !== "string") {
    return { ...data, sidecarVersion: SIDECAR_VERSION };
  }
  return data;
}

/**
 * Split a `DocumentBundle` into the markdown payload (always required) and
 * an optional sidecar payload. Returns `{ markdown }` only when the bundle
 * has nothing worth persisting alongside — the FS adapter uses this to skip
 * writing an empty `<id>.papia.json` (FR-5 / AC-5.2 lazy-create).
 *
 * A sidecar is emitted when *any* of the following holds:
 *  - `annotations`, `glossary`, `translationMemory`, or a non-`"created"`
 *    `reviewLog` entry has at least one item.
 *  - `meta.title` differs from `meta.id` — the user-visible title is not
 *    derivable from the filename alone, so it must be persisted.
 *  - `meta.fileExtension === "mdx"` — round-trip the override so `.mdx`
 *    files don't get silently rewritten as `.md` on save.
 *
 * The auto-injected `"created"` event that adapters add during `create()`
 * does not on its own force a sidecar (AC-5.2). The markdown half is
 * `bundle.target.text` (canonical Kriolu side); falls back to
 * `bundle.source.text` for source-only bundles, then to `""`.
 */
export function splitBundleSidecar(bundle: DocumentBundle): {
  markdown: string;
  sidecar?: Sidecar;
} {
  const markdown = bundle.target?.text ?? bundle.source?.text ?? "";

  const annotations = bundle.annotations ?? [];
  const glossary = bundle.glossary ?? [];
  const translationMemory = bundle.translationMemory ?? [];
  const reviewLog = bundle.reviewLog ?? [];
  // Exclude the auto-injected "created" event from the payload heuristic so
  // a freshly-created bundle with no other metadata stays sidecar-free.
  const meaningfulReviewLog = reviewLog.filter((e) => e.type !== "created");

  const hasPayload =
    annotations.length > 0 ||
    glossary.length > 0 ||
    translationMemory.length > 0 ||
    meaningfulReviewLog.length > 0;

  const titleOverride =
    bundle.meta.title !== bundle.meta.id ? bundle.meta.title : undefined;
  const extensionOverride =
    bundle.meta.fileExtension === "mdx" ? "mdx" : undefined;

  if (
    !hasPayload &&
    titleOverride === undefined &&
    extensionOverride === undefined
  ) {
    return { markdown };
  }

  // Bridge through `unknown` because Zod's `passthrough()` infers an
  // `[x: string]: unknown` index signature that the strict `Annotation` /
  // `ReviewEvent` interfaces don't carry. Runtime shape is identical;
  // sidecarSchema validates it on read (see splitBundleSidecar tests).
  const sidecar: Sidecar = {
    sidecarVersion: SIDECAR_VERSION,
    ...(titleOverride !== undefined && { title: titleOverride }),
    ...(extensionOverride !== undefined && {
      fileExtension: extensionOverride,
    }),
    annotations: annotations as unknown as Sidecar["annotations"],
    glossaryRefs: glossary.map((g) => ({ id: g.id })),
    tmPointers: translationMemory.map((t) => ({ id: t.id })),
    reviewLog: reviewLog as unknown as Sidecar["reviewLog"],
  };

  return { markdown, sidecar };
}
