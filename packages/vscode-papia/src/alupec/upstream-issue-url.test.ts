import { describe, expect, it } from "vitest";
import { buildUpstreamIssueUrl, UPSTREAM_REPO } from "./upstream-issue-url.js";

describe("buildUpstreamIssueUrl", () => {
  it("targets the canonical deznode/papia-studio repo", () => {
    const url = buildUpstreamIssueUrl({
      word: "sintaxi",
      contextSentence: "Sintaxi y semantica.",
      fileRelativePath: "docs/lesson-01.kea.md",
    });
    expect(
      url.startsWith(`https://github.com/${UPSTREAM_REPO}/issues/new?`)
    ).toBe(true);
  });

  it("prefills title with the word", () => {
    const url = buildUpstreamIssueUrl({
      word: "programasun",
      contextSentence: "Programasun é divertidu.",
      fileRelativePath: "a.md",
    });
    const params = new URL(url).searchParams;
    expect(params.get("title")).toContain("programasun");
  });

  it("includes word, context, file path, and reviewer checklist in body", () => {
    const url = buildUpstreamIssueUrl({
      word: "sintaxi",
      contextSentence: "Sintaxi y semantica.",
      fileRelativePath: "docs/lesson.kea.md",
    });
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body).toContain("sintaxi");
    expect(body).toContain("Sintaxi y semantica.");
    expect(body).toContain("docs/lesson.kea.md");
    // Reviewer checklist markers
    expect(body).toMatch(/native Kriolu/i);
    expect(body).toMatch(/ALUPEC/);
    expect(body).toMatch(/POS/);
  });

  it("adds labels query param", () => {
    const url = buildUpstreamIssueUrl({
      word: "foo",
      contextSentence: "foo bar",
      fileRelativePath: "a.md",
    });
    const labels = new URL(url).searchParams.get("labels");
    expect(labels).toBeTruthy();
    expect(labels).toMatch(/wordlist/);
    expect(labels).toMatch(/kriolu/);
  });

  it("URL-encodes special characters in word", () => {
    const url = buildUpstreamIssueUrl({
      word: "foo&bar=baz",
      contextSentence: "context",
      fileRelativePath: "a.md",
    });
    // The raw query string must NOT contain a literal &bar= after the word —
    // it must be percent-encoded so it stays inside the body param.
    expect(url).toContain("foo%26bar%3Dbaz");
    // Round-trip: URL parser must recover the original.
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body).toContain("foo&bar=baz");
  });

  it("URL-encodes # and ? characters", () => {
    const url = buildUpstreamIssueUrl({
      word: "#hash?q",
      contextSentence: "context",
      fileRelativePath: "a.md",
    });
    expect(url).toContain("%23hash%3Fq");
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body).toContain("#hash?q");
  });

  it("handles newlines in context sentence without breaking URL", () => {
    const url = buildUpstreamIssueUrl({
      word: "foo",
      contextSentence: "first line\nsecond line\nthird",
      fileRelativePath: "a.md",
    });
    // Must be a valid URL (parsing must not throw)
    expect(() => new URL(url)).not.toThrow();
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body).toContain("first line");
    expect(body).toContain("second line");
  });

  it("does not truncate long context sentences", () => {
    const longContext = "word ".repeat(200);
    const url = buildUpstreamIssueUrl({
      word: "foo",
      contextSentence: longContext,
      fileRelativePath: "a.md",
    });
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body.length).toBeGreaterThan(longContext.length);
  });

  it("body template contains no `#` characters (sidesteps URL fragment-encoding bug)", () => {
    // Section labels must use **bold** rather than `## headings`. The `#`
    // character is the URL fragment delimiter — `openExternal` round-trips
    // URIs through encode/decode steps that double-encode `%23` to `%2523`
    // on some browsers, surfacing literal `%23%23` in the GitHub issue body.
    // Inputs with `#` (word/context) are allowed; the template itself must
    // have none.
    const url = buildUpstreamIssueUrl({
      word: "foo",
      contextSentence: "plain context sentence with no special chars",
      fileRelativePath: "a.md",
    });
    const body = new URL(url).searchParams.get("body") ?? "";
    expect(body).not.toContain("#");
  });

  it("bolds the word inside the context sentence when present", () => {
    const url = buildUpstreamIssueUrl({
      word: "sintaxi",
      contextSentence: "A sintaxi é diretu.",
      fileRelativePath: "a.md",
    });
    const body = new URL(url).searchParams.get("body") ?? "";
    // The contextSentence echo should bold the word (e.g., **sintaxi**)
    expect(body).toMatch(/\*\*sintaxi\*\*/);
  });
});
