// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";

import { ProofreadToolbar } from "../ProofreadToolbar";
import { renderIntl } from "@/test/intl";

afterEach(cleanup);

function baseProps() {
  return {
    register: "neutral" as const,
    skipStyle: false,
    onRunWholeDoc: vi.fn(),
    onRunSelection: vi.fn(),
    onRegisterChange: vi.fn(),
    onSkipStyleChange: vi.fn(),
  };
}

describe("ProofreadToolbar (W1 — dropdown-only)", () => {
  it("renders only the trigger button before the menu opens", () => {
    const { getByRole, queryByText, queryByLabelText } = renderIntl(
      <ProofreadToolbar {...baseProps()} />
    );
    expect(getByRole("button", { name: /Proofread/ })).toBeTruthy();
    // Register + Skip + the old right-aligned hint must NOT be visible at rest.
    expect(queryByLabelText("Register")).toBeNull();
    expect(queryByText(/Skip style rewrites/)).toBeNull();
    expect(queryByText(/Hover a paragraph to quick polish/i)).toBeNull();
  });

  it("opens the menu and surfaces both run actions with subtitles", () => {
    const { getByRole, getByText } = renderIntl(
      <ProofreadToolbar {...baseProps()} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    expect(getByRole("menu")).toBeTruthy();
    expect(getByText("Whole document")).toBeTruthy();
    expect(getByText("Review every paragraph in the right rail")).toBeTruthy();
    expect(getByText("Selection")).toBeTruthy();
    expect(getByText("Just the paragraph with your cursor")).toBeTruthy();
  });

  it("menu exposes the RUN OPTIONS section with Register select and Skip-style checkbox", () => {
    const { getByRole, getByText, getByLabelText } = renderIntl(
      <ProofreadToolbar {...baseProps()} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    expect(getByText(/Run options/i)).toBeTruthy();
    expect(getByLabelText("Register")).toBeTruthy();
    expect(getByText(/Skip style rewrites/)).toBeTruthy();
  });

  it("Whole document menuitem fires onRunWholeDoc and closes the menu", () => {
    const props = baseProps();
    const { getByText, getByRole, queryByRole } = renderIntl(
      <ProofreadToolbar {...props} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    fireEvent.click(getByText("Whole document"));
    expect(props.onRunWholeDoc).toHaveBeenCalledTimes(1);
    expect(props.onRunSelection).not.toHaveBeenCalled();
    expect(queryByRole("menu")).toBeNull();
  });

  it("Selection menuitem fires onRunSelection", () => {
    const props = baseProps();
    const { getByText, getByRole } = renderIntl(
      <ProofreadToolbar {...props} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    fireEvent.click(getByText("Selection"));
    expect(props.onRunSelection).toHaveBeenCalledTimes(1);
    expect(props.onRunWholeDoc).not.toHaveBeenCalled();
  });

  it("register select forwards changes with the typed value (inside the menu)", () => {
    const props = baseProps();
    const { getByLabelText, getByRole } = renderIntl(
      <ProofreadToolbar {...props} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    fireEvent.change(getByLabelText("Register"), {
      target: { value: "formal" },
    });
    expect(props.onRegisterChange).toHaveBeenCalledWith("formal");
  });

  it("skip-style checkbox toggles and forwards the boolean (inside the menu)", () => {
    const props = baseProps();
    const { container, getByRole } = renderIntl(
      <ProofreadToolbar {...props} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    const checkbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]'
    );
    if (!checkbox) throw new Error("expected checkbox");
    fireEvent.click(checkbox);
    expect(props.onSkipStyleChange).toHaveBeenCalledWith(true);
  });

  it("isBusy disables the trigger; menu controls remain consistent with that state", () => {
    const props = baseProps();
    const { getByRole } = renderIntl(
      <ProofreadToolbar {...props} isBusy={true} />
    );
    expect(
      (getByRole("button", { name: /Proofreading/ }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("clicking outside the menu closes it without triggering a run", () => {
    const props = baseProps();
    const { getByRole, queryByRole } = renderIntl(
      <div>
        <ProofreadToolbar {...props} />
        <button type="button" data-testid="outside">
          outside
        </button>
      </div>
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    expect(getByRole("menu")).toBeTruthy();

    fireEvent.mouseDown(document.body);
    // `useOnClickOutside` listens on mousedown; the menu should be gone now.
    expect(queryByRole("menu")).toBeNull();
    expect(props.onRunWholeDoc).not.toHaveBeenCalled();
    expect(props.onRunSelection).not.toHaveBeenCalled();
  });
});
