// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import PrivacyPage from "./page";

afterEach(cleanup);

describe("PrivacyPage", () => {
  it("renders privacy policy headings and security posture", () => {
    render(<PrivacyPage />);
    expect(screen.getByText("Privacy & Security Posture")).toBeTruthy();
    expect(screen.getByText("Security & Governance")).toBeTruthy();
  });

  it("highlights core principles: Local-First, BYOK, Zero Telemetry", () => {
    render(<PrivacyPage />);
    expect(screen.getByText("Local-First Storage")).toBeTruthy();
    expect(screen.getByText("BYOK (Bring Your Own Key)")).toBeTruthy();
    expect(screen.getByText("Zero Usage Telemetry")).toBeTruthy();
  });

  it("includes all detailed policy sections", () => {
    render(<PrivacyPage />);
    expect(screen.getByText("1. Local Storage Architecture")).toBeTruthy();
    expect(screen.getByText("2. AI Model Provider Connections")).toBeTruthy();
    expect(screen.getByText("3. Account & Authentication")).toBeTruthy();
    expect(screen.getByText("4. Data Control & Right to Erasure")).toBeTruthy();
    expect(screen.getByText("5. Open Source Transparency")).toBeTruthy();
  });

  it("links back to main studio and open source repository", () => {
    render(<PrivacyPage />);
    const backLink = screen.getByRole("link", {
      name: /← Back to Papia Studio/i,
    });
    expect(backLink.getAttribute("href")).toBe("/");

    const githubLink = screen.getByRole("link", { name: /GitHub/i });
    expect(githubLink.getAttribute("href")).toBe(
      "https://github.com/deznode/papia-studio"
    );
  });
});
