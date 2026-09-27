// @vitest-environment jsdom
/**
 * InstallButton tests — verify state transitions, toast surfaces, and the
 * in-flight registry that survives unmount/remount (spec-043 T-15).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CatalogUnavailableError,
  type IndexEntry,
  type InstalledPreset,
  type PresetManifest,
} from "@papia/text-core";

const installPresetMock = vi.fn();
const uninstallMock = vi.fn();

vi.mock("@/services/installFlow", async () => {
  const actual = await vi.importActual<typeof import("@/services/installFlow")>(
    "@/services/installFlow"
  );
  return {
    ...actual,
    installPreset: (...args: unknown[]) => installPresetMock(...args),
  };
});

vi.mock("@/lib/storage/installed-presets", () => ({
  InstalledPresetService: {
    uninstall: (...args: unknown[]) => uninstallMock(...args),
  },
}));

const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();
const toastInfoMock = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
    info: (...args: unknown[]) => toastInfoMock(...args),
  },
}));

import { InstallButton, __resetInstallRegistryForTest } from "./InstallButton";
import { renderIntl } from "@/test/intl";

function makeIndexEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: "test-preset",
    name: "Test Preset",
    description: "Test description",
    domain: "general",
    latestVersion: "1.0.0",
    entryCount: 2,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [{ name: "Author" }],
    alupecValidated: true,
    featured: false,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeInstalled(
  overrides: Partial<InstalledPreset> = {}
): InstalledPreset {
  const manifest: PresetManifest = {
    schemaVersion: 1,
    id: "test-preset",
    name: "Test Preset",
    description: "Test description",
    domain: "general",
    version: "1.0.0",
    license: "MIT",
    entryCount: 2,
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [{ name: "Author" }],
    sources: [],
    createdAt: "2026-05-19",
    updatedAt: "2026-05-19",
  };
  return {
    id: "test-preset",
    manifest,
    entries: [],
    installedAt: 0,
    installedVersion: "1.0.0",
    ...overrides,
  };
}

describe("InstallButton", () => {
  beforeEach(() => {
    __resetInstallRegistryForTest();
    installPresetMock.mockReset();
    uninstallMock.mockReset();
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
    toastInfoMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders 'Install' for a not-installed preset", () => {
    renderIntl(<InstallButton entry={makeIndexEntry()} />);
    expect(screen.getByRole("button", { name: /^install$/i })).toBeTruthy();
  });

  it("renders 'Installed (vX.Y.Z)' for an installed preset at current version", () => {
    renderIntl(
      <InstallButton entry={makeIndexEntry()} installed={makeInstalled()} />
    );
    expect(
      screen.getByRole("button", { name: /installed \(v1\.0\.0\)/i })
    ).toBeTruthy();
  });

  it("renders 'Update to vX.Y.Z' when installed version is older", () => {
    renderIntl(
      <InstallButton
        entry={makeIndexEntry({ latestVersion: "2.0.0" })}
        installed={makeInstalled({ installedVersion: "1.0.0" })}
      />
    );
    expect(
      screen.getByRole("button", { name: /update to v2\.0\.0/i })
    ).toBeTruthy();
  });

  it("calls installPreset on click and surfaces success toast", async () => {
    const user = userEvent.setup();
    installPresetMock.mockResolvedValue(makeInstalled());
    renderIntl(<InstallButton entry={makeIndexEntry()} />);

    await user.click(screen.getByRole("button", { name: /install/i }));

    expect(installPresetMock).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(toastSuccessMock).toHaveBeenCalledWith(
        expect.stringContaining("Installed Test Preset")
      );
    });
  });

  it("shows a 'Installing…' spinner while in flight", async () => {
    const user = userEvent.setup();
    let resolve!: (v: InstalledPreset) => void;
    installPresetMock.mockReturnValue(
      new Promise<InstalledPreset>((r) => {
        resolve = r;
      })
    );

    renderIntl(<InstallButton entry={makeIndexEntry()} />);
    await user.click(screen.getByRole("button", { name: /install/i }));

    expect(screen.getByRole("button", { name: /installing…/i })).toBeTruthy();
    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(
      true
    );

    await act(async () => {
      resolve(makeInstalled());
      await Promise.resolve();
    });
  });

  it("translates a network error into a friendly toast", async () => {
    const user = userEvent.setup();
    installPresetMock.mockRejectedValue(
      new CatalogUnavailableError("network down")
    );

    renderIntl(<InstallButton entry={makeIndexEntry()} />);
    await user.click(screen.getByRole("button", { name: /install/i }));

    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledWith(
        expect.stringContaining("Couldn't reach the catalog")
      );
    });
  });

  it("opens the uninstall dialog when an installed preset is clicked", async () => {
    const user = userEvent.setup();
    renderIntl(
      <InstallButton entry={makeIndexEntry()} installed={makeInstalled()} />
    );

    await user.click(
      screen.getByRole("button", { name: /installed \(v1\.0\.0\)/i })
    );

    expect(
      screen.getByRole("dialog", { name: /uninstall test preset/i })
    ).toBeTruthy();
    expect(
      screen.getByText(/your personal glossary entries will not be affected/i)
    ).toBeTruthy();
  });

  it("runs install (not uninstall prompt) when an update is available", async () => {
    const user = userEvent.setup();
    installPresetMock.mockResolvedValue(
      makeInstalled({ installedVersion: "2.0.0" })
    );
    renderIntl(
      <InstallButton
        entry={makeIndexEntry({ latestVersion: "2.0.0" })}
        installed={makeInstalled({ installedVersion: "1.0.0" })}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /update to v2\.0\.0/i })
    );

    expect(installPresetMock).toHaveBeenCalledOnce();
  });

  it("survives unmount/remount of a sibling instance via the registry", async () => {
    const user = userEvent.setup();
    let resolve!: (v: InstalledPreset) => void;
    installPresetMock.mockReturnValue(
      new Promise<InstalledPreset>((r) => {
        resolve = r;
      })
    );

    const { unmount } = renderIntl(<InstallButton entry={makeIndexEntry()} />);
    await user.click(screen.getByRole("button", { name: /install/i }));
    expect(screen.getByRole("button", { name: /installing…/i })).toBeTruthy();

    // Unmount and remount — registry should keep the in-flight state.
    unmount();
    renderIntl(<InstallButton entry={makeIndexEntry()} />);
    expect(screen.getByRole("button", { name: /installing…/i })).toBeTruthy();

    await act(async () => {
      resolve(makeInstalled());
      await Promise.resolve();
    });
  });
});

describe("UninstallDialog (via InstallButton)", () => {
  beforeEach(() => {
    __resetInstallRegistryForTest();
    uninstallMock.mockReset();
    toastSuccessMock.mockReset();
    toastErrorMock.mockReset();
    toastInfoMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("calls InstalledPresetService.uninstall on confirm", async () => {
    const user = userEvent.setup();
    uninstallMock.mockResolvedValue(true);
    renderIntl(
      <InstallButton entry={makeIndexEntry()} installed={makeInstalled()} />
    );

    await user.click(
      screen.getByRole("button", { name: /installed \(v1\.0\.0\)/i })
    );
    await user.click(screen.getByRole("button", { name: /^uninstall$/i }));

    expect(uninstallMock).toHaveBeenCalledWith("test-preset");
    await waitFor(() => {
      expect(toastSuccessMock).toHaveBeenCalledWith(
        expect.stringContaining("Uninstalled Test Preset")
      );
    });
  });

  it("dismisses on cancel without calling uninstall", async () => {
    const user = userEvent.setup();
    renderIntl(
      <InstallButton entry={makeIndexEntry()} installed={makeInstalled()} />
    );

    await user.click(
      screen.getByRole("button", { name: /installed \(v1\.0\.0\)/i })
    );
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(uninstallMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
