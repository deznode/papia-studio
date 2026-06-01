// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, act } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";

// Mock the global-glossary service BEFORE importing the modal so the
// `GlobalGlossaryService.create` call site picks up the spy.
vi.mock("@/lib/storage/global-glossary", () => ({
  GlobalGlossaryService: {
    create: vi.fn(async (entry: GlossaryEntry) => entry),
  },
}));

import { CreateGlossaryPolicyModal } from "../CreateGlossaryPolicyModal";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";

const ENTRY: DictEntry = {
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

const EXISTING_GLOSSARY: GlossaryEntry[] = [
  {
    id: "g-1",
    source: "House", // case-sensitive uppercase — used to verify case-insensitive duplicate match
    targets: ["kaza"],
    policy: "should",
  },
  {
    id: "g-2",
    source: "school",
    targets: ["skola"],
    policy: "must",
  },
];

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("CreateGlossaryPolicyModal — prefill (FR-004)", () => {
  it("prefills source from effectiveEnglish (post-correction)", () => {
    const { getByLabelText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="dwelling" // correction-overridden; NOT entry.definitions[0].gloss
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(sourceInput.value).toBe("dwelling");
  });

  it("prefills targets with [effectiveHeadword] as a single chip", () => {
    const { getByText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    // The chip renders the headword text + an "x" remove button.
    expect(getByText("kaza")).toBeTruthy();
  });

  it("prefills policy = 'should' as the active segment", () => {
    const { getByRole } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    const shouldBtn = getByRole("button", { name: /should/i });
    expect(shouldBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("prefills context from `prefillContext` (when provided)", () => {
    const { getByLabelText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        prefillContext="Nha kaza ta pertu di pratja."
        existingGlossary={[]}
      />
    );
    const contextInput = getByLabelText(/Context/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(contextInput.value).toBe("Nha kaza ta pertu di pratja.");
  });

  it("prefills notes from `prefillNotes` (when provided)", () => {
    const { getByLabelText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        prefillNotes="prefer over `kasa` per Phase 1 ALUPEC."
        existingGlossary={[]}
      />
    );
    const notesInput = getByLabelText(/Notes/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(notesInput.value).toBe("prefer over `kasa` per Phase 1 ALUPEC.");
  });
});

describe("CreateGlossaryPolicyModal — duplicate guard (FR-004)", () => {
  it("shows duplicate banner when source matches case-insensitively", () => {
    const { getByRole } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house" // lowercase; existing "House" uppercase
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    const banner = getByRole("alert");
    expect(banner.textContent).toMatch(/already exists/i);
    expect(banner.textContent).toMatch(/House/); // displays existing source casing
  });

  it("duplicate banner click-through href points to /glossary?selectedId=…", () => {
    const { getByRole } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    const link = getByRole("link", { name: /edit the existing entry/i });
    expect(link.getAttribute("href")).toBe("/glossary?selectedId=g-1");
  });

  it("does NOT show duplicate banner when source is unique", () => {
    const { queryByRole } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="cottage" // not in glossary
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    expect(queryByRole("alert")).toBeNull();
  });

  it("does NOT show duplicate banner when source is empty", () => {
    const { queryByRole } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="" // empty
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    expect(queryByRole("alert")).toBeNull();
  });
});

describe("CreateGlossaryPolicyModal — keyboard (FR-004)", () => {
  it("⌘⏎ submits via GlobalGlossaryService.create + onClose", async () => {
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const { container } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={onClose}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
        onCreated={onCreated}
      />
    );

    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.keyDown(form, { key: "Enter", metaKey: true });
    });
    expect(GlobalGlossaryService.create).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledTimes(1);

    const createdArg = (
      GlobalGlossaryService.create as unknown as ReturnType<typeof vi.fn>
    ).mock.calls[0]![0] as GlossaryEntry;
    expect(createdArg.source).toBe("house");
    expect(createdArg.targets).toEqual(["kaza"]);
    expect(createdArg.policy).toBe("should");
    expect(typeof createdArg.id).toBe("string");
    expect(createdArg.id.length).toBeGreaterThan(0);
  });

  it("Esc closes the modal (Modal-shell behavior)", () => {
    const onClose = vi.fn();
    render(
      <CreateGlossaryPolicyModal
        open
        onClose={onClose}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("CreateGlossaryPolicyModal — validation gates", () => {
  it("submit button disabled when targets is empty (after user clears chip)", () => {
    const { getByLabelText, getByText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="" // no headword → no initial chip
        existingGlossary={[]}
      />
    );
    const submit = getByText("Create policy") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    // Sanity: source is still populated (so the only failing rule is "no targets").
    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(sourceInput.value).toBe("house");
  });

  it("submit button disabled when source is empty whitespace", () => {
    const { getByLabelText, getByText } = render(
      <CreateGlossaryPolicyModal
        open
        onClose={vi.fn()}
        entry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(sourceInput, { target: { value: "   " } });

    const submit = getByText("Create policy") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });
});
