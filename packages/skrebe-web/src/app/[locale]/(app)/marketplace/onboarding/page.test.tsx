// @vitest-environment jsdom
/**
 * Marketplace onboarding tests — verify domain picking, featured-install
 * orchestration, success-screen content, and `marketplaceOnboardedAt`
 * persistence (spec-043 T-20).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import userEvent from "@testing-library/user-event";
import type {
  CatalogIndex,
  IndexEntry,
  InstalledPreset,
} from "@papia/text-core";

// Router mock — capture replace/push so we can assert navigation intent.
const replaceMock = vi.fn();
const pushMock = vi.fn();
// Spreads the real module: next-intl's `Link` imports `redirect` from here,
// so a mock that defines only the three hooks this test drives now breaks any
// component rendering a locale-aware link.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: replaceMock, push: pushMock }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/marketplace/onboarding",
}));

// useCatalog mock — drives catalog state per test. Forwards args so tests
// can assert the URL the onboarding page hands to useCatalog (regression
// guard for the bug where it ignored the custom catalog URL setting).
const useCatalogMock = vi.fn();
vi.mock("@/hooks/useCatalog", () => ({
  useCatalog: (...args: unknown[]) => useCatalogMock(...args),
}));

// useIsMobile mock — desktop by default.
vi.mock("@/hooks/useIsMobile", () => ({
  useIsMobile: () => false,
}));

// AppHeader pulls in UserMenu → Clerk's useUser, which requires a real
// <ClerkProvider> in tests. Stub it to keep this suite focused on onboarding.
vi.mock("@/components/AppHeader", () => ({
  AppHeader: () => <header />,
}));

// installFlow mock — record install calls + control resolution per test.
const installPresetMock = vi.fn();
vi.mock("@/services/installFlow", () => ({
  installPreset: (...args: unknown[]) => installPresetMock(...args),
}));

// settingsService mock — record onboarding writes.
const setMarketplaceOnboardedAtMock = vi.fn();
const getCatalogUrlMock = vi.fn();
vi.mock("@/services/settingsService", () => ({
  settingsService: {
    setMarketplaceOnboardedAt: (...args: unknown[]) =>
      setMarketplaceOnboardedAtMock(...args),
    getMarketplaceOnboardedAt: vi.fn().mockResolvedValue(null),
    getCatalogUrl: (...args: unknown[]) => getCatalogUrlMock(...args),
  },
}));

import MarketplaceOnboardingPage from "./page";

function makeEntry(overrides: Partial<IndexEntry> = {}): IndexEntry {
  return {
    id: "preset-1",
    name: "Preset 1",
    description: "desc",
    domain: "health",
    latestVersion: "1.0.0",
    entryCount: 5,
    dialects: ["santiago"],
    sourceLanguage: "en",
    targetLanguage: "kea",
    authors: [{ name: "A" }],
    alupecValidated: true,
    featured: true,
    tags: [],
    manifestUrl: "https://example.test/manifest.json",
    glossaryUrl: "https://example.test/glossary.json",
    updatedAt: "2026-05-19",
    ...overrides,
  };
}

function makeCatalog(presets: IndexEntry[], domains: string[]): CatalogIndex {
  return {
    schemaVersion: 1,
    generatedAt: "2026-05-19T00:00:00Z",
    catalogName: "papia-presets",
    catalogVersion: "1.0.0",
    domains,
    presets,
  };
}

function makeInstalled(name: string): InstalledPreset {
  return {
    id: "preset-1",
    manifest: {
      schemaVersion: 1,
      id: "preset-1",
      name,
      description: "d",
      domain: "health",
      version: "1.0.0",
      license: "MIT",
      entryCount: 5,
      sourceLanguage: "en",
      targetLanguage: "kea",
      authors: [{ name: "A" }],
      sources: [],
      createdAt: "2026-05-19",
      updatedAt: "2026-05-19",
    },
    entries: [],
    installedAt: Date.now(),
    installedVersion: "1.0.0",
  };
}

describe("MarketplaceOnboardingPage", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    pushMock.mockReset();
    useCatalogMock.mockReset();
    installPresetMock.mockReset();
    setMarketplaceOnboardedAtMock.mockReset();
    setMarketplaceOnboardedAtMock.mockResolvedValue(undefined);
    getCatalogUrlMock.mockReset();
    // Default: no custom catalog URL configured. Individual tests can
    // override via `getCatalogUrlMock.mockResolvedValue("...")`.
    getCatalogUrlMock.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows a loading state while the catalog is fetching", () => {
    useCatalogMock.mockReturnValue({
      catalog: null,
      isLoading: true,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    renderIntl(<MarketplaceOnboardingPage />);
    expect(screen.getByText(/Loading catalog/i)).toBeTruthy();
  });

  it("renders multi-select domain chips from the catalog", () => {
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog(
        [makeEntry({ id: "p1", domain: "health" })],
        ["health", "education", "tech"]
      ),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    renderIntl(<MarketplaceOnboardingPage />);
    expect(screen.getByRole("checkbox", { name: /health/i })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /education/i })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /tech/i })).toBeTruthy();
  });

  it("Skip stamps marketplaceOnboardedAt and replaces to /marketplace", async () => {
    const user = userEvent.setup();
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog([makeEntry()], ["health"]),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    renderIntl(<MarketplaceOnboardingPage />);

    await user.click(screen.getByRole("button", { name: /^skip$/i }));

    await waitFor(() => {
      expect(setMarketplaceOnboardedAtMock).toHaveBeenCalledOnce();
    });
    const arg = setMarketplaceOnboardedAtMock.mock.calls[0]?.[0];
    expect(typeof arg).toBe("number");
    expect(replaceMock).toHaveBeenCalledWith("/marketplace");
  });

  it("Continue installs the featured preset for each selected domain", async () => {
    const user = userEvent.setup();
    const healthFeatured = makeEntry({
      id: "health-featured",
      domain: "health",
      featured: true,
      name: "Health Basics",
    });
    const healthExtra = makeEntry({
      id: "health-extra",
      domain: "health",
      featured: false,
    });
    const techFeatured = makeEntry({
      id: "tech-featured",
      domain: "tech",
      featured: true,
      name: "Tech Terms",
    });
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog(
        [healthFeatured, healthExtra, techFeatured],
        ["health", "tech"]
      ),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    installPresetMock.mockImplementation(async (entry: IndexEntry) =>
      makeInstalled(entry.name)
    );

    renderIntl(<MarketplaceOnboardingPage />);

    await user.click(screen.getByRole("checkbox", { name: /health/i }));
    await user.click(screen.getByRole("checkbox", { name: /tech/i }));
    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(installPresetMock).toHaveBeenCalledTimes(2);
    });
    const installedIds = installPresetMock.mock.calls.map(
      (c) => (c[0] as IndexEntry).id
    );
    expect(installedIds).toContain("health-featured");
    expect(installedIds).toContain("tech-featured");
    // Stamp the timestamp regardless of install outcome.
    await waitFor(() => {
      expect(setMarketplaceOnboardedAtMock).toHaveBeenCalledOnce();
    });
  });

  it("success screen lists 'X more <domain> presets available' with deep-link", async () => {
    const user = userEvent.setup();
    const healthFeatured = makeEntry({
      id: "health-featured",
      domain: "health",
      featured: true,
      name: "Health Basics",
    });
    const healthExtra1 = makeEntry({
      id: "health-extra-1",
      domain: "health",
      featured: false,
    });
    const healthExtra2 = makeEntry({
      id: "health-extra-2",
      domain: "health",
      featured: false,
    });
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog(
        [healthFeatured, healthExtra1, healthExtra2],
        ["health"]
      ),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    installPresetMock.mockResolvedValue(makeInstalled("Health Basics"));

    renderIntl(<MarketplaceOnboardingPage />);
    await user.click(screen.getByRole("checkbox", { name: /health/i }));
    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(screen.getByText(/2 more health presets available/i)).toBeTruthy();
    });
    const link = screen.getByRole("link", { name: /browse marketplace/i });
    expect(link.getAttribute("href")).toBe("/marketplace?domain=health");
  });

  it("flags selected domain with no featured preset", async () => {
    const user = userEvent.setup();
    const techExtra = makeEntry({
      id: "tech-extra",
      domain: "tech",
      featured: false,
    });
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog([techExtra], ["tech"]),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });

    renderIntl(<MarketplaceOnboardingPage />);
    await user.click(screen.getByRole("checkbox", { name: /tech/i }));
    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(screen.getByText(/No featured preset for tech yet/i)).toBeTruthy();
    });
    expect(installPresetMock).not.toHaveBeenCalled();
    // Still stamps the timestamp — onboarding is "done" either way.
    await waitFor(() => {
      expect(setMarketplaceOnboardedAtMock).toHaveBeenCalledOnce();
    });
  });

  it("passes the user's custom catalog URL to useCatalog (regression: spec-043 FR-001)", async () => {
    const customUrl = "http://localhost:8765/tmp-local-index.json";
    getCatalogUrlMock.mockResolvedValue(customUrl);
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog([makeEntry()], ["health"]),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });

    renderIntl(<MarketplaceOnboardingPage />);

    // First render uses the `??` fallback because the async getCatalogUrl
    // hasn't resolved yet; once it resolves, useCatalog is re-invoked with
    // the custom URL. Wait for that second call.
    await waitFor(() => {
      const urls = useCatalogMock.mock.calls.map((c) => c[0] as string);
      expect(urls).toContain(customUrl);
    });
  });

  it("Continue with no selection behaves like Skip", async () => {
    const user = userEvent.setup();
    useCatalogMock.mockReturnValue({
      catalog: makeCatalog([makeEntry()], ["health"]),
      isLoading: false,
      isStale: false,
      error: null,
      refetch: vi.fn(),
    });
    renderIntl(<MarketplaceOnboardingPage />);

    await user.click(screen.getByRole("button", { name: /^continue$/i }));

    await waitFor(() => {
      expect(setMarketplaceOnboardedAtMock).toHaveBeenCalledOnce();
    });
    expect(installPresetMock).not.toHaveBeenCalled();
    expect(replaceMock).toHaveBeenCalledWith("/marketplace");
  });
});
