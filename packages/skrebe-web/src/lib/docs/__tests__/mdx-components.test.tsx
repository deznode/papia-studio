// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { mdxComponents } from "../mdx-components";

afterEach(cleanup);

const Pre = mdxComponents.pre;

/**
 * Build the node MDX hands to the `pre` override for a fenced block.
 *
 * The `children` shape is the whole point of the P1-1 bug: MDX passes a bare
 * string for some fences and a single-element array for others, and the old
 * `typeof children !== "string"` check silently dropped the array shape into
 * the unstyled fallback.
 */
function fence(children: ReactNode, lang = "text") {
  return createElement("code", { className: `language-${lang}` }, children);
}

describe("mdx pre override", () => {
  it("routes a bare-string fence to the highlighted path", () => {
    const { container } = render(<Pre>{fence("hello")}</Pre>);
    // CodeBlock is async; React renders the promise as nothing here, so the
    // observable difference is that no fallback <pre> was emitted.
    expect(container.querySelector("pre")).toBeNull();
  });

  it("routes an array-wrapped fence to the highlighted path, not the fallback", () => {
    // This is the exact shape that broke /docs/tutorial/try-skrebe-in-60-seconds.
    const { container } = render(<Pre>{fence(["hello\n"])}</Pre>);
    expect(container.querySelector("pre")).toBeNull();
  });

  it("still falls back when the fence holds real elements", () => {
    const { container } = render(
      <Pre>{fence(createElement("span", null, "x"))}</Pre>
    );
    expect(container.querySelector("pre")).not.toBeNull();
  });

  it("gives the fallback pre every containment property it needs", () => {
    const { container } = render(<Pre>raw text with no code child</Pre>);
    const pre = container.querySelector("pre");
    expect(pre).not.toBeNull();

    const classes = pre!.className.split(/\s+/);
    // All four are load-bearing and independent: without them this element
    // dragged documentElement.scrollWidth to 1003px in a 390px viewport.
    expect(classes).toContain("overflow-x-auto");
    expect(classes).toContain("whitespace-pre-wrap");
    expect(classes).toContain("[overflow-wrap:break-word]");
    expect(classes).toContain("max-w-full");
  });
});

describe("mdx heading override", () => {
  it("offsets anchored headings below the sticky header", () => {
    const H2 = mdxComponents.h2;
    const { container } = render(<H2>The tour</H2>);
    const heading = container.querySelector("h2");
    // The header's own height plus 24px, read from the `--header-h` token so
    // this cannot drift from the header. Without it, linking to #the-tour puts
    // the heading underneath the header.
    expect(heading?.className.split(/\s+/)).toContain(
      "scroll-mt-[calc(var(--header-h)+24px)]"
    );
    expect(heading?.id).toBe("the-tour");
  });
});
