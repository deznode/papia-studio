// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import { AddWordModal } from "../AddWordModal";

const COLLECTIONS = [
  { id: "default-user-collection", name: "My words" },
  { id: "fogo-1", name: "Fogo fieldwork" },
  { id: "santiago-1", name: "Santiago slang" },
];

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AddWordModal — destination picker (T-23)", () => {
  it("renders an 'Add to' select as the first form control", () => {
    const { getByLabelText, container } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    expect(picker.tagName).toBe("SELECT");

    // The Add-to label must appear before the Word label in source order.
    const labels = Array.from(
      container.querySelectorAll("label")
    ) as HTMLLabelElement[];
    const addToIdx = labels.findIndex((l) =>
      /Add to/i.test(l.textContent ?? "")
    );
    const wordIdx = labels.findIndex((l) =>
      /Word \(ALUPEC\)/i.test(l.textContent ?? "")
    );
    expect(addToIdx).toBeGreaterThanOrEqual(0);
    expect(wordIdx).toBeGreaterThan(addToIdx);
  });

  it("lists all provided user collections (and only those)", () => {
    const { getByLabelText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="fogo-1"
        onSubmit={vi.fn()}
      />
    );
    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    const optionValues = Array.from(picker.options).map((o) => o.value);
    expect(optionValues).toEqual([
      "default-user-collection",
      "fogo-1",
      "santiago-1",
    ]);
  });

  it("defaults to defaultCollectionId on open", () => {
    const { getByLabelText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="fogo-1"
        onSubmit={vi.fn()}
      />
    );
    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    expect(picker.value).toBe("fogo-1");
  });

  it("re-seeds the picker when defaultCollectionId changes on re-open", () => {
    const { getByLabelText, rerender } = render(
      <AddWordModal
        open={false}
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="fogo-1"
        onSubmit={vi.fn()}
      />
    );
    rerender(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="santiago-1"
        onSubmit={vi.fn()}
      />
    );
    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    expect(picker.value).toBe("santiago-1");
  });
});

describe("AddWordModal — eyebrow tracks destination", () => {
  it("shows the picked collection's name in the eyebrow", () => {
    const { getByLabelText, getByText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    expect(getByText(/New entry · My words/i)).toBeTruthy();

    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    fireEvent.change(picker, { target: { value: "fogo-1" } });
    expect(getByText(/New entry · Fogo fieldwork/i)).toBeTruthy();
  });
});

describe("AddWordModal — submission", () => {
  it("emits destinationCollectionId on submit", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={onSubmit}
      />
    );
    const word = getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement;
    const english = getByLabelText(/English gloss/i) as HTMLInputElement;
    fireEvent.change(word, { target: { value: "kumida" } });
    fireEvent.change(english, { target: { value: "food" } });

    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    fireEvent.change(picker, { target: { value: "fogo-1" } });

    await act(async () => {
      fireEvent.click(getByText(/Add word/i));
    });
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        word: "kumida",
        english: "food",
        destinationCollectionId: "fogo-1",
      })
    );
  });

  it("submit stays disabled until both word and english are filled", () => {
    const { getByLabelText, getByText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    const submit = getByText(/Add word/i) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    const word = getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement;
    fireEvent.change(word, { target: { value: "kumida" } });
    expect(submit.disabled).toBe(true);

    const english = getByLabelText(/English gloss/i) as HTMLInputElement;
    fireEvent.change(english, { target: { value: "food" } });
    expect(submit.disabled).toBe(false);
  });

  it("submit stays disabled when defaultCollectionId is not in the picker options", () => {
    // Regression: a stale fallback id (e.g. legacy DEFAULT_COLLECTION_ID
    // that no longer has a matching Collection row on a fresh device)
    // would visually fall back to the first <option> while React state
    // kept the unmatched id, allowing an orphan entry write.
    const { getByLabelText, getByText } = render(
      <AddWordModal
        open
        onClose={vi.fn()}
        collections={COLLECTIONS}
        defaultCollectionId="ghost-collection"
        onSubmit={vi.fn()}
      />
    );
    const word = getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement;
    const english = getByLabelText(/English gloss/i) as HTMLInputElement;
    fireEvent.change(word, { target: { value: "kumida" } });
    fireEvent.change(english, { target: { value: "food" } });

    const submit = getByText(/Add word/i) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    // Picking a real collection re-enables submit.
    const picker = getByLabelText(/Add to/i) as HTMLSelectElement;
    fireEvent.change(picker, { target: { value: "fogo-1" } });
    expect(submit.disabled).toBe(false);
  });
});
