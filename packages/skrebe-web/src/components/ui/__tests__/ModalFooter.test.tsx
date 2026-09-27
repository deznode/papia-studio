// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { ModalFooter } from "../ModalFooter";
import { renderIntl } from "@/test/intl";

describe("ModalFooter", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders kbd hint inside a <kbd> element with mobile-hidden chrome", () => {
    const { container, getByText } = renderIntl(
      <ModalFooter
        kbdHint="⌘ ⏎ to save"
        primaryLabel="Add word"
        onCancel={() => {}}
        onSubmit={() => {}}
      />
    );
    const kbd = container.querySelector("kbd");
    expect(kbd?.textContent).toBe("⌘ ⏎ to save");
    // The kbd wrapper hides below md:
    const wrapper = getByText("⌘ ⏎ to save").parentElement;
    expect(wrapper?.className).toContain("hidden");
    expect(wrapper?.className).toContain("md:inline-flex");
  });

  it("renders primary label, swaps to `<label>…` when submitting, and disables", () => {
    const { getByRole, rerender } = renderIntl(
      <ModalFooter
        kbdHint="x"
        primaryLabel="Save changes"
        onCancel={() => {}}
        onSubmit={() => {}}
      />
    );
    expect(getByRole("button", { name: "Save changes" })).toBeDefined();

    rerender(
      <ModalFooter
        kbdHint="x"
        primaryLabel="Save changes"
        onCancel={() => {}}
        onSubmit={() => {}}
        submitting
      />
    );
    const submitting = getByRole("button", { name: "Save changes…" });
    expect((submitting as HTMLButtonElement).disabled).toBe(true);
  });

  it("disables the submit button when disabled=true regardless of submitting", () => {
    const { getByRole } = renderIntl(
      <ModalFooter
        kbdHint="x"
        primaryLabel="Add word"
        onCancel={() => {}}
        onSubmit={() => {}}
        disabled
      />
    );
    const submit = getByRole("button", {
      name: "Add word",
    }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });

  it("fires onCancel and onSubmit on the respective button clicks", () => {
    const onCancel = vi.fn();
    const onSubmit = vi.fn();
    const { getByRole } = renderIntl(
      <ModalFooter
        kbdHint="x"
        primaryLabel="Add word"
        onCancel={onCancel}
        onSubmit={onSubmit}
      />
    );
    fireEvent.click(getByRole("button", { name: "Cancel" }));
    fireEvent.click(getByRole("button", { name: "Add word" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("buttons carry mobile-first min-h-11 tap targets and md:min-h-0 shrink", () => {
    const { getByRole } = renderIntl(
      <ModalFooter
        kbdHint="x"
        primaryLabel="Add word"
        onCancel={() => {}}
        onSubmit={() => {}}
      />
    );
    const cancel = getByRole("button", { name: "Cancel" });
    const submit = getByRole("button", { name: "Add word" });
    expect(cancel.className).toContain("min-h-11");
    expect(cancel.className).toContain("md:min-h-0");
    expect(submit.className).toContain("min-h-11");
    expect(submit.className).toContain("md:min-h-0");
  });
});
