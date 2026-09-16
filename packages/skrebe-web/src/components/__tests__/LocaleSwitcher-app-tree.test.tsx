// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import {
  APP_CLIENT_NAMESPACES,
  APP_NAMESPACES,
  pickNamespaces,
} from "@/i18n/client-namespaces";
import { CATALOGS } from "@/test/intl";

/**
 * Spec 070 T-01 — the regression this design actually risks.
 *
 * `LocaleSwitcher` renders in `AppHeader` and `Sidebar`, i.e. inside the
 * `(app)` tree — whose own namespace list (`APP_NAMESPACES`) is *empty* in
 * Wave 0. It reads `localeSwitcher`, which is supplied only because
 * `APP_CLIENT_NAMESPACES` unions the shared set in.
 *
 * That union is easy to lose. `use-intl`'s provider replaces messages rather
 * than merging with the parent's, so dropping the shared set here would not
 * fall back to the outer catalog — it would throw on the header of every app
 * page. The other test in this suite asserts the list contains the namespace;
 * this one renders the real component through the real provider with *only*
 * what `(app)/layout.tsx` supplies, which is the thing that has to work.
 */
describe("LocaleSwitcher inside the (app) tree", () => {
  function renderInAppTree(locale: "en" | "kea") {
    // Exactly what (app)/layout.tsx passes — not the full catalog.
    const messages = pickNamespaces(CATALOGS[locale], APP_CLIENT_NAMESPACES);
    return render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <LocaleSwitcher />
      </NextIntlClientProvider>
    );
  }

  it("does not get localeSwitcher from an app-tree namespace", () => {
    // This used to assert `APP_NAMESPACES` was empty — true in Wave 0, and the
    // cheapest way to prove the switcher could only be resolving through the
    // shared union. Wave 2a fills that list by design, so the premise expired;
    // what it was actually protecting did not.
    //
    // The durable form: the switcher must never be able to resolve from the
    // app tree's own namespaces, whatever else lands in them. If someone adds
    // `localeSwitcher` to APP_NAMESPACES, the render test above would keep
    // passing while silently proving nothing.
    expect(APP_NAMESPACES as readonly string[]).not.toContain("localeSwitcher");
  });

  it("renders with only the app tree's messages", () => {
    expect(() => renderInAppTree("en")).not.toThrow();
  });

  it("renders its label from the catalog under kea", () => {
    renderInAppTree("kea");
    const label = CATALOGS.kea.localeSwitcher.label;
    expect(screen.getByLabelText(label)).toBeTruthy();
  });
});
