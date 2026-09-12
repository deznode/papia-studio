// @vitest-environment jsdom
/**
 * Spec 070 extraction gap — the desktop "Check my Kriolu" button.
 *
 * `header.checkMyKriolu` exists in both catalogs and is resolved by the mobile
 * OverflowMenu (`Header.tsx:277`). The desktop button hard-codes the English
 * literal instead, so the same action reads Kriolu at phone width and English
 * on a laptop. Within that one button the in-flight state already resolves
 * `header.checking`, so one state was translated and the other was not.
 *
 * Parity cannot see this: the key exists and has a value in both catalogs.
 */
import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { renderIntl, CATALOGS } from "@/test/intl";
import type { DocumentBundle } from "@papia/text-core";
import { Header } from "../Header";

// Desktop-shaped matchMedia, mirroring the component's own suite: jsdom does
// not implement it, and without the stub the Header renders its mobile tree —
// which is the branch that already passes, so the test would be vacuous.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const t = createTranslator({
  locale: "kea",
  messages: CATALOGS.kea,
  namespace: "header",
});

function makeBundle(): DocumentBundle {
  const now = new Date().toISOString();
  return {
    version: "0.3",
    meta: {
      id: "test-id",
      title: "Test doc",
      createdAt: now,
      updatedAt: now,
      dialect_preference: "general",
      fileExtension: "md",
      targetLanguage: "kea",
    },
    reviewLog: [],
    versions: [],
  } as unknown as DocumentBundle;
}

const minimalProps = {
  bundle: makeBundle(),
  onTitleChange: () => {},
  onSave: () => {},
  onExport: () => {},
  variant: "Sotavento" as const,
  onVariantChange: () => {},
  saveStatus: "idle" as const,
};

describe("Header — the desktop check button reads the catalog", () => {
  it("renders the Kriolu label, not the English literal", () => {
    const { container } = renderIntl(
      <Header {...minimalProps} onRunChecks={() => {}} isChecking={false} />,
      "kea"
    );
    expect(container.textContent).toContain(t("checkMyKriolu"));
    expect(container.textContent).not.toContain("Check my Kriolu");
  });

  it("still resolves the in-flight label from the catalog", () => {
    renderIntl(
      <Header {...minimalProps} onRunChecks={() => {}} isChecking={true} />,
      "kea"
    );
    expect(screen.getByText(t("checking"))).toBeTruthy();
  });
});
