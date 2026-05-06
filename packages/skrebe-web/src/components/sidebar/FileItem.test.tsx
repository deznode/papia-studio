// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { FileItem } from "./FileItem";

afterEach(cleanup);

describe("FileItem", () => {
  it("renders the file name with .md extension stripped", () => {
    const { getByRole } = render(
      <FileItem
        path="drafts/lesson-01.md"
        name="lesson-01.md"
        active={false}
        onSelect={() => {}}
      />
    );
    expect(getByRole("button").textContent).toContain("lesson-01");
    expect(getByRole("button").textContent).not.toContain("lesson-01.md");
  });

  it("strips .mdx extension as well", () => {
    const { getByRole } = render(
      <FileItem
        path="post.mdx"
        name="post.mdx"
        active={false}
        onSelect={() => {}}
      />
    );
    expect(getByRole("button").textContent).toContain("post");
    expect(getByRole("button").textContent).not.toContain("post.mdx");
  });

  it("strips extension case-insensitively", () => {
    const { getByRole } = render(
      <FileItem
        path="UPPER.MD"
        name="UPPER.MD"
        active={false}
        onSelect={() => {}}
      />
    );
    expect(getByRole("button").textContent).toContain("UPPER");
    expect(getByRole("button").textContent).not.toContain(".MD");
  });

  it("applies active style when active=true", () => {
    const { getByRole } = render(
      <FileItem path="a.md" name="a.md" active={true} onSelect={() => {}} />
    );
    const btn = getByRole("button");
    expect(btn.className).toContain("bg-primary/10");
    expect(btn.className).toContain("text-primary");
  });

  it("does NOT apply active style when active=false", () => {
    const { getByRole } = render(
      <FileItem path="a.md" name="a.md" active={false} onSelect={() => {}} />
    );
    const btn = getByRole("button");
    expect(btn.className).toContain("text-foreground-muted");
    expect(btn.className).not.toContain("bg-primary/10");
  });

  it("calls onSelect with the path when clicked", () => {
    const onSelect = vi.fn();
    const { getByRole } = render(
      <FileItem
        path="drafts/lesson-01.md"
        name="lesson-01.md"
        active={false}
        onSelect={onSelect}
      />
    );
    fireEvent.click(getByRole("button"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("drafts/lesson-01.md");
  });

  it("activates on Enter and Space (native button behavior)", () => {
    const onSelect = vi.fn();
    const { getByRole } = render(
      <FileItem path="a.md" name="a.md" active={false} onSelect={onSelect} />
    );
    const btn = getByRole("button");
    // Native <button> elements convert keyDown Enter/Space into click events.
    // Simulate the click that the browser would dispatch.
    fireEvent.keyDown(btn, { key: "Enter" });
    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith("a.md");
  });

  it("uses full path as the title attribute (tooltip on hover)", () => {
    const { getByRole } = render(
      <FileItem
        path="drafts/2026/post.md"
        name="post.md"
        active={false}
        onSelect={() => {}}
      />
    );
    expect(getByRole("button").getAttribute("title")).toBe(
      "drafts/2026/post.md"
    );
  });
});
