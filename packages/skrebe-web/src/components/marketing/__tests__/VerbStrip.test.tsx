// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { screen, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { VerbStrip } from "../VerbStrip";

afterEach(cleanup);

describe("VerbStrip", () => {
  it("names the three verbs the studio is built around", () => {
    renderIntl(<VerbStrip />);
    for (const eyebrow of ["PAPIA", "SKREBE", "DICTIONARY"]) {
      expect(screen.getByText(eyebrow)).toBeTruthy();
    }
  });

  it("does not promise working speech-to-text", () => {
    // The strip carried "The model runs offline" — the same claim the tool
    // card made beside a CTA into a route that 404s in the cloud and needs a
    // local Python server otherwise (launch-readiness `P0-2`). Removing the
    // CTA while leaving the sentence one section down still misleads.
    const { container } = renderIntl(<VerbStrip />);
    expect(container.textContent).not.toMatch(/runs offline/i);
  });
});
