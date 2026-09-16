// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { HtmlLangSync } from "@/components/HtmlLangSync";
import { HTML_LANG } from "@/i18n/routing";

/**
 * Spec 070 T-01 — `HtmlLangSync` takes `locale` as a prop.
 *
 * It used to call `useLocale()`. Once the intl provider moved down into the
 * route groups, this component — which renders in `[locale]/layout.tsx`, above
 * both groups — had nothing above it to read from, and `useLocale()` resolves
 * through `use-intl`'s `useIntlContext()`, which **throws** rather than
 * degrading:
 *
 *     'No intl context found. Have you configured the provider?'
 *     — use-intl@4.13.7 dist/esm/development/react.js:61
 *
 * The first test below is the one that matters: it renders with no provider at
 * all, which is exactly the production arrangement, and would have failed
 * before the prop was introduced.
 */

beforeEach(() => {
  document.documentElement.lang = "en";
});

describe("HtmlLangSync", () => {
  it("renders without any intl provider above it", () => {
    // Deliberately NOT wrapped in IntlHarness — this mirrors its real position
    // in [locale]/layout.tsx, which is above both group providers.
    expect(() => render(<HtmlLangSync locale="en" />)).not.toThrow();
  });

  it("writes the BCP-47 tag for the active locale", () => {
    render(<HtmlLangSync locale="kea" />);
    expect(document.documentElement.lang).toBe(HTML_LANG.kea);
  });

  it("updates lang when the locale changes, as on a client-side switch", () => {
    // The path LocaleSwitcher takes: the [locale] segment changes, the layout
    // re-renders with a new prop, and <html lang> has to follow. The root
    // layout cannot do this — it never re-renders — which is why the component
    // exists at all.
    const { rerender } = render(<HtmlLangSync locale="en" />);
    expect(document.documentElement.lang).toBe(HTML_LANG.en);

    rerender(<HtmlLangSync locale="kea" />);
    expect(document.documentElement.lang).toBe(HTML_LANG.kea);

    rerender(<HtmlLangSync locale="en" />);
    expect(document.documentElement.lang).toBe(HTML_LANG.en);
  });

  it("leaves a correct lang alone", () => {
    document.documentElement.lang = HTML_LANG.kea;
    render(<HtmlLangSync locale="kea" />);
    expect(document.documentElement.lang).toBe(HTML_LANG.kea);
  });

  it("renders nothing", () => {
    const { container } = render(<HtmlLangSync locale="en" />);
    expect(container.innerHTML).toBe("");
  });
});
