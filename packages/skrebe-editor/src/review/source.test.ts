// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import {
  ProofreadSource,
  TranslateSource,
  type ProposalContext,
  type ReviewUnitInput,
  type TranslateServiceLike,
} from "./source";
import type {
  ProofreadResult,
  ProofreadRunRequest,
  ProofreadServiceLike,
} from "../proofread/service";

const wholeDoc: ProposalContext = { mode: "whole-doc" };

function unit(over: Partial<ReviewUnitInput> = {}): ReviewUnitInput {
  return {
    paragraphId: "h1:0",
    hash: "h1",
    startOffset: 0,
    text: "",
    ...over,
  };
}

describe("ProofreadSource", () => {
  it("maps proofread proposals to Proposal with provenance + derived hunks (parity)", async () => {
    const service: ProofreadServiceLike = {
      run: vi.fn(
        async (_req: ProofreadRunRequest): Promise<ProofreadResult> => ({
          proposals: [
            {
              paragraphId: "h1:0",
              before: "kasa branku",
              after: "kasa branka",
              rationale: "gender agreement",
              categories: ["glossary"],
              ruleIds: ["GLOSSARY_PREFER"],
            },
          ],
        })
      ),
    };
    const source = new ProofreadSource(service);

    const proposals = await source.generate(
      [unit({ paragraphId: "h1:0", hash: "h1", text: "kasa branku" })],
      wholeDoc
    );

    expect(proposals).toHaveLength(1);
    const p = proposals[0]!;
    // Shape parity with the pre-058 proofread proposal …
    expect(p.paragraphId).toBe("h1:0");
    expect(p.before).toBe("kasa branku");
    expect(p.after).toBe("kasa branka");
    expect(p.rationale).toBe("gender agreement");
    expect(p.categories).toEqual(["glossary"]);
    expect(p.ruleIds).toEqual(["GLOSSARY_PREFER"]);
    // … plus the two additive fields.
    expect(p.provenance).toBe("proofread");
    expect(p.hunks.length).toBeGreaterThan(0);
  });

  it("forwards mode/options and request shape to the service", async () => {
    const run = vi.fn(
      async (_req: ProofreadRunRequest): Promise<ProofreadResult> => ({
        proposals: [],
      })
    );
    const source = new ProofreadSource({ run });

    await source.generate(
      [unit({ paragraphId: "h9:42", hash: "h9", startOffset: 42, text: "x" })],
      { mode: "single-paragraph", options: { register: "formal" } }
    );

    expect(run).toHaveBeenCalledWith({
      mode: "single-paragraph",
      paragraphs: [{ id: "h9:42", hash: "h9", text: "x", startOffset: 42 }],
      options: { register: "formal" },
    });
  });

  it("short-circuits with no units (no service call)", async () => {
    const run = vi.fn();
    const source = new ProofreadSource({
      run,
    } as unknown as ProofreadServiceLike);
    expect(await source.generate([], wholeDoc)).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });
});

describe("TranslateSource", () => {
  function svc(afters: Record<string, string>): TranslateServiceLike {
    return {
      translate: vi.fn(async ({ units }) =>
        units
          .filter((u) => u.paragraphId in afters)
          .map((u) => ({
            paragraphId: u.paragraphId,
            after: afters[u.paragraphId]!,
          }))
      ),
    };
  }

  it("empty target → single insert hunk", async () => {
    const source = new TranslateSource(svc({ "h1:0": "Bon dia" }));
    const proposals = await source.generate(
      [unit({ paragraphId: "h1:0", text: "", sourceText: "Good morning" })],
      wholeDoc
    );
    expect(proposals).toHaveLength(1);
    const p = proposals[0]!;
    expect(p.before).toBe("");
    expect(p.after).toBe("Bon dia");
    expect(p.provenance).toBe("translate");
    expect(p.categories).toEqual(["translation"]);
    expect(p.hunks).toEqual([
      { beforeStart: 0, beforeEnd: 0, insText: "Bon dia" },
    ]);
  });

  it("non-empty target → multi-hunk diff via buildHunks", async () => {
    const source = new TranslateSource(svc({ "h1:0": "kasa branka nobu" }));
    const proposals = await source.generate(
      [
        unit({
          paragraphId: "h1:0",
          text: "kasa branku",
          sourceText: "new white house",
        }),
      ],
      wholeDoc
    );
    expect(proposals).toHaveLength(1);
    const p = proposals[0]!;
    expect(p.before).toBe("kasa branku");
    expect(p.after).toBe("kasa branka nobu");
    expect(p.hunks.length).toBeGreaterThan(0);
    // Hunks reconstruct `after` from `before`.
    let reconstructed = p.before;
    for (let i = p.hunks.length - 1; i >= 0; i--) {
      const h = p.hunks[i]!;
      reconstructed =
        reconstructed.slice(0, h.beforeStart) +
        h.insText +
        reconstructed.slice(h.beforeEnd);
    }
    expect(reconstructed).toBe(p.after);
  });

  it("skips units without source text, and no-op (identical) translations", async () => {
    const source = new TranslateSource(
      svc({ "h1:0": "same", "h3:9": "changed" })
    );
    const proposals = await source.generate(
      [
        unit({ paragraphId: "h0:0", text: "x" }), // no sourceText → skipped seed
        unit({ paragraphId: "h1:0", text: "same", sourceText: "same" }), // no-op
        unit({
          paragraphId: "h3:9",
          startOffset: 9,
          hash: "h3",
          text: "orig",
          sourceText: "src",
        }),
      ],
      wholeDoc
    );
    expect(proposals.map((p) => p.paragraphId)).toEqual(["h3:9"]);
  });

  it("returns [] when no unit has source text (no service call)", async () => {
    const translate = vi.fn();
    const source = new TranslateSource({
      translate,
    } as unknown as TranslateServiceLike);
    expect(await source.generate([unit({ text: "x" })], wholeDoc)).toEqual([]);
    expect(translate).not.toHaveBeenCalled();
  });
});
