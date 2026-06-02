import { describe, expect, it } from "vitest";

import { segmentParagraphs } from "./segment-paragraphs.js";

describe("segmentParagraphs", () => {
  it("returns [] for empty input", () => {
    expect(segmentParagraphs("")).toEqual([]);
  });

  it("returns [] for whitespace-only input", () => {
    expect(segmentParagraphs("   \n  \n  ")).toEqual([]);
  });

  it("emits a single prose paragraph for a one-paragraph doc", () => {
    const text = "Nu sa li.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      index: 0,
      text: "Nu sa li.",
      kind: "prose",
      startOffset: 0,
      endOffset: 9,
    });
  });

  it("splits paragraphs on blank lines", () => {
    const text = "Primeru paragrafu.\n\nSegundu paragrafu.";
    const out = segmentParagraphs(text);
    expect(out.map((p) => p.text)).toEqual([
      "Primeru paragrafu.",
      "Segundu paragrafu.",
    ]);
    expect(out[0]?.startOffset).toBe(0);
    expect(out[0]?.endOffset).toBe(18);
    expect(out[1]?.startOffset).toBe(20);
    expect(out[1]?.endOffset).toBe(38);
    expect(out[0]?.kind).toBe("prose");
    expect(out[1]?.kind).toBe("prose");
    expect(out[0]?.index).toBe(0);
    expect(out[1]?.index).toBe(1);
  });

  it("keeps multi-line prose as one paragraph", () => {
    const text = "Linha un\nLinha dos\n\nDi novu.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(2);
    expect(out[0]?.text).toBe("Linha un\nLinha dos");
    expect(out[0]?.kind).toBe("prose");
    expect(out[1]?.text).toBe("Di novu.");
  });

  it("skips YAML frontmatter at the document start", () => {
    const text = "---\ntitle: Hello\n---\n\nBon dia. Nu sa li.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(1);
    expect(out[0]?.text).toBe("Bon dia. Nu sa li.");
    // Offset should still point inside the original document.
    expect(text.slice(out[0]!.startOffset, out[0]!.endOffset)).toBe(
      "Bon dia. Nu sa li."
    );
  });

  it("skips fenced code blocks", () => {
    const text =
      "Antis di kódigu.\n\n```ts\nconst x = 1;\nconst y = 2;\n```\n\nDipos di kódigu.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(2);
    expect(out[0]?.text).toBe("Antis di kódigu.");
    expect(out[1]?.text).toBe("Dipos di kódigu.");
  });

  it("also skips ~~~ fenced code blocks", () => {
    const text = "Antis.\n\n~~~\nfoo\nbar\n~~~\n\nDipos.";
    const out = segmentParagraphs(text);
    expect(out.map((p) => p.text)).toEqual(["Antis.", "Dipos."]);
  });

  it("emits one entry per list item for bullet lists", () => {
    const text = "- un\n- dos\n- tres";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(3);
    expect(out.map((p) => p.kind)).toEqual([
      "list-item",
      "list-item",
      "list-item",
    ]);
    expect(out.map((p) => p.text)).toEqual(["- un", "- dos", "- tres"]);
    expect(out.map((p) => p.index)).toEqual([0, 1, 2]);
  });

  it("emits one entry per list item for ordered lists", () => {
    const text = "1. Primeru\n2. Segundu\n3. Tirseru";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(3);
    expect(out.every((p) => p.kind === "list-item")).toBe(true);
  });

  it("emits a blockquote block as one entry", () => {
    const text = "> Citasaun di alguen.\n> Sigundu linha.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(1);
    expect(out[0]?.kind).toBe("blockquote");
    expect(out[0]?.text).toBe("> Citasaun di alguen.\n> Sigundu linha.");
  });

  it("skips MDX expression and JSX-only lines as terminators", () => {
    const text =
      'Promeru.\n\n{/* a comment */}\n\nSigundu.\n\n<Image src="x" />\n\nTirseru.';
    const out = segmentParagraphs(text);
    expect(out.map((p) => p.text)).toEqual([
      "Promeru.",
      "Sigundu.",
      "Tirseru.",
    ]);
  });

  it("handles trailing newline correctly", () => {
    const text = "Bon dia.\n";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(1);
    expect(out[0]?.endOffset).toBe(8);
  });

  it("handles CRLF line endings", () => {
    const text = "Promeru.\r\n\r\nSigundu.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(2);
    expect(out[0]?.text).toBe("Promeru.");
    expect(out[1]?.text).toBe("Sigundu.");
  });

  it("preserves CRLF inside multi-line prose paragraphs (round-trip)", () => {
    // Regression for PR #122 review: collectBlocks() stripped trailing `\r`
    // and the join re-emitted LF-only, breaking the
    // `source.slice(startOffset, endOffset) === text` invariant on Windows
    // documents and causing proofread proposals to be marked stale.
    const text = "Linha un\r\nLinha dos\r\n\r\nDi novu.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(2);
    expect(out[0]?.text).toBe("Linha un\r\nLinha dos");
    expect(text.slice(out[0]!.startOffset, out[0]!.endOffset)).toBe(
      out[0]!.text
    );
    expect(out[1]?.text).toBe("Di novu.");
  });

  it("preserves CRLF inside multi-line blockquote paragraphs", () => {
    const text = "> Citasaun.\r\n> Sigundu linha.";
    const out = segmentParagraphs(text);
    expect(out).toHaveLength(1);
    expect(out[0]?.kind).toBe("blockquote");
    expect(out[0]?.text).toBe("> Citasaun.\r\n> Sigundu linha.");
    expect(text.slice(out[0]!.startOffset, out[0]!.endOffset)).toBe(
      out[0]!.text
    );
  });

  it("offsets round-trip back to the original document", () => {
    const text =
      "Primeru paragrafu di nos teste.\n\nSegundu, ku un sentensu ku marka maritima.\n\n- un item\n- dos items\n\nUltimu.";
    const out = segmentParagraphs(text);
    expect(out.length).toBeGreaterThan(0);
    for (const p of out) {
      expect(text.slice(p.startOffset, p.endOffset)).toBe(p.text);
    }
  });

  it("handles a frontmatter-only document", () => {
    const text = "---\ntitle: Empty\n---";
    const out = segmentParagraphs(text);
    expect(out).toEqual([]);
  });

  it("handles a fenced-code-only document", () => {
    const text = "```\nconst x = 1;\n```";
    const out = segmentParagraphs(text);
    expect(out).toEqual([]);
  });

  it("preserves the index field as a stable sequence", () => {
    const text = "a\n\nb\n\nc";
    const out = segmentParagraphs(text);
    expect(out.map((p) => p.index)).toEqual([0, 1, 2]);
  });
});
