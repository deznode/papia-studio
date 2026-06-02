import { describe, expect, it } from "vitest";

import { getBundleMode, isMonolingualBundle } from "./mode.js";
import type { DocumentBundle } from "./types.js";

function makeBundle(
  partial: Partial<Pick<DocumentBundle, "mode" | "source">>
): Pick<DocumentBundle, "mode" | "source"> {
  return partial;
}

describe("getBundleMode", () => {
  it('honors explicit mode: "monolingual" regardless of source', () => {
    const bundle = makeBundle({
      mode: "monolingual",
      source: { text: "should be ignored" },
    });
    expect(getBundleMode(bundle)).toBe("monolingual");
  });

  it('honors explicit mode: "bilingual" regardless of source', () => {
    const bundle = makeBundle({ mode: "bilingual", source: { text: "" } });
    expect(getBundleMode(bundle)).toBe("bilingual");
  });

  it('derives "monolingual" when source is absent', () => {
    const bundle = makeBundle({});
    expect(getBundleMode(bundle)).toBe("monolingual");
  });

  it('derives "monolingual" when source.text is empty', () => {
    const bundle = makeBundle({ source: { text: "" } });
    expect(getBundleMode(bundle)).toBe("monolingual");
  });

  it('derives "monolingual" when source.text is whitespace-only', () => {
    const bundle = makeBundle({ source: { text: "   \n  " } });
    expect(getBundleMode(bundle)).toBe("monolingual");
  });

  it('derives "bilingual" when source has non-empty text', () => {
    const bundle = makeBundle({ source: { text: "Hello world." } });
    expect(getBundleMode(bundle)).toBe("bilingual");
  });
});

describe("isMonolingualBundle", () => {
  it("returns true for monolingual mode", () => {
    expect(isMonolingualBundle({ mode: "monolingual" })).toBe(true);
  });

  it("returns false for bilingual mode", () => {
    expect(
      isMonolingualBundle({ mode: "bilingual", source: { text: "a" } })
    ).toBe(false);
  });

  it("derives correctly for legacy bundles without mode field", () => {
    expect(isMonolingualBundle({})).toBe(true);
    expect(isMonolingualBundle({ source: { text: "a" } })).toBe(false);
  });
});
