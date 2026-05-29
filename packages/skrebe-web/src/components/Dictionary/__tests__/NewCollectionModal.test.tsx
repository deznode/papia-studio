// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import { NewCollectionModal } from "../NewCollectionModal";

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("NewCollectionModal — create mode", () => {
  it("renders eyebrow + title + Name field + Create CTA", () => {
    const { getByText, getByLabelText } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={vi.fn()} />
    );

    expect(getByText("My collections")).toBeTruthy();
    expect(getByText("New collection")).toBeTruthy();
    expect(getByText("Create collection")).toBeTruthy();
    expect(getByLabelText(/Name/i, { selector: "input" })).toBeTruthy();
  });

  it("disables the submit button when the trimmed name is empty", () => {
    const { getByText } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={vi.fn()} />
    );

    const submit = getByText("Create collection") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });

  it("enables submit on non-empty name and emits the trimmed value", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByText } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={onSubmit} />
    );

    const input = getByLabelText(/Name/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "  Santiago slang  " } });

    const submit = getByText("Create collection") as HTMLButtonElement;
    expect(submit.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(submit);
    });
    expect(onSubmit).toHaveBeenCalledWith({ name: "Santiago slang" });
  });

  it("submits via Enter inside the input (form-native submit)", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={onSubmit} />
    );

    const input = getByLabelText(/Name/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Fogo fieldwork" } });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });
    expect(onSubmit).toHaveBeenCalledWith({ name: "Fogo fieldwork" });
  });

  it("enforces maxLength via the input attribute", () => {
    const { getByLabelText } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={vi.fn()} />
    );
    const input = getByLabelText(/Name/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(input.maxLength).toBe(60);
  });

  it("calls onClose when Cancel is clicked", () => {
    const onClose = vi.fn();
    const { getByText } = render(
      <NewCollectionModal open onClose={onClose} onSubmit={vi.fn()} />
    );
    fireEvent.click(getByText("Cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape (Modal shell behavior)", () => {
    const onClose = vi.fn();
    render(<NewCollectionModal open onClose={onClose} onSubmit={vi.fn()} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("surfaces async submit errors as alert text", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Name taken"));
    const { getByLabelText, getByText, findByRole } = render(
      <NewCollectionModal open onClose={vi.fn()} onSubmit={onSubmit} />
    );
    const input = getByLabelText(/Name/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Dup" } });
    await act(async () => {
      fireEvent.click(getByText("Create collection"));
    });
    const alert = await findByRole("alert");
    expect(alert.textContent).toMatch(/Name taken/);
  });

  it("renders nothing when open is false", () => {
    const { container } = render(
      <NewCollectionModal open={false} onClose={vi.fn()} onSubmit={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });
});

describe("NewCollectionModal — rename mode", () => {
  it("uses rename copy + Save CTA and prefills the input", () => {
    const { getByText, getByLabelText } = render(
      <NewCollectionModal
        open
        mode="rename"
        initialName="Fogo fieldwork"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(getByText("Rename collection")).toBeTruthy();
    expect(getByText("Save")).toBeTruthy();
    expect(
      (getByLabelText(/Name/i, { selector: "input" }) as HTMLInputElement).value
    ).toBe("Fogo fieldwork");
  });

  it("disables Save when name is unchanged (no-op rename)", () => {
    const { getByText } = render(
      <NewCollectionModal
        open
        mode="rename"
        initialName="Fogo fieldwork"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    const submit = getByText("Save") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });

  it("enables Save after edit and emits the trimmed new name", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByText } = render(
      <NewCollectionModal
        open
        mode="rename"
        initialName="Fogo fieldwork"
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    );
    const input = getByLabelText(/Name/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Fogo notes " } });
    const submit = getByText("Save") as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(submit);
    });
    expect(onSubmit).toHaveBeenCalledWith({ name: "Fogo notes" });
  });
});
