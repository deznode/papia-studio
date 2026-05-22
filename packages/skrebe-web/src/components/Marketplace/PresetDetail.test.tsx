// @vitest-environment jsdom
/**
 * PresetDetail author-handle rendering tests.
 *
 * Regression guard for the bug where `@deznode` (with leading `@`) caused
 * doubled-up handles in the display string (`(@@deznode)`) and broken
 * GitHub URLs (`https://github.com/@deznode`). The schema accepts both
 * `@deznode` and `deznode` shapes (`^@?[a-zA-Z0-9-]+$`), so the UI must
 * normalize to a bare handle before rendering.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { IndexEntry, PresetAuthor } from "@papia/text-core";

// useBodyScrollLock touches document.body — stub so test setup is trivial.
vi.mock("@/hooks/useBodyScrollLock", () => ({
  useBodyScrollLock: vi.fn(),
}));

// InstallButton has module-scoped registry side effects we don't care about
// for this test; render a placeholder.
vi.mock("./InstallButton", () => ({
  InstallButton: () => <button>Install</button>,
}));

// Manifest + glossary fetch failure is non-fatal for author rendering — the
// component still renders everything from `entry`. Mock global fetch to reject
// so the effects resolve quickly without a network roundtrip.
beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline test"));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

import { PresetDetail } from "./PresetDetail";

function makeEntry(authors: PresetAuthor[]): IndexEntry {
  return {
    id: "preset-1",
    name: "Preset 1",
    description: "desc",
    domain: "tech",
    latestVersion: "1.0.0",
    entryCount: 5,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors,
    alupecValidated: true,
    featured: false,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
  };
}

describe("PresetDetail author handle normalization", () => {
  it("renders an @-prefixed github handle without doubling the @ in display or URL", async () => {
    render(
      <PresetDetail
        open
        entry={makeEntry([{ name: "Papia Studio", github: "@deznode" }])}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    const link = await waitFor(() =>
      screen.getByRole("link", { name: /papia studio/i })
    );
    expect(link.getAttribute("href")).toBe("https://github.com/deznode");
    // Display label includes "(@deznode)" with a SINGLE @, not "(@@deznode)".
    expect(link.textContent).toContain("(@deznode)");
    expect(link.textContent).not.toContain("(@@");
  });

  it("renders a bare github handle (no @) with a single @ in display and the right URL", async () => {
    render(
      <PresetDetail
        open
        entry={makeEntry([{ name: "Papia Studio", github: "deznode" }])}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    const link = await waitFor(() =>
      screen.getByRole("link", { name: /papia studio/i })
    );
    expect(link.getAttribute("href")).toBe("https://github.com/deznode");
    expect(link.textContent).toContain("(@deznode)");
  });

  it("renders an author without a github handle as plain text (no link)", async () => {
    render(
      <PresetDetail
        open
        entry={makeEntry([{ name: "Anonymous Contributor" }])}
        onClose={vi.fn()}
        isMobile={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/anonymous contributor/i)).toBeTruthy();
    });
    expect(screen.queryByRole("link", { name: /anonymous/i })).toBeNull();
  });
});
