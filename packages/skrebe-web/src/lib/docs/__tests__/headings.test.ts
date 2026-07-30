import { describe, expect, it } from "vitest";
import { extractH2Headings } from "@/lib/docs/headings";
import { headingTextToSlug } from "@/lib/docs/slugify";

describe("extractH2Headings", () => {
  it("extracts ATX h2 headings in document order", () => {
    const mdx = [
      "Some intro prose.",
      "",
      "## Before you start",
      "",
      "Body text.",
      "",
      "## Success check",
    ].join("\n");

    expect(extractH2Headings(mdx)).toEqual([
      { id: "before-you-start", text: "Before you start" },
      { id: "success-check", text: "Success check" },
    ]);
  });

  it("derives ids with the same headingTextToSlug the renderer uses", () => {
    // Guards against rail-href / heading-id drift — the ids MUST agree with
    // what HeadingAnchor emits for the same text.
    const text = 'What "first-class" actually changes';
    const [heading] = extractH2Headings(`## ${text}`);

    expect(heading?.id).toBe(headingTextToSlug(text));
  });

  it("ignores h1 and h3 headings", () => {
    const mdx = ["# Title", "## Real section", "### Subsection"].join("\n");

    expect(extractH2Headings(mdx)).toEqual([
      { id: "real-section", text: "Real section" },
    ]);
  });

  it("ignores a '## ' line inside a fenced code block", () => {
    const mdx = [
      "## Real section",
      "",
      "```bash",
      "## not a heading, just a shell comment",
      "```",
      "",
      "## Another real section",
    ].join("\n");

    expect(extractH2Headings(mdx)).toEqual([
      { id: "real-section", text: "Real section" },
      { id: "another-real-section", text: "Another real section" },
    ]);
  });

  it("ignores '## ' inside a tilde-fenced block", () => {
    const mdx = ["~~~", "## inside a tilde fence", "~~~", "## Outside"].join(
      "\n"
    );

    expect(extractH2Headings(mdx)).toEqual([
      { id: "outside", text: "Outside" },
    ]);
  });

  it("strips inline code, bold and link markup from the label", () => {
    const mdx = [
      "## Using `papia lint` on **every** file",
      "## Read the [ALUPEC rules](/dictionary) first",
    ].join("\n");

    expect(extractH2Headings(mdx)).toEqual([
      {
        id: headingTextToSlug("Using papia lint on every file"),
        text: "Using papia lint on every file",
      },
      {
        id: headingTextToSlug("Read the ALUPEC rules first"),
        text: "Read the ALUPEC rules first",
      },
    ]);
  });

  it("returns an empty array when the document has no h2", () => {
    expect(extractH2Headings("# Only a title\n\nJust prose.")).toEqual([]);
    expect(extractH2Headings("")).toEqual([]);
  });

  it("does not treat '##' without a space as a heading", () => {
    expect(extractH2Headings("##NotAHeading")).toEqual([]);
  });

  it("skips front-matter so a '## ' inside it is never a heading", () => {
    // The block-scalar line is indented 2 spaces, which the h2 pattern would
    // otherwise accept — so this fails if front-matter is not skipped.
    const mdx = [
      "---",
      "title: Something",
      "body: |",
      "  ## Not a heading",
      "---",
      "",
      "## Real section",
    ].join("\n");

    expect(extractH2Headings(mdx)).toEqual([
      { id: "real-section", text: "Real section" },
    ]);
  });
});
