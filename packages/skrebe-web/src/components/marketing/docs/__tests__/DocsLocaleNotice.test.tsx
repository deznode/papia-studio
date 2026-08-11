// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import { DocsLocaleNotice } from "../DocsLocaleNotice";
import en from "../../../../../messages/en.json";
import kea from "../../../../../messages/kea.json";

/**
 * The notice is an async server component, so it is invoked directly and its
 * returned element rendered — `render(<DocsLocaleNotice />)` would hand React a
 * promise.
 */
const locale = vi.hoisted(() => ({ current: "kea" as "en" | "kea" }));

/**
 * Values are `unknown` rather than `string`: the catalogs are not uniformly
 * flat — `hero.headingLines` is an array.
 */
const CATALOGS: Record<
  "en" | "kea",
  Record<string, Record<string, unknown>>
> = {
  en,
  kea,
};

vi.mock("next-intl/server", () => ({
  getLocale: async () => locale.current,
  getTranslations: async (namespace: string) => {
    const catalog = CATALOGS[locale.current];
    return (key: string) => String(catalog[namespace]![key]);
  },
}));

afterEach(cleanup);

async function renderNotice(activeLocale: "en" | "kea") {
  locale.current = activeLocale;
  const el = await DocsLocaleNotice({
    quadrant: "tutorial",
    slug: "try-skrebe-in-60-seconds",
  });
  return render(el);
}

describe("DocsLocaleNotice", () => {
  it("renders nothing on the default locale", async () => {
    const { container } = await renderNotice("en");
    // An English reader is not in a fallback — there is nothing to explain.
    expect(container.innerHTML).toBe("");
  });

  it("tells a Kriolu reader the article is still English", async () => {
    await renderNotice("kea");
    expect(screen.getByText("Inda ka sta na Kriolu")).toBeTruthy();
  });

  it("links to the unprefixed English URL, not a redirect to it", async () => {
    await renderNotice("kea");
    const link = screen.getByRole("link", { name: "Le-l na ingles" });

    // The regression this exists to catch: next-intl's `Link` with
    // `locale="en"` emits `/en/docs/...`, which under `localePrefix:
    // "as-needed"` 307s to the bare path — a redirect hop on the way to the
    // article, and not the English URL the FR-007 criterion asks for.
    expect(link.getAttribute("href")).toBe(
      "/docs/tutorial/try-skrebe-in-60-seconds"
    );
    expect(link.getAttribute("href")).not.toContain("/en/");
    expect(link.getAttribute("hreflang")).toBe("en");
  });

  it("composes the note Callout rather than a new visual", async () => {
    const { container } = await renderNotice("kea");
    const aside = container.querySelector("aside");
    expect(aside).toBeTruthy();
    // `type="note"` uses `border-l-border-muted`, so the UX-020 constraint (no
    // fifth raw `--primary` node) holds by construction.
    expect(aside?.className).toContain("border-l-border-muted");
    expect(aside?.className).not.toContain("border-l-primary");
  });
});
