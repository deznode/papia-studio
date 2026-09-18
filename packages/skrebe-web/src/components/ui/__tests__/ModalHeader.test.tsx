// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { ModalHeader } from "../ModalHeader";
import { renderIntl } from "@/test/intl";

describe("ModalHeader", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders eyebrow and title with the provided titleId wired to the h2", () => {
    const { getByText, container } = renderIntl(
      <ModalHeader
        eyebrow="New entry · My words"
        title="Add a word"
        onClose={() => {}}
        titleId="dialog-title-x"
      />
    );
    expect(getByText("New entry · My words")).toBeDefined();
    const heading = container.querySelector("#dialog-title-x");
    expect(heading).toBeDefined();
    expect(heading?.tagName).toBe("H2");
    expect(heading?.textContent).toBe("Add a word");
  });

  it("fires onClose when the close button is clicked", () => {
    const onClose = vi.fn();
    const { getByLabelText } = renderIntl(
      <ModalHeader eyebrow="x" title="y" onClose={onClose} titleId="t" />
    );
    fireEvent.click(getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("omits the icon block when icon prop is not provided", () => {
    const { container } = renderIntl(
      <ModalHeader eyebrow="x" title="y" onClose={() => {}} titleId="t" />
    );
    // No `aria-hidden` icon span when caller passes no icon
    expect(container.querySelector("span[aria-hidden]")).toBeNull();
  });

  it("renders the icon block hidden by default (md:grid)", () => {
    const { container } = renderIntl(
      <ModalHeader
        eyebrow="x"
        title="y"
        icon={<svg data-testid="modal-icon" />}
        onClose={() => {}}
        titleId="t"
      />
    );
    const iconHost = container.querySelector("span[aria-hidden]");
    expect(iconHost).not.toBeNull();
    // Tailwind responsive: hidden below md, grid at md+
    expect(iconHost?.className).toContain("hidden");
    expect(iconHost?.className).toContain("md:grid");
  });

  it("close button is a ≥44px tap target on mobile (h-11 w-11) and shrinks on md+", () => {
    const { getByLabelText } = renderIntl(
      <ModalHeader eyebrow="x" title="y" onClose={() => {}} titleId="t" />
    );
    const btn = getByLabelText("Close");
    expect(btn.className).toContain("h-11");
    expect(btn.className).toContain("w-11");
    expect(btn.className).toContain("md:h-7");
    expect(btn.className).toContain("md:w-7");
  });
});
