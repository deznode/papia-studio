import { describe, expect, it } from "vitest";
import { estimateReadingTime } from "@/lib/docs/reading-time";

const words = (n: number) =>
  Array.from({ length: n }, () => "palavra").join(" ");

describe("estimateReadingTime", () => {
  it("reads 200 words as 1 minute", () => {
    expect(estimateReadingTime(words(200))).toBe(1);
  });

  it("reads 400 words as 2 minutes", () => {
    expect(estimateReadingTime(words(400))).toBe(2);
  });

  it("rounds to the nearest minute", () => {
    expect(estimateReadingTime(words(500))).toBe(3);
    expect(estimateReadingTime(words(700))).toBe(4);
  });

  it("floors at 1 minute for very short documents", () => {
    expect(estimateReadingTime("Just three words")).toBe(1);
    expect(estimateReadingTime("")).toBe(1);
  });

  it("excludes front-matter from the word count", () => {
    const mdx = [
      "---",
      `description: ${words(400)}`,
      "---",
      "",
      words(40),
    ].join("\n");

    // 40 body words → 0.2 min → floored to 1. Counting the front-matter
    // would give 2.
    expect(estimateReadingTime(mdx)).toBe(1);
  });

  it("excludes fenced code blocks from the word count", () => {
    const mdx = [words(40), "", "```text", words(400), "```"].join("\n");

    // Same discrimination: 40 body words → 1, or 2 if the fence counted.
    expect(estimateReadingTime(mdx)).toBe(1);
  });

  it("counts prose that follows a closed code fence", () => {
    const mdx = [
      "```bash",
      "npm i -g @papia/text-cli",
      "```",
      "",
      words(400),
    ].join("\n");

    expect(estimateReadingTime(mdx)).toBe(2);
  });
});
