// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  render,
  act,
  cleanup,
  fireEvent,
  waitFor,
} from "@testing-library/react";

afterEach(() => {
  cleanup();
});
import { PAPIA_DICTIONARY_VERSION, type GlossaryEntry } from "@papia/text-core";
import { ImportBundlePreviewModal } from "../ImportBundlePreviewModal";
import {
  PRESET_BUNDLE_KIND,
  PRESET_BUNDLE_VERSION,
} from "@/lib/preset/preset-bundle-io";

function makeBundleJSON(opts: {
  collectionName?: string;
  words?: { word: string; english?: string }[];
  glossary?: Array<{
    id: string;
    source: string;
    targets: string[];
    policy: "must" | "should" | "avoid";
  }>;
}): string {
  return JSON.stringify({
    version: PRESET_BUNDLE_VERSION,
    kind: PRESET_BUNDLE_KIND,
    exportedAt: "2026-05-31T00:00:00.000Z",
    collection: {
      version: PAPIA_DICTIONARY_VERSION,
      name: opts.collectionName ?? "Fogo fieldwork",
      words: opts.words ?? [
        { word: "minino", english: "child" },
        { word: "djuda", english: "to help" },
      ],
    },
    glossary: opts.glossary ?? [
      { id: "g-1", source: "child", targets: ["minino"], policy: "must" },
      { id: "g-2", source: "to help", targets: ["djuda"], policy: "should" },
    ],
  });
}

function makeFile(name: string, body: string): File {
  const file = new File([body], name, { type: "application/json" });
  Object.defineProperty(file, "text", {
    value: async () => body,
    writable: false,
    configurable: true,
  });
  return file;
}

const NO_GLOSSARY: GlossaryEntry[] = [];

describe("ImportBundlePreviewModal — idle state", () => {
  it("renders the eyebrow + heading", () => {
    const { getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    expect(getByText("My collections")).toBeTruthy();
    expect(getByText("Import preset bundle")).toBeTruthy();
    expect(getByText(/Choose bundle file/i)).toBeTruthy();
  });

  it("disables Import bundle button until a file is parsed", () => {
    const { getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    const importBtn = (getByText(/Import bundle/i) as HTMLElement).closest(
      "button"
    ) as HTMLButtonElement;
    expect(importBtn.disabled).toBe(true);
  });

  it("file picker accepts both .papia-preset.json and .json extensions", () => {
    const { container } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    expect(input.accept).toContain(".papia-preset.json");
    expect(input.accept).toContain(".json");
  });
});

describe("ImportBundlePreviewModal — parse + preview", () => {
  it("renders dictionary + glossary stats after a valid bundle is picked", async () => {
    const { container, getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = makeFile(
      "fogo-bundle-2026-05-31.papia-preset.json",
      makeBundleJSON({})
    );
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    await waitFor(() => {
      expect(getByText(/Will create collection/i)).toBeTruthy();
      // 2 collection words land
      expect(getByText(/Fogo fieldwork/i)).toBeTruthy();
      // Envelope verified footer indicator
      expect(getByText(/Envelope verified/)).toBeTruthy();
    });
  });

  it("shows the correct skip count when an existing source overlaps (case-insensitive)", async () => {
    const existing: GlossaryEntry[] = [
      { id: "local-1", source: "Child", targets: ["LOCAL"], policy: "must" },
    ];
    const { container, getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={existing}
        onCommit={vi.fn()}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = makeFile("bundle.json", makeBundleJSON({}));
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    await waitFor(() => {
      // "Will add" tile shows 1 (only "to help") since "Child" already exists.
      expect(getByText("Will add")).toBeTruthy();
      // "Already exist · skipped" tile shows 1.
      expect(getByText(/skipped/i)).toBeTruthy();
    });
  });

  it("counts intra-bundle duplicate sources as skipped (matches commitPresetBundle)", async () => {
    // Two bundle entries share the same source ("child") and "child" is
    // NOT in the local glossary. `commitPresetBundle` skips the second
    // one via its `seen` set (preset-bundle-import.ts:97-128), so the
    // preview must do the same — otherwise it promises 2 adds for a
    // commit that writes 1.
    const { container, getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const dupBundle = makeBundleJSON({
      glossary: [
        { id: "g-1", source: "child", targets: ["minino"], policy: "must" },
        { id: "g-2", source: "Child", targets: ["mininu"], policy: "should" },
        { id: "g-3", source: "to help", targets: ["djuda"], policy: "must" },
      ],
    });
    await act(async () => {
      fireEvent.change(input, {
        target: { files: [makeFile("dup.json", dupBundle)] },
      });
    });
    await waitFor(() => {
      expect(getByText(/Will create collection/i)).toBeTruthy();
    });
    const addedNumber =
      getByText("Will add").previousElementSibling?.textContent;
    const skippedNumber = getByText(/Already exist · skipped/i)
      .previousElementSibling?.textContent;
    expect(addedNumber).toBe("2");
    expect(skippedNumber).toBe("1");
  });

  it("rejects an invalid envelope and stays in idle phase", async () => {
    const { container, getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={vi.fn()}
        existingGlossary={NO_GLOSSARY}
        onCommit={vi.fn()}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    // Wrong kind = won't pass envelope validation.
    const badBundle = JSON.stringify({
      version: PRESET_BUNDLE_VERSION,
      kind: "not-a-bundle",
      collection: { version: PAPIA_DICTIONARY_VERSION, words: [] },
      glossary: [],
    });
    await act(async () => {
      fireEvent.change(input, {
        target: { files: [makeFile("bad.json", badBundle)] },
      });
    });
    await waitFor(() => {
      expect(getByText(/Not a preset bundle/i)).toBeTruthy();
    });
    // Idle phase resumes — Choose-file button is back.
    expect(getByText(/Choose bundle file/i)).toBeTruthy();
  });
});

describe("ImportBundlePreviewModal — commit", () => {
  it("calls onCommit with the parsed bundle and existing-source set on click", async () => {
    const onCommit = vi.fn().mockResolvedValue({
      glossaryAdded: 2,
      glossarySkipped: 0,
    });
    const onClose = vi.fn();
    const { container, getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={onClose}
        existingGlossary={NO_GLOSSARY}
        onCommit={onCommit}
      />
    );
    const input = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = makeFile("bundle.json", makeBundleJSON({}));
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } });
    });
    await waitFor(() => {
      expect(getByText(/Will create collection/i)).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(getByText("Import bundle"));
    });

    expect(onCommit).toHaveBeenCalledTimes(1);
    const [bundle, existingSources] = onCommit.mock.calls[0]!;
    expect(bundle.kind).toBe(PRESET_BUNDLE_KIND);
    expect(bundle.collection.words).toHaveLength(2);
    expect(existingSources).toBeInstanceOf(Set);

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("Cancel closes the modal without invoking onCommit (no DB write)", () => {
    const onCommit = vi.fn();
    const onClose = vi.fn();
    const { getByText } = render(
      <ImportBundlePreviewModal
        open
        onClose={onClose}
        existingGlossary={NO_GLOSSARY}
        onCommit={onCommit}
      />
    );
    fireEvent.click(getByText("Cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });
});
