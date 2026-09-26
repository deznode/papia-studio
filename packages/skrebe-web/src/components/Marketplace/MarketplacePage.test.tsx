// @vitest-environment jsdom
/**
 * MarketplacePage tests — covers spec-043 T-21 behaviour grafted onto the
 * existing page: read catalog URL from settings, pass it to useCatalog, and
 * show the "Custom catalog" indicator when the user has overridden the URL.
 *
 * We mock the network/Dexie boundaries (`useCatalog`, `useInstalledPresets`,
 * `useMarketplaceOnboarding`, `next/navigation`) and exercise the settings
 * hydration path through the real `settingsService` + fake-indexeddb.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { DEFAULT_CATALOG_URL } from "@papia/text-core";

const useCatalogMock = vi.fn();
vi.mock("@/hooks/useCatalog", () => ({
  useCatalog: (url?: string) => useCatalogMock(url),
}));

vi.mock("@/hooks/useInstalledPresets", () => ({
  useInstalledPresets: () => ({
    installed: [],
    byId: new Map(),
    isLoading: false,
  }),
}));

vi.mock("@/hooks/useMarketplaceOnboarding", () => ({
  useMarketplaceOnboarding: () => ({
    onboardedAt: 1, // already onboarded — skip the redirect
    isLoading: false,
  }),
}));

const routerReplaceMock = vi.fn();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/marketplace",
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/hooks/useIsMobile", () => ({
  useIsMobile: () => false,
}));

// AppHeader pulls UserMenu → useTheme/Clerk. Stub it so the test stays
// scoped to the page-level catalog-URL wiring (T-21) rather than re-testing
// the chrome.
vi.mock("@/components/AppHeader", () => ({
  AppHeader: ({
    title,
    actions,
  }: {
    title: string;
    icon?: React.ReactNode;
    actions?: React.ReactNode;
  }) => (
    <header data-testid="app-header">
      <h1>{title}</h1>
      <div>{actions}</div>
    </header>
  ),
}));

vi.mock("./RefreshButton", () => ({
  RefreshButton: () => <button>Refresh</button>,
}));

vi.mock("./PresetDetail", () => ({
  PresetDetail: () => null,
}));

import { db } from "@/lib/storage/db";
import { MarketplacePage } from "./MarketplacePage";

beforeEach(async () => {
  useCatalogMock.mockReset();
  routerReplaceMock.mockReset();
  await db.userPreferences.clear();
  // Default: empty but non-error catalog so the page renders the body.
  useCatalogMock.mockReturnValue({
    catalog: {
      schemaVersion: 1,
      generatedAt: "2026-05-19T00:00:00Z",
      domains: [],
      presets: [],
    },
    isLoading: false,
    isStale: false,
    error: null,
    refetch: vi.fn(),
  });
});

afterEach(async () => {
  cleanup();
  await db.userPreferences.clear();
});

describe("<MarketplacePage /> — T-21 catalog URL wiring", () => {
  it("passes DEFAULT_CATALOG_URL to useCatalog when nothing is stored", async () => {
    render(<MarketplacePage />);
    // The first render fires the hook with the default before settings load.
    await waitFor(() => {
      expect(useCatalogMock).toHaveBeenCalledWith(DEFAULT_CATALOG_URL);
    });
  });

  it("passes the stored custom URL to useCatalog after hydration", async () => {
    await db.userPreferences.put({
      key: "catalogUrl",
      value: "https://example.com/fork/index.json",
      updatedAt: Date.now(),
    });

    render(<MarketplacePage />);
    await waitFor(() => {
      expect(useCatalogMock).toHaveBeenCalledWith(
        "https://example.com/fork/index.json"
      );
    });
  });

  it("does NOT show the Custom catalog indicator with the default URL", async () => {
    const { queryByText } = render(<MarketplacePage />);
    // Wait a tick for the settings hydration effect to settle.
    await new Promise((r) => setTimeout(r, 0));
    expect(queryByText(/custom catalog/i)).toBeNull();
  });

  it("shows the Custom catalog indicator when settings hold an override", async () => {
    await db.userPreferences.put({
      key: "catalogUrl",
      value: "https://example.com/fork/index.json",
      updatedAt: Date.now(),
    });

    const { findByText } = render(<MarketplacePage />);
    const indicator = await findByText(/custom catalog/i);
    expect(indicator).toBeTruthy();
  });
});
