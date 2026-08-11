// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { REPO_URL } from "@/lib/docs/links";
import PrivacyPage from "./page";

afterEach(cleanup);

describe("PrivacyPage", () => {
  it("renders privacy policy headings and security posture", () => {
    renderIntl(<PrivacyPage />);
    expect(screen.getByText("Privacy & Security Posture")).toBeTruthy();
    expect(screen.getByText("Security & Governance")).toBeTruthy();
  });

  it("highlights core principles: Local-First, BYOK, No Content Analytics", () => {
    renderIntl(<PrivacyPage />);
    expect(screen.getByText("Local-First Storage")).toBeTruthy();
    expect(screen.getByText("BYOK (Bring Your Own Key)")).toBeTruthy();
    expect(screen.getByText("No Content Analytics")).toBeTruthy();
  });

  it("includes all detailed policy sections", () => {
    renderIntl(<PrivacyPage />);
    expect(screen.getByText("1. Local Storage Architecture")).toBeTruthy();
    expect(screen.getByText("2. AI Model Provider Connections")).toBeTruthy();
    expect(screen.getByText("3. API Key Storage")).toBeTruthy();
    expect(screen.getByText("4. Account & Authentication")).toBeTruthy();
    expect(screen.getByText("5. Data Control & Right to Erasure")).toBeTruthy();
    expect(screen.getByText("6. Open Source Transparency")).toBeTruthy();
  });

  // Guards the two blockers from the 2026-08-02 review: the page previously
  // claimed AI requests bypassed our servers and that keys were "encrypted".
  // Both were false. These assertions fail if that copy ever comes back.
  it("does not make unbacked claims about request routing or key encryption", () => {
    const { container } = renderIntl(<PrivacyPage />);
    const prose = container.textContent ?? "";
    // Only the affirmative claim is forbidden — "not encrypted at rest" is the
    // accurate disclosure and must keep passing.
    expect(prose).not.toMatch(
      /local encrypted state|keys? (?:are|is) encrypted/i
    );
    expect(prose).not.toMatch(/man-in-the-middle/i);
    expect(prose).not.toMatch(/directly to the chosen provider/i);
    // The accurate disclosures must be present.
    expect(prose).toMatch(/not encrypted at rest/i);
    expect(prose).toMatch(/never persisted on our servers/i);
  });

  it("links back to main studio and open source repository", () => {
    renderIntl(<PrivacyPage />);
    const backLink = screen.getByRole("link", {
      name: /← Back to Papia Studio/i,
    });
    expect(backLink.getAttribute("href")).toBe("/");

    const githubLink = screen.getByRole("link", { name: /GitHub/i });
    expect(githubLink.getAttribute("href")).toBe(REPO_URL);
  });
});
