// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import type { FileNode } from "@/lib/storage/adapter";
import { FileTreeSection } from "./FileTreeSection";

afterEach(cleanup);

function file(path: string): FileNode {
  const segments = path.split("/");
  return { path, name: segments[segments.length - 1]!, kind: "file" };
}

describe("FileTreeSection", () => {
  it("renders the section title", () => {
    const { container } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("a.md")]}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    expect(container.textContent).toContain("Drafts");
  });

  it("renders one button per file", () => {
    const { getAllByRole } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("a.md"), file("b.md"), file("c.md")]}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    expect(getAllByRole("button")).toHaveLength(3);
  });

  it("sorts files alphabetically by name regardless of input order", () => {
    const { getAllByRole } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("c.md"), file("a.md"), file("b.md")]}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    const labels = getAllByRole("button").map((b) => b.textContent ?? "");
    // FileItem strips .md, so display is just the basename without extension.
    expect(labels).toEqual(["a", "b", "c"]);
  });

  it("returns null (no DOM output) when files is empty", () => {
    const { container } = render(
      <FileTreeSection
        title="Drafts"
        files={[]}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("forwards active state to the matching FileItem", () => {
    const { getAllByRole } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("a.md"), file("b.md")]}
        activeFilePath="a.md"
        onSelectFile={() => {}}
      />
    );
    const [first, second] = getAllByRole("button");
    expect(first?.className).toContain("bg-primary/10");
    expect(second?.className).not.toContain("bg-primary/10");
  });

  it("calls onSelectFile with full path when child FileItem fires", () => {
    const onSelectFile = vi.fn();
    const { getAllByRole } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("drafts/a.md"), file("drafts/b.md")]}
        activeFilePath={null}
        onSelectFile={onSelectFile}
      />
    );
    fireEvent.click(getAllByRole("button")[1]!);
    expect(onSelectFile).toHaveBeenCalledExactlyOnceWith("drafts/b.md");
  });

  it("displays file count in the header", () => {
    const { container } = render(
      <FileTreeSection
        title="Drafts"
        files={[file("a.md"), file("b.md"), file("c.md")]}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    expect(container.textContent).toContain("3");
  });
});
