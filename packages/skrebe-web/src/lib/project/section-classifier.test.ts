import { describe, it, expect } from "vitest";
import type { FileNode } from "@/lib/storage/adapter";
import {
  DEFAULT_SECTIONS,
  OTHER_SECTION_TITLE,
  classifySections,
  type SectionConfig,
} from "./section-classifier";

function file(path: string): FileNode {
  const segments = path.split("/");
  return { path, name: segments[segments.length - 1]!, kind: "file" };
}

function dir(name: string, children: FileNode[], parent = ""): FileNode {
  const path = parent ? `${parent}/${name}` : name;
  return { path, name, kind: "directory", children };
}

describe("classifySections() — defaults", () => {
  it("routes drafts/**/*.md to Drafts and the rest to Other", () => {
    const files: FileNode[] = [
      file("outline.md"),
      file("drafts/lesson-01.md"),
      file("drafts/lesson-02.md"),
      file("appendix.md"),
    ];
    const sections = classifySections(files);
    expect(sections).toEqual([
      {
        title: "Drafts",
        files: [file("drafts/lesson-01.md"), file("drafts/lesson-02.md")],
      },
      {
        title: OTHER_SECTION_TITLE,
        files: [file("outline.md"), file("appendix.md")],
      },
    ]);
  });

  it("matches drafts/**/*.mdx as well as .md", () => {
    const files: FileNode[] = [
      file("drafts/intro.md"),
      file("drafts/notes.mdx"),
    ];
    const sections = classifySections(files);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.title).toBe("Drafts");
    expect(sections[0]?.files.map((f) => f.path)).toEqual([
      "drafts/intro.md",
      "drafts/notes.mdx",
    ]);
  });

  it("matches nested drafts (drafts/2026/05/post.md)", () => {
    const files: FileNode[] = [
      file("drafts/2026/05/post.md"),
      file("drafts/index.md"),
    ];
    const sections = classifySections(files);
    expect(
      sections.find((s) => s.title === "Drafts")?.files.map((f) => f.path)
    ).toEqual(["drafts/2026/05/post.md", "drafts/index.md"]);
    expect(
      sections.find((s) => s.title === OTHER_SECTION_TITLE)
    ).toBeUndefined();
  });

  it("does NOT match _drafts/ (underscore prefix is a different folder)", () => {
    const files: FileNode[] = [
      file("_drafts/private.md"),
      file("drafts/public.md"),
    ];
    const sections = classifySections(files);
    expect(
      sections.find((s) => s.title === "Drafts")?.files.map((f) => f.path)
    ).toEqual(["drafts/public.md"]);
    expect(
      sections
        .find((s) => s.title === OTHER_SECTION_TITLE)
        ?.files.map((f) => f.path)
    ).toEqual(["_drafts/private.md"]);
  });

  it("flattens nested FileNode trees before classifying", () => {
    const files: FileNode[] = [
      file("outline.md"),
      dir("drafts", [
        { path: "drafts/lesson-01.md", name: "lesson-01.md", kind: "file" },
      ]),
    ];
    const sections = classifySections(files);
    expect(
      sections.find((s) => s.title === "Drafts")?.files.map((f) => f.path)
    ).toEqual(["drafts/lesson-01.md"]);
    expect(
      sections
        .find((s) => s.title === OTHER_SECTION_TITLE)
        ?.files.map((f) => f.path)
    ).toEqual(["outline.md"]);
  });

  it("returns [] for empty input", () => {
    expect(classifySections([])).toEqual([]);
  });

  it("hides empty Drafts section when nothing matches", () => {
    const files: FileNode[] = [file("outline.md"), file("notes.md")];
    const sections = classifySections(files);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.title).toBe(OTHER_SECTION_TITLE);
  });
});

describe("classifySections() — config override", () => {
  it("REPLACES defaults entirely (does not extend)", () => {
    const override: SectionConfig[] = [
      { title: "Lessons", patterns: ["lessons/**/*.md"] },
    ];
    const files: FileNode[] = [
      file("drafts/lesson-01.md"),
      file("lessons/intro.md"),
    ];
    const sections = classifySections(files, override);
    expect(
      sections.find((s) => s.title === "Lessons")?.files.map((f) => f.path)
    ).toEqual(["lessons/intro.md"]);
    // drafts/* used to land in "Drafts" with the defaults, but the override
    // replaced the default config, so it falls through to Other.
    expect(
      sections
        .find((s) => s.title === OTHER_SECTION_TITLE)
        ?.files.map((f) => f.path)
    ).toEqual(["drafts/lesson-01.md"]);
    // No "Drafts" section in the result.
    expect(sections.find((s) => s.title === "Drafts")).toBeUndefined();
  });

  it("preserves declaration order of configured sections", () => {
    const override: SectionConfig[] = [
      { title: "Reference", patterns: ["reference/**/*.md"] },
      { title: "Lessons", patterns: ["lessons/**/*.md"] },
      { title: "Notes", patterns: ["notes/**/*.md"] },
    ];
    const files: FileNode[] = [
      file("notes/scratch.md"),
      file("lessons/01.md"),
      file("reference/api.md"),
    ];
    const sections = classifySections(files, override);
    expect(sections.map((s) => s.title)).toEqual([
      "Reference",
      "Lessons",
      "Notes",
    ]);
  });

  it("places file in FIRST matching section when patterns overlap", () => {
    const override: SectionConfig[] = [
      { title: "Public", patterns: ["**/*.md"] },
      { title: "Drafts", patterns: ["drafts/**/*.md"] },
    ];
    const files: FileNode[] = [file("drafts/lesson.md")];
    const sections = classifySections(files, override);
    expect(sections.find((s) => s.title === "Public")?.files).toHaveLength(1);
    expect(sections.find((s) => s.title === "Drafts")).toBeUndefined();
  });

  it("supports multiple patterns per section", () => {
    const override: SectionConfig[] = [
      {
        title: "Markdown",
        patterns: ["**/*.md", "**/*.mdx"],
      },
    ];
    const files: FileNode[] = [file("a.md"), file("b.mdx"), file("c.txt")];
    const sections = classifySections(files, override);
    expect(
      sections.find((s) => s.title === "Markdown")?.files.map((f) => f.path)
    ).toEqual(["a.md", "b.mdx"]);
    expect(
      sections
        .find((s) => s.title === OTHER_SECTION_TITLE)
        ?.files.map((f) => f.path)
    ).toEqual(["c.txt"]);
  });

  it("collapses everything to Other when override matches nothing", () => {
    const override: SectionConfig[] = [
      { title: "Specs", patterns: ["specs/**/*.md"] },
    ];
    const files: FileNode[] = [file("a.md"), file("b.md")];
    const sections = classifySections(files, override);
    expect(sections).toEqual([
      { title: OTHER_SECTION_TITLE, files: [file("a.md"), file("b.md")] },
    ]);
  });

  it("returns [] when override is given but file list is empty", () => {
    expect(
      classifySections([], [{ title: "X", patterns: ["**/*.md"] }])
    ).toEqual([]);
  });
});

describe("classifySections() — DEFAULT_SECTIONS export shape", () => {
  it("exposes Drafts default for consumers that want to extend rather than replace", () => {
    expect(DEFAULT_SECTIONS).toEqual([
      { title: "Drafts", patterns: ["drafts/**/*.md", "drafts/**/*.mdx"] },
    ]);
  });
});
