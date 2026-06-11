// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { ScopePillToggle } from "../ScopePillToggle";

const SCOPE_OPTIONS = [
  { value: "global" as const, label: "All documents", icon: <span>g</span> },
  {
    value: "bundle" as const,
    label: "This document only",
    icon: <span>d</span>,
  },
];

describe("ScopePillToggle", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders both options with aria-pressed reflecting current value", () => {
    const { getByRole } = render(
      <ScopePillToggle
        value="global"
        onChange={() => {}}
        options={SCOPE_OPTIONS}
      />
    );
    const globalBtn = getByRole("button", { name: /All documents/ });
    const bundleBtn = getByRole("button", { name: /This document only/ });
    expect(globalBtn.getAttribute("aria-pressed")).toBe("true");
    expect(bundleBtn.getAttribute("aria-pressed")).toBe("false");
  });

  it("active option carries the white background + text-primary + shadow chrome", () => {
    const { getByRole } = render(
      <ScopePillToggle
        value="bundle"
        onChange={() => {}}
        options={SCOPE_OPTIONS}
      />
    );
    const bundleBtn = getByRole("button", { name: /This document only/ });
    expect(bundleBtn.className).toContain("bg-background");
    expect(bundleBtn.className).toContain("text-primary");
    expect(bundleBtn.className).toContain("shadow-sm");
  });

  it("inactive option uses foreground-muted hover chrome (no shadow)", () => {
    const { getByRole } = render(
      <ScopePillToggle
        value="bundle"
        onChange={() => {}}
        options={SCOPE_OPTIONS}
      />
    );
    const globalBtn = getByRole("button", { name: /All documents/ });
    expect(globalBtn.className).toContain("text-foreground-muted");
    expect(globalBtn.className).not.toContain("shadow-sm");
  });

  it("clicking a non-active option fires onChange with its value", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <ScopePillToggle
        value="global"
        onChange={onChange}
        options={SCOPE_OPTIONS}
      />
    );
    fireEvent.click(getByRole("button", { name: /This document only/ }));
    expect(onChange).toHaveBeenCalledWith("bundle");
  });

  it("is generic over the option value union (e.g. all/selected)", () => {
    const opts = [
      { value: "all" as const, label: "All", icon: <span>a</span> },
      { value: "selected" as const, label: "Selected", icon: <span>s</span> },
    ];
    const onChange = vi.fn();
    const { getByRole } = render(
      <ScopePillToggle value="all" onChange={onChange} options={opts} />
    );
    fireEvent.click(getByRole("button", { name: "Selected" }));
    expect(onChange).toHaveBeenCalledWith("selected");
  });

  it("wraps in the segmented pill chrome (h-8, rounded-lg, p-1, bg-background-tertiary)", () => {
    const { getByRole } = render(
      <ScopePillToggle
        value="global"
        onChange={() => {}}
        options={SCOPE_OPTIONS}
        ariaLabel="Scope"
      />
    );
    const group = getByRole("group", { name: "Scope" });
    expect(group.className).toContain("h-8");
    expect(group.className).toContain("rounded-lg");
    expect(group.className).toContain("bg-background-tertiary");
    expect(group.className).toContain("p-1");
  });
});
