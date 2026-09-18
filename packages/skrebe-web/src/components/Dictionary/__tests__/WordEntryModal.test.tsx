// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRef } from "react";
import { fireEvent, act } from "@testing-library/react";
import type { DictEntry } from "@papia/text-core";
import type { UserWord } from "@/lib/storage/db";

import {
  WordEntryModal,
  type WordEntryModalHandle,
  type WordEntrySubmission,
} from "../WordEntryModal";
import { renderIntl } from "@/test/intl";

function stubDesktopMatchMedia() {
  const mql = {
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => mql)
  );
}

const DICT_ENTRY: DictEntry = {
  uid: "peace-corps:kaza",
  headword: "kaza",
  definitions: [
    {
      gloss: "house",
      targetLang: "en",
      pos: "noun",
      examples: ["Nha kaza ta pertu di pratja."],
    },
  ],
  dialects: ["santiago"],
  sourceId: "peace-corps",
  pos: "noun",
};

const USER_WORD: UserWord = {
  id: "uw-1",
  word: "djanta",
  english: "dinner",
  pos: "noun",
  dialect: "badiu",
  example: "N krê djanta",
  createdAt: new Date("2026-01-01T00:00:00Z").toISOString(),
  source: "user",
};

const COLLECTIONS = [
  { id: "default-user-collection", name: "My words" },
  { id: "col-2", name: "Family words" },
];

beforeEach(() => {
  stubDesktopMatchMedia();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("WordEntryModal — add mode", () => {
  it("renders destination picker, fields, and add-word eyebrow", () => {
    const { getByLabelText, getByText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    expect(getByText("Add a word")).toBeTruthy();
    expect(getByText(/New entry · My words/)).toBeTruthy();
    expect(getByLabelText(/Add to/i)).toBeTruthy();
    expect(getByLabelText(/Word \(ALUPEC\)/i)).toBeTruthy();
    expect(getByLabelText(/English gloss/i)).toBeTruthy();
  });

  it("submits with `add` payload and trimmed fields", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: "  kumida  " },
    });
    fireEvent.change(getByLabelText(/English gloss/i), {
      target: { value: " food " },
    });
    await act(async () => {
      fireEvent.click(getByRole("button", { name: "Add word" }));
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0]![0] as WordEntrySubmission;
    expect(payload.mode).toBe("add");
    if (payload.mode === "add") {
      expect(payload.word).toBe("kumida");
      expect(payload.english).toBe("food");
      expect(payload.destinationCollectionId).toBe("default-user-collection");
      expect(payload.dialect).toBe("common");
    }
  });

  it("disables submit until word + english are non-empty", () => {
    const { getByRole, getByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    const submitBtn = getByRole("button", {
      name: "Add word",
    }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: "kumida" },
    });
    expect(submitBtn.disabled).toBe(true);

    fireEvent.change(getByLabelText(/English gloss/i), {
      target: { value: "food" },
    });
    expect(submitBtn.disabled).toBe(false);
  });

  it("⌘⏎ inside a field triggers submit via ref handle", async () => {
    const onSubmit = vi.fn();
    const ref = createRef<WordEntryModalHandle>();
    const { getByLabelText } = renderIntl(
      <WordEntryModal
        ref={ref}
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: "kumida" },
    });
    fireEvent.change(getByLabelText(/English gloss/i), {
      target: { value: "food" },
    });
    await act(async () => {
      ref.current?.submit();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("pre-fills Word from initialWord", () => {
    const { getByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        initialWord="bandona"
        onSubmit={vi.fn()}
      />
    );
    const wordInput = getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement;
    expect(wordInput.value).toBe("bandona");
  });
});

describe("WordEntryModal — destination picker visibility", () => {
  it("hides picker for editor context with a single collection", () => {
    const { queryByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="editor"
        collections={[{ id: "default-user-collection", name: "My words" }]}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    expect(queryByLabelText(/Add to/i)).toBeNull();
  });

  it("hides picker when no collections provided", () => {
    const { queryByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        onSubmit={vi.fn()}
      />
    );
    expect(queryByLabelText(/Add to/i)).toBeNull();
  });

  it("shows picker for editor when multiple collections offered", () => {
    const { getByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="editor"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    expect(getByLabelText(/Add to/i)).toBeTruthy();
  });
});

describe("WordEntryModal — ALUPEC validator", () => {
  it.each([
    ["ç", "kuça"],
    ["õ", "kõmida"],
    ["ñ", "kañ"],
    ["ã", "kãza"],
    ["ê", "kêza"],
    ["î", "kîza"],
    ["ô", "kôza"],
    ["û", "kûza"],
    ["à", "kàza"],
    ["è", "kèza"],
    ["ì", "kìza"],
    ["ò", "kòza"],
    ["ù", "kùza"],
  ])("rejects banned char %s in word %s", (char, candidate) => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: candidate },
    });
    fireEvent.change(getByLabelText(/English gloss/i), {
      target: { value: "anything" },
    });
    const alert = getByRole("alert") as HTMLElement;
    expect(alert.textContent ?? "").toContain("non-ALUPEC characters");
    expect(alert.textContent ?? "").toContain(char);
    const submitBtn = getByRole("button", {
      name: "Add word",
    }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);
  });

  it("accepts ALUPEC-clean words", () => {
    const { getByLabelText, getByRole, queryByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: "kumida" },
    });
    fireEvent.change(getByLabelText(/English gloss/i), {
      target: { value: "food" },
    });
    expect(queryByRole("alert")).toBeNull();
    const submitBtn = getByRole("button", {
      name: "Add word",
    }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);
  });
});

describe("WordEntryModal — edit mode", () => {
  it("pre-fills from a DictEntry", () => {
    const { getByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        entry={DICT_ENTRY}
        onSubmit={vi.fn()}
      />
    );
    expect((getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement).value).toBe(
      "kaza"
    );
    expect((getByLabelText(/English gloss/i) as HTMLInputElement).value).toBe(
      "house"
    );
    expect(
      (getByLabelText(/Example sentence/i) as HTMLInputElement).value
    ).toBe("Nha kaza ta pertu di pratja.");
  });

  it("pre-fills from a UserWord and submits an edit payload with entryId", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="editor"
        collections={[{ id: "default-user-collection", name: "My words" }]}
        defaultCollectionId="default-user-collection"
        entry={USER_WORD}
        onSubmit={onSubmit}
      />
    );
    expect((getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement).value).toBe(
      "djanta"
    );
    expect((getByLabelText(/English gloss/i) as HTMLInputElement).value).toBe(
      "dinner"
    );
    await act(async () => {
      fireEvent.click(getByRole("button", { name: "Save changes" }));
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0]![0] as WordEntrySubmission;
    expect(payload.mode).toBe("edit");
    if (payload.mode === "edit") {
      expect(payload.entryId).toBe("uw-1");
      expect(payload.word).toBe("djanta");
    }
  });

  it("eyebrow reads 'Editing · {destination}'", () => {
    const { getByText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        entry={USER_WORD}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText(/Editing · My words/i)).toBeTruthy();
  });
});

describe("WordEntryModal — suggest-fix mode", () => {
  it("renders reason picker and omits dialect field", () => {
    const { getByLabelText, queryByLabelText, getByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="suggest-fix"
        context="mobile-dictionary"
        entry={DICT_ENTRY}
        onSubmit={vi.fn()}
      />
    );
    expect(queryByLabelText(/Dialect/i)).toBeNull();
    expect(getByRole("radiogroup", { name: /Reason/i })).toBeTruthy();
    expect(getByLabelText(/Note/i)).toBeTruthy();
  });

  it("hides destination picker entirely in suggest-fix mode", () => {
    const { queryByLabelText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="suggest-fix"
        context="mobile-dictionary"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        entry={DICT_ENTRY}
        onSubmit={vi.fn()}
      />
    );
    expect(queryByLabelText(/Add to/i)).toBeNull();
  });

  it("submits with `suggest-fix` payload including reason and note", async () => {
    const onSubmit = vi.fn();
    const { getByLabelText, getByRole } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="suggest-fix"
        context="mobile-dictionary"
        entry={DICT_ENTRY}
        onSubmit={onSubmit}
      />
    );
    // Pre-filled from entry — word/english/pos already set.
    fireEvent.click(getByRole("radio", { name: /Wrong gloss/i }));
    fireEvent.change(getByLabelText(/Note/i), {
      target: { value: "Looks wrong." },
    });
    await act(async () => {
      fireEvent.click(getByRole("button", { name: "Send" }));
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const payload = onSubmit.mock.calls[0]![0] as WordEntrySubmission;
    expect(payload.mode).toBe("suggest-fix");
    if (payload.mode === "suggest-fix") {
      expect(payload.reason).toBe("wrong-gloss");
      expect(payload.note).toBe("Looks wrong.");
      expect(payload.word).toBe("kaza");
      expect(payload.english).toBe("house");
    }
  });

  it("eyebrow reads 'Suggest a fix'", () => {
    const { getAllByText } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="suggest-fix"
        context="mobile-dictionary"
        entry={DICT_ENTRY}
        onSubmit={vi.fn()}
      />
    );
    // Title + eyebrow both render the phrase.
    expect(getAllByText(/Suggest a fix/i).length).toBeGreaterThan(0);
  });
});

describe("WordEntryModal — reset on re-open", () => {
  it("clears form state when modal is closed and re-opened in add mode", () => {
    const { getByLabelText, rerender } = renderIntl(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    fireEvent.change(getByLabelText(/Word \(ALUPEC\)/i), {
      target: { value: "dirty" },
    });
    expect((getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement).value).toBe(
      "dirty"
    );

    rerender(
      <WordEntryModal
        open={false}
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );

    rerender(
      <WordEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="workbench"
        collections={COLLECTIONS}
        defaultCollectionId="default-user-collection"
        onSubmit={vi.fn()}
      />
    );
    expect((getByLabelText(/Word \(ALUPEC\)/i) as HTMLInputElement).value).toBe(
      ""
    );
  });
});
