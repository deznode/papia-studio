// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";

import { ProofreadToolbar } from "../ProofreadToolbar";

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

describe("ProofreadToolbar", () => {
  it("renders the proofread trigger, register select, skip-style checkbox, and hint", () => {
    const { getByRole, getByLabelText, getByText } = render(
      <ProofreadToolbar {...baseProps()} />
    );
    expect(getByRole("button", { name: /Proofread/ })).toBeTruthy();
    expect(getByLabelText("Register")).toBeTruthy();
    expect(getByText(/Skip style rewrites/)).toBeTruthy();
    expect(getByText(/Hover a paragraph to quick polish/i)).toBeTruthy();
  });

  it("opens the menu and surfaces both actions with subtitles", () => {
    const { getByRole, getByText } = render(
      <ProofreadToolbar {...baseProps()} />
    );
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    expect(getByRole("menu")).toBeTruthy();
    expect(getByText("Whole document")).toBeTruthy();
    expect(getByText("Review every paragraph in the right rail")).toBeTruthy();
    expect(getByText("Selection")).toBeTruthy();
    expect(getByText("Just the paragraph with your cursor")).toBeTruthy();
  });

  it("Whole document menuitem fires onRunWholeDoc and closes the menu", () => {
    const props = baseProps();
    const { getByText, getByRole, queryByRole } = render(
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
    const { getByText, getByRole } = render(<ProofreadToolbar {...props} />);
    fireEvent.click(getByRole("button", { name: /Proofread/ }));
    fireEvent.click(getByText("Selection"));
    expect(props.onRunSelection).toHaveBeenCalledTimes(1);
    expect(props.onRunWholeDoc).not.toHaveBeenCalled();
  });

  it("register select forwards changes with the typed value", () => {
    const props = baseProps();
    const { getByLabelText } = render(<ProofreadToolbar {...props} />);
    fireEvent.change(getByLabelText("Register"), {
      target: { value: "formal" },
    });
    expect(props.onRegisterChange).toHaveBeenCalledWith("formal");
  });

  it("skip-style checkbox toggles and forwards the boolean", () => {
    const props = baseProps();
    const { container } = render(<ProofreadToolbar {...props} />);
    const checkbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]'
    );
    if (!checkbox) throw new Error("expected checkbox");
    fireEvent.click(checkbox);
    expect(props.onSkipStyleChange).toHaveBeenCalledWith(true);
  });

  it("isBusy disables the trigger, register, and skip-style controls", () => {
    const props = baseProps();
    const { getByRole, getByLabelText, container } = render(
      <ProofreadToolbar {...props} isBusy={true} />
    );
    expect(
      (getByRole("button", { name: /Proofreading/ }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect((getByLabelText("Register") as HTMLSelectElement).disabled).toBe(
      true
    );
    const checkbox = container.querySelector<HTMLInputElement>(
      'input[type="checkbox"]'
    );
    expect(checkbox?.disabled).toBe(true);
  });

  it("clicking outside the menu closes it without triggering a run", () => {
    const props = baseProps();
    const { getByRole, queryByRole } = render(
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
