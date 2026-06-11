import { describe, expect, it } from "vitest";

import {
  paragraphHash,
  paragraphId as buildParagraphId,
  segmentParagraphs,
} from "@papia/text-core";

import { findLiveParagraphByHashPrefix } from "../locate-paragraph";

const DOC_A = "Mas kel kasa é grandi.";
const DOC_B = "Segundu pargrafu.";
const DOC_C = "Tirseru pargrafu di teste.";
const DOC = `${DOC_A}\n\n${DOC_B}\n\n${DOC_C}`;

async function idFor(text: string, offset: number): Promise<string> {
  const hash = await paragraphHash(text);
  return buildParagraphId({ hash, startOffset: offset });
}

describe("findLiveParagraphByHashPrefix", () => {
  it("locates a paragraph at its stored offset (fast path)", async () => {
    const segments = segmentParagraphs(DOC);
    expect(segments.length).toBeGreaterThanOrEqual(2);
    const second = segments[1]!;
    const id = await idFor(second.text, second.startOffset);

    const match = await findLiveParagraphByHashPrefix(DOC, id);
    expect(match).not.toBeNull();
    expect(match!.startOffset).toBe(second.startOffset);
    expect(match!.text).toBe(second.text);
  });

  it("relocates a paragraph whose stored offset is now stale", async () => {
    // Build an id with the CORRECT hash for paragraph B but a wrong startOffset
    // — mirroring the post-accept state where paragraph A grew/shrank and
    // shifted everything downstream.
    const segments = segmentParagraphs(DOC);
    const second = segments[1]!;
    const hash = await paragraphHash(second.text);
    const staleId = buildParagraphId({
      hash,
      startOffset: second.startOffset - 5, // wrong offset
    });

    const match = await findLiveParagraphByHashPrefix(DOC, staleId);
    expect(match).not.toBeNull();
    // The helper returned the LIVE offset, not the stale one encoded in the id.
    expect(match!.startOffset).toBe(second.startOffset);
    expect(match!.text).toBe(second.text);
  });

  it("returns null when no paragraph hashes to the expected prefix", async () => {
    // Build an id whose hash prefix doesn't match any paragraph in the doc.
    const unrelated = await paragraphHash("Outra paragrafu ki ka sta na doc.");
    const orphanId = buildParagraphId({ hash: unrelated, startOffset: 0 });

    const match = await findLiveParagraphByHashPrefix(DOC, orphanId);
    expect(match).toBeNull();
  });

  it("returns null for a malformed paragraphId (no colon)", async () => {
    const match = await findLiveParagraphByHashPrefix(DOC, "garbage");
    expect(match).toBeNull();
  });

  it("returns null for an empty document", async () => {
    const id = await idFor(DOC_A, 0);
    const match = await findLiveParagraphByHashPrefix("", id);
    expect(match).toBeNull();
  });
});
