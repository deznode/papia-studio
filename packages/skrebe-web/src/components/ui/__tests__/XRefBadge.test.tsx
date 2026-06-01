// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { XRefBadge } from "../XRefBadge";

describe("XRefBadge", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders 'G' for variant='g' with primary-muted background", () => {
    const { getByRole } = render(
      <XRefBadge variant="g" title="Glossary link" />
    );
    const el = getByRole("img");
    expect(el.textContent).toBe("G");
    expect(el.className).toContain("bg-primary-muted");
    expect(el.className).toContain("text-primary");
  });

  it("renders 'D' for variant='d' with inline oklch derive styles", () => {
    const { getByRole } = render(
      <XRefBadge variant="d" title="Dictionary hits" />
    );
    const el = getByRole("img") as HTMLElement;
    expect(el.textContent).toBe("D");
    expect(el.getAttribute("style")).toContain("var(--accent)");
    expect(el.getAttribute("style")).toContain("0.16");
  });

  it("always renders title + aria-label + cursor:help", () => {
    const { getByRole } = render(<XRefBadge variant="g" title="hello" />);
    const el = getByRole("img");
    expect(el.getAttribute("title")).toBe("hello");
    expect(el.getAttribute("aria-label")).toBe("hello");
    expect(el.className).toContain("cursor-help");
  });

  it("merges incoming className", () => {
    const { getByRole } = render(
      <XRefBadge variant="g" title="t" className="my-extra-class ml-1" />
    );
    expect(getByRole("img").className).toContain("ml-1");
    expect(getByRole("img").className).toContain("my-extra-class");
  });

  it("snapshot — G variant", () => {
    const { asFragment } = render(<XRefBadge variant="g" title="Glossary" />);
    expect(asFragment()).toMatchSnapshot();
  });

  it("snapshot — D variant", () => {
    const { asFragment } = render(<XRefBadge variant="d" title="Dictionary" />);
    expect(asFragment()).toMatchSnapshot();
  });
});
