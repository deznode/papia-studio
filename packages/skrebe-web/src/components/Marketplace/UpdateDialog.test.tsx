// @vitest-environment jsdom
/**
 * UpdateDialog tests (spec-043 T-19).
 *
 * Covers:
 *   - diff arithmetic (computeDiff) — pure unit tests
 *   - dialog renders loading → ready → confirm path
 *   - dialog renders the fetch-stage error path without closing
 *   - confirm calls installPreset and surfaces success toast
 *   - confirm failure leaves dialog open + surfaces error toast
 *   - mobile vs desktop styling difference (sheet vs centered modal)
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CatalogUnavailableError,
  type GlossaryEntry,
  type IndexEntry,
  type InstalledPreset,
  type PresetManifest,
} from "@papia/text-core";

const fetchAndValidatePresetMock = vi.fn();
const installPresetMock = vi.fn();

vi.mock("@/services/installFlow", async () => {
  const actual = await vi.importActual<typeof import("@/services/installFlow")>(
    "@/services/installFlow"
  );
  return {
    ...actual,
    fetchAndValidatePreset: (...args: unknown[]) =>
      fetchAndValidatePresetMock(...args),
    installPreset: (...args: unknown[]) => installPresetMock(...args),
  };
});

const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
    info: vi.fn(),
  },
}));

import { UpdateDialog, computeDiff } from "./UpdateDialog";

function entry(
  source: string,
  targets: string[] = [`${source}-target`]
): GlossaryEntry {
  return { id: `id-${source}`, source, targets, policy: "must" };
}

function makeManifest(overrides: Partial<PresetManifest> = {}): PresetManifest {
  return {
    schemaVersion: 1,
    id: "test-preset",
    name: "Test Preset",
    description: "desc",
    domain: "general",
    version: "2.0.0",
    license: "CC-BY-SA-4.0",
    entryCount: 0,
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [],
    sources: [],
    createdAt: "2026-05-19",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeInstalled(
  overrides: Partial<InstalledPreset> = {}
): InstalledPreset {
  return {
    id: "test-preset",
    manifest: makeManifest({ version: "1.0.0" }),
    entries: [entry("alpha"), entry("beta")],
    installedAt: 0,
    installedVersion: "1.0.0",
    ...overrides,
  };
}

function makeIndexEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: "test-preset",
    name: "Test Preset",
    description: "desc",
    domain: "general",
    latestVersion: "2.0.0",
    entryCount: 0,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [],
    alupecValidated: true,
    featured: false,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

describe("computeDiff", () => {
  it("returns zero diffs when old and new entries are identical", () => {
    const e = [entry("a"), entry("b")];
    expect(computeDiff(e, e)).toEqual({
      added: 0,
      removed: 0,
      preferredTargetChanged: 0,
    });
  });

  it("counts entries added", () => {
    expect(computeDiff([entry("a")], [entry("a"), entry("b")])).toEqual({
      added: 1,
      removed: 0,
      preferredTargetChanged: 0,
    });
  });

  it("counts entries removed", () => {
    expect(computeDiff([entry("a"), entry("b")], [entry("a")])).toEqual({
      added: 0,
      removed: 1,
      preferredTargetChanged: 0,
    });
  });

  it("counts preferred-target changes (targets[0] differs)", () => {
    expect(
      computeDiff(
        [entry("a", ["old-pref", "alt"])],
        [entry("a", ["new-pref", "alt"])]
      )
    ).toEqual({ added: 0, removed: 0, preferredTargetChanged: 1 });
  });

  it("does NOT count a preferred change when only secondary targets differ", () => {
    expect(
      computeDiff(
        [entry("a", ["pref", "old-alt"])],
        [entry("a", ["pref", "new-alt"])]
      )
    ).toEqual({ added: 0, removed: 0, preferredTargetChanged: 0 });
  });

  it("matches source case-insensitively", () => {
    // Same explicit targets so we only assert the source-match behaviour.
    expect(
      computeDiff([entry("Hello", ["t"])], [entry("hello", ["t"])])
    ).toEqual({
      added: 0,
      removed: 0,
      preferredTargetChanged: 0,
    });
  });

  it("handles a mix of all three change kinds", () => {
    const oldE = [entry("a", ["aa"]), entry("b"), entry("c")];
    const newE = [entry("a", ["AA-NEW"]), entry("c"), entry("d")];
    expect(computeDiff(oldE, newE)).toEqual({
      added: 1, // d
      removed: 1, // b
      preferredTargetChanged: 1, // a
    });
  });
});

describe("UpdateDialog", () => {
  beforeEach(() => {
    fetchAndValidatePresetMock.mockReset();
    installPresetMock.mockReset();
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders the loading state while fetching the preview", () => {
    // Never-resolving fetch — assert the loading state is visible.
    fetchAndValidatePresetMock.mockReturnValue(new Promise(() => {}));
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={false}
      />
    );
    expect(screen.getByTestId("update-preview-loading")).toBeTruthy();
    // Update button starts disabled (no preview yet).
    expect(
      (
        screen.getByRole("button", {
          name: /update to v2\.0\.0/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it("renders the diff summary once the preview resolves", async () => {
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      // New: alpha unchanged, beta → gamma (1 added, 1 removed)
      entries: [entry("alpha"), entry("gamma")],
    });
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/entries added/i)).toBeTruthy();
    });
    expect(screen.getByText(/entries removed/i)).toBeTruthy();
    expect(screen.getByText(/preferred translation changed/i)).toBeTruthy();
    // Confirm button is enabled.
    expect(
      (
        screen.getByRole("button", {
          name: /update to v2\.0\.0/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(false);
  });

  it("renders the version transition in the header", async () => {
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [],
    });
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry({ latestVersion: "2.0.0" })}
        onClose={vi.fn()}
        isMobile={false}
      />
    );
    expect(screen.getByText("v1.0.0")).toBeTruthy();
    expect(screen.getByText("v2.0.0")).toBeTruthy();
  });

  it("renders an inline error and disables confirm when preview fetch fails", async () => {
    fetchAndValidatePresetMock.mockRejectedValue(
      new CatalogUnavailableError("offline")
    );
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/couldn't reach the catalog/i)).toBeTruthy();
    });
    expect(
      screen.getByText(/your existing installation is unchanged/i)
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: /update to v2\.0\.0/i,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it("calls installPreset on confirm and surfaces success toast + closes", async () => {
    const user = userEvent.setup();
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [entry("alpha"), entry("beta")],
    });
    installPresetMock.mockResolvedValue({
      ...makeInstalled({ installedVersion: "2.0.0" }),
      manifest: makeManifest({ version: "2.0.0" }),
    });
    const onClose = vi.fn();
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={onClose}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/entries added/i)).toBeTruthy();
    });

    await user.click(
      screen.getByRole("button", { name: /update to v2\.0\.0/i })
    );

    expect(installPresetMock).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(toastSuccessMock).toHaveBeenCalledWith(
        expect.stringContaining("Updated Test Preset to v2.0.0")
      );
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("on confirm failure: keeps dialog open, fires error toast, existing install untouched", async () => {
    const user = userEvent.setup();
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [],
    });
    installPresetMock.mockRejectedValue(
      new CatalogUnavailableError("network died")
    );
    const onClose = vi.fn();
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={onClose}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/entries added/i)).toBeTruthy();
    });

    await user.click(
      screen.getByRole("button", { name: /update to v2\.0\.0/i })
    );

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        expect.stringContaining("Couldn't reach the catalog")
      );
    });
    expect(onClose).not.toHaveBeenCalled();
    // Dialog still in the DOM (button back to idle label).
    await waitFor(() => {
      expect(
        (
          screen.getByRole("button", {
            name: /update to v2\.0\.0/i,
          }) as HTMLButtonElement
        ).disabled
      ).toBe(false);
    });
  });

  it("Cancel button invokes onClose without calling installPreset", async () => {
    const user = userEvent.setup();
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [],
    });
    const onClose = vi.fn();
    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={onClose}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/entries added/i)).toBeTruthy();
    });

    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
    expect(installPresetMock).not.toHaveBeenCalled();
  });

  it("mobile sheet uses full-height container class, desktop uses centered modal class", async () => {
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [],
    });

    const { unmount } = render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={true}
      />
    );
    const mobileDialog = screen.getByRole("dialog");
    expect(mobileDialog.className).toContain("h-[100dvh]");
    expect(mobileDialog.className).toContain("rounded-t-xl");
    unmount();

    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={false}
      />
    );
    const desktopDialog = screen.getByRole("dialog");
    expect(desktopDialog.className).toContain("top-1/2");
    expect(desktopDialog.className).toContain("left-1/2");
    expect(desktopDialog.className).not.toContain("h-[100dvh]");
  });

  it("blocks the in-flight confirm from being re-triggered", async () => {
    const user = userEvent.setup();
    fetchAndValidatePresetMock.mockResolvedValue({
      manifest: makeManifest(),
      glossaryFile: { schemaVersion: 1, entries: [] },
      entries: [],
    });
    let resolve!: (v: InstalledPreset) => void;
    installPresetMock.mockReturnValue(
      new Promise<InstalledPreset>((r) => {
        resolve = r;
      })
    );

    render(
      <UpdateDialog
        installed={makeInstalled()}
        catalogEntry={makeIndexEntry()}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/entries added/i)).toBeTruthy();
    });

    const updateBtn = screen.getByRole("button", {
      name: /update to v2\.0\.0/i,
    });
    await user.click(updateBtn);

    // Confirming state — button label changes to "Updating…", disabled.
    expect(screen.getByRole("button", { name: /updating…/i })).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: /updating…/i }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(installPresetMock).toHaveBeenCalledOnce();

    await act(async () => {
      resolve(makeInstalled({ installedVersion: "2.0.0" }));
      await Promise.resolve();
    });
  });
});
