import { describe, it, expect } from "vitest";
import {
  hasKrioluFilename,
  parseFrontmatterLang,
  isKrioluDocument,
  type DetectionMode,
} from "../kriolu-detection.js";

describe("hasKrioluFilename", () => {
  const positives = [
    "/x/kea.md",
    "/x/kea.mdx",
    "/x/intro.kea.md",
    "/x/intro.kea.mdx",
    "/deep/path/to/lesson-01.kea.mdx",
    "kea.md",
    "KEA.MD",
    "Intro.Kea.Mdx",
  ];
  for (const p of positives) {
    it(`matches ${p}`, () => {
      expect(hasKrioluFilename(p)).toBe(true);
    });
  }

  const negatives = [
    "/x/intro.md",
    "/x/intro.mdx",
    "/x/kea-words.md",
    "/x/keep.md",
    "/x/akea.md",
    "/x/kea.txt",
    "/x/kea.markdown",
    "/x/kea",
  ];
  for (const p of negatives) {
    it(`does not match ${p}`, () => {
      expect(hasKrioluFilename(p)).toBe(false);
    });
  }
});

describe("parseFrontmatterLang", () => {
  it("reads `language: kea`", () => {
    expect(parseFrontmatterLang("---\nlanguage: kea\n---\n")).toBe("kea");
  });

  it("reads `lang: kea` alias", () => {
    expect(parseFrontmatterLang("---\nlang: kea\n---\n")).toBe("kea");
  });

  it("lowercases the captured value", () => {
    expect(parseFrontmatterLang("---\nlanguage: KEA\n---\n")).toBe("kea");
  });

  it("supports CRLF line endings", () => {
    expect(parseFrontmatterLang("---\r\nlanguage: kea\r\n---\r\n")).toBe("kea");
  });

  it("supports extra fields before lang", () => {
    expect(
      parseFrontmatterLang("---\ntitle: Hello\nlanguage: kea\n---\n")
    ).toBe("kea");
  });

  it("supports extra fields after lang", () => {
    expect(parseFrontmatterLang("---\nlanguage: kea\nslug: hello\n---\n")).toBe(
      "kea"
    );
  });

  it("returns undefined when no frontmatter", () => {
    expect(parseFrontmatterLang("# heading\n")).toBeUndefined();
  });

  it("returns undefined for unclosed frontmatter", () => {
    expect(parseFrontmatterLang("---\nlanguage: kea\n")).toBeUndefined();
  });

  it("returns undefined when no language field", () => {
    expect(parseFrontmatterLang("---\ntitle: Hello\n---\n")).toBeUndefined();
  });

  it("returns the actual language even when not kea (case-folded)", () => {
    expect(parseFrontmatterLang("---\nlanguage: en\n---\n")).toBe("en");
  });

  it("ignores frontmatter that does not start at offset 0", () => {
    expect(parseFrontmatterLang("\n---\nlanguage: kea\n---\n")).toBeUndefined();
  });

  it("reads the first occurrence of language", () => {
    expect(
      parseFrontmatterLang("---\nlanguage: kea\nlanguage: en\n---\n")
    ).toBe("kea");
  });
});

describe("isKrioluDocument", () => {
  type Case = {
    name: string;
    fsPath: string;
    text: string;
    mode: DetectionMode;
    expected: boolean;
  };

  const cases: Case[] = [
    {
      name: "bare kea.mdx, no frontmatter, auto",
      fsPath: "/x/kea.mdx",
      text: "",
      mode: "auto",
      expected: true,
    },
    {
      name: "bare kea.md, no frontmatter, auto",
      fsPath: "/x/kea.md",
      text: "",
      mode: "auto",
      expected: true,
    },
    {
      name: "suffix intro.kea.md, auto",
      fsPath: "/x/intro.kea.md",
      text: "",
      mode: "auto",
      expected: true,
    },
    {
      name: "plain intro.md, no frontmatter, auto",
      fsPath: "/x/intro.md",
      text: "",
      mode: "auto",
      expected: false,
    },
    {
      name: "plain intro.md with `language: kea`, auto",
      fsPath: "/x/intro.md",
      text: "---\nlanguage: kea\n---\n",
      mode: "auto",
      expected: true,
    },
    {
      name: "plain intro.md with `lang: kea` alias, auto",
      fsPath: "/x/intro.md",
      text: "---\nlang: kea\n---\n",
      mode: "auto",
      expected: true,
    },
    {
      name: "plain intro.md with `language: en`, auto",
      fsPath: "/x/intro.md",
      text: "---\nlanguage: en\n---\n",
      mode: "auto",
      expected: false,
    },
    {
      name: "plain intro.md with `language: KEA`, auto",
      fsPath: "/x/intro.md",
      text: "---\nlanguage: KEA\n---\n",
      mode: "auto",
      expected: true,
    },
    {
      name: "kea.mdx + never mode",
      fsPath: "/x/kea.mdx",
      text: "",
      mode: "never",
      expected: false,
    },
    {
      name: "plain intro.md + always mode",
      fsPath: "/x/intro.md",
      text: "",
      mode: "always",
      expected: true,
    },
    {
      name: "malformed unclosed frontmatter, auto",
      fsPath: "/x/intro.md",
      text: "---\nlanguage: kea\n",
      mode: "auto",
      expected: false,
    },
    {
      name: "CRLF frontmatter, auto",
      fsPath: "/x/intro.md",
      text: "---\r\nlanguage: kea\r\n---\r\n",
      mode: "auto",
      expected: true,
    },
  ];

  for (const c of cases) {
    it(`${c.name} → ${c.expected}`, () => {
      const result = isKrioluDocument({
        fsPath: c.fsPath,
        getText: () => c.text,
        mode: c.mode,
      });
      expect(result).toBe(c.expected);
    });
  }

  it("does not call getText when filename matches (short-circuit)", () => {
    let called = false;
    const result = isKrioluDocument({
      fsPath: "/x/kea.mdx",
      getText: () => {
        called = true;
        return "";
      },
      mode: "auto",
    });
    expect(result).toBe(true);
    expect(called).toBe(false);
  });

  it("does not call getText when mode is always", () => {
    let called = false;
    isKrioluDocument({
      fsPath: "/x/anything.md",
      getText: () => {
        called = true;
        return "";
      },
      mode: "always",
    });
    expect(called).toBe(false);
  });

  it("does not call getText when mode is never", () => {
    let called = false;
    isKrioluDocument({
      fsPath: "/x/anything.md",
      getText: () => {
        called = true;
        return "";
      },
      mode: "never",
    });
    expect(called).toBe(false);
  });
});
