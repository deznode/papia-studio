// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, act } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";

vi.mock("@/lib/storage/global-glossary", () => ({
  GlobalGlossaryService: {
    create: vi.fn(async (entry: GlossaryEntry) => entry),
  },
}));

import { GlossaryEntryModal } from "../GlossaryEntryModal";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";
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
    source: "House",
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
  stubDesktopMatchMedia();
  document.body.replaceChildren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("GlossaryEntryModal — prefill (mode='from-dictionary')", () => {
  it("prefills source from effectiveEnglish (post-correction)", () => {
    const { getByLabelText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="dwelling"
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
    const { getByText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    expect(getByText("kaza")).toBeTruthy();
  });

  it("prefills policy = 'should' as the active segment", () => {
    const { getByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    const shouldBtn = getByRole("button", { name: /should/i });
    expect(shouldBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("prefills context from `prefillContext` (when provided)", () => {
    const { getByLabelText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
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
    const { getByLabelText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        prefillNotes="prefer over `kasa` per Phase 1 ALUPEC."
        existingGlossary={[]}
      />
    );
    const notesInput = getByLabelText(/Notes/i, {
      selector: "textarea",
    }) as HTMLTextAreaElement;
    expect(notesInput.value).toBe("prefer over `kasa` per Phase 1 ALUPEC.");
  });
});

describe("GlossaryEntryModal — duplicate guard", () => {
  it("shows duplicate banner when source matches case-insensitively", () => {
    const { getByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    const banner = getByRole("alert");
    expect(banner.textContent).toMatch(/already exists/i);
    expect(banner.textContent).toMatch(/House/);
  });

  it("duplicate banner click-through href points to /glossary?selectedId=…", () => {
    const { getByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    const link = getByRole("link", { name: /edit the existing entry/i });
    expect(link.getAttribute("href")).toBe("/glossary?selectedId=g-1");
  });

  // Spec 070 FR-008: under `en` the prefixed and unprefixed URLs coincide, so
  // only a `kea` render can tell next-intl's `Link` from the bare `<a href>` it
  // replaced — which sent a Kriolu reader to the English glossary.
  it("duplicate banner link keeps the /kea prefix under kea", () => {
    const { getByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />,
      "kea"
    );
    const link = getByRole("link");
    expect(link.getAttribute("href")).toBe("/kea/glossary?selectedId=g-1");
  });

  it("does NOT show duplicate banner when source is unique", () => {
    const { queryByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="cottage"
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    expect(queryByRole("alert")).toBeNull();
  });

  it("does NOT show duplicate banner when source is empty", () => {
    const { queryByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish=""
        effectiveHeadword="kaza"
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    expect(queryByRole("alert")).toBeNull();
  });

  it("does NOT flag self as duplicate in edit mode", () => {
    const editingEntry: GlossaryEntry = {
      id: "g-1",
      source: "House",
      targets: ["kaza"],
      policy: "should",
    };
    const { queryByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="glossary"
        editingEntry={editingEntry}
        existingGlossary={EXISTING_GLOSSARY}
      />
    );
    expect(queryByRole("alert")).toBeNull();
  });
});

describe("GlossaryEntryModal — keyboard", () => {
  it("⌘⏎ submits via GlobalGlossaryService.create + onClose (default path)", async () => {
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const { container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={onClose}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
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
  });
});

describe("GlossaryEntryModal — validation gates", () => {
  it("submit button disabled when targets is empty", () => {
    const { getByText, getByLabelText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword=""
        existingGlossary={[]}
      />
    );
    const submit = getByText("Create policy") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(sourceInput.value).toBe("house");
  });

  it("submit button disabled when source is empty whitespace (non-avoid policy)", () => {
    const { getByLabelText, getByText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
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

describe("GlossaryEntryModal — scope toggle (T-08, FR-003)", () => {
  it("renders ScopePillToggle when showScopeToggle is true", () => {
    const { getByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="editor"
        showScopeToggle
        existingGlossary={[]}
      />
    );
    expect(getByRole("group", { name: /scope/i })).toBeTruthy();
    expect(getByRole("button", { name: /all documents/i })).toBeTruthy();
    expect(getByRole("button", { name: /this document only/i })).toBeTruthy();
  });

  it("does NOT render ScopePillToggle when showScopeToggle is false", () => {
    const { queryByRole } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="glossary"
        existingGlossary={[]}
      />
    );
    expect(queryByRole("group", { name: /scope/i })).toBeNull();
  });

  it("onSubmit receives initialScope when toggle is unchanged", async () => {
    const onSubmit = vi.fn<
      (entry: GlossaryEntry, scope: "global" | "bundle") => Promise<void>
    >(async () => {});
    const onClose = vi.fn();
    const { getByLabelText, getByText, container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={onClose}
        mode="add"
        context="editor"
        showScopeToggle
        initialScope="bundle"
        existingGlossary={[]}
        onSubmit={onSubmit}
      />
    );
    // Fill required fields so submit becomes enabled.
    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(sourceInput, { target: { value: "hello" } });
    const targetsInput = getByLabelText(/Kriolu targets/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(targetsInput, { target: { value: "oi" } });
    fireEvent.keyDown(targetsInput, { key: "Enter" });

    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.keyDown(form, { key: "Enter", metaKey: true });
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const [, scope] = onSubmit.mock.calls[0]!;
    expect(scope).toBe("bundle");
    expect(getByText).toBeDefined();
  });

  it("onSubmit defaults to 'global' when toggle is hidden", async () => {
    const onSubmit = vi.fn<
      (entry: GlossaryEntry, scope: "global" | "bundle") => Promise<void>
    >(async () => {});
    const { getByLabelText, container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="editor"
        existingGlossary={[]}
        onSubmit={onSubmit}
      />
    );
    const sourceInput = getByLabelText(/English source/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(sourceInput, { target: { value: "hello" } });
    const targetsInput = getByLabelText(/Kriolu targets/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(targetsInput, { target: { value: "oi" } });
    fireEvent.keyDown(targetsInput, { key: "Enter" });

    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.keyDown(form, { key: "Enter", metaKey: true });
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const [, scope] = onSubmit.mock.calls[0]!;
    expect(scope).toBe("global");
  });
});

describe("GlossaryEntryModal — avoid-policy validator (T-08)", () => {
  it("allows empty source when policy is 'avoid'", async () => {
    const onSubmit = vi.fn<
      (entry: GlossaryEntry, scope: "global" | "bundle") => Promise<void>
    >(async () => {});
    const { getByRole, getByLabelText, container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="glossary"
        existingGlossary={[]}
        onSubmit={onSubmit}
      />
    );
    // Switch policy to avoid (leaves source empty).
    fireEvent.click(getByRole("button", { name: /avoid/i }));
    // Add a target so target validation passes.
    const targetsInput = getByLabelText(/Kriolu targets/i, {
      selector: "input",
    }) as HTMLInputElement;
    fireEvent.change(targetsInput, { target: { value: "avoid-this" } });
    fireEvent.keyDown(targetsInput, { key: "Enter" });

    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.keyDown(form, { key: "Enter", metaKey: true });
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const [entry] = onSubmit.mock.calls[0]!;
    expect(entry.source).toBe("");
    expect(entry.policy).toBe("avoid");
  });

  it("rejects empty source when policy is 'must' or 'should'", () => {
    const { getByText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="glossary"
        existingGlossary={[]}
      />
    );
    const submit = getByText("Create policy") as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
  });
});

describe("GlossaryEntryModal — edit mode prefill", () => {
  it("prefills all fields from editingEntry", () => {
    const editingEntry: GlossaryEntry = {
      id: "g-99",
      source: "school",
      targets: ["skola", "iskola"],
      policy: "must",
      context: "kaza di skola",
      notes: "ALUPEC preferred",
    };
    const { getByLabelText, getByRole, getByText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="editor"
        editingEntry={editingEntry}
        existingGlossary={[]}
      />
    );

    expect(
      (
        getByLabelText(/English source/i, {
          selector: "input",
        }) as HTMLInputElement
      ).value
    ).toBe("school");
    expect(getByText("skola")).toBeTruthy();
    expect(getByText("iskola")).toBeTruthy();
    expect(
      getByRole("button", { name: /must/i }).getAttribute("aria-pressed")
    ).toBe("true");
    expect(
      (getByLabelText(/Context/i, { selector: "input" }) as HTMLInputElement)
        .value
    ).toBe("kaza di skola");
    expect(
      (
        getByLabelText(/Notes/i, {
          selector: "textarea",
        }) as HTMLTextAreaElement
      ).value
    ).toBe("ALUPEC preferred");
  });

  it("primary CTA label is 'Save changes' in edit mode", () => {
    const editingEntry: GlossaryEntry = {
      id: "g-99",
      source: "school",
      targets: ["skola"],
      policy: "must",
    };
    const { getByText } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="editor"
        editingEntry={editingEntry}
        existingGlossary={[]}
      />
    );
    expect(getByText("Save changes")).toBeTruthy();
  });
});

describe("GlossaryEntryModal — eyebrow derivation", () => {
  it("mode='from-dictionary' renders 'From {headword} · {dialect}'", () => {
    const { container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="from-dictionary"
        context="dictionary"
        sourceEntry={ENTRY}
        effectiveEnglish="house"
        effectiveHeadword="kaza"
        existingGlossary={[]}
      />
    );
    expect(container.textContent).toMatch(/From 'kaza' · santiago/);
  });

  it("mode='add' + context='glossary' renders 'New policy · Global glossary'", () => {
    const { container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="glossary"
        existingGlossary={[]}
      />
    );
    expect(container.textContent).toMatch(/New policy · Global glossary/);
  });

  it("mode='edit' renders 'Editing policy'", () => {
    const editingEntry: GlossaryEntry = {
      id: "g-99",
      source: "school",
      targets: ["skola"],
      policy: "must",
    };
    const { container } = renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="edit"
        context="editor"
        editingEntry={editingEntry}
        existingGlossary={[]}
      />
    );
    expect(container.textContent).toMatch(/Editing policy/);
  });
});
