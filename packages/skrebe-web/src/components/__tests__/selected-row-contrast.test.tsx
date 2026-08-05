// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";
import { DictionaryListRow } from "../Dictionary/DictionaryListRow";
import { GlossaryListRow } from "../Glossary/GlossaryListRow";
import type { CollectionHit } from "@/lib/dictionary/cross-ref";

beforeEach(() => {
  // Manual DOM reset between tests — @testing-library/react's automatic
  // cleanup is not wired up at the global config layer in this package.
  document.body.replaceChildren();
  // jsdom has no layout, so it ships no `scrollIntoView`. `DictionaryListRow`
  // calls it in an effect whenever `selected` flips.
  Element.prototype.scrollIntoView = () => {};
});

/**
 * Spec 065 FR-005 — selected-row contrast, both list surfaces.
 *
 * `--primary-muted` is the selected-row tint in the dictionary and glossary
 * lists. `--foreground-faint` measures 4.06:1 on it in light mode, under the
 * 4.5:1 WCAG AA floor, so every faint-on-selected-row site must step up to
 * `--foreground-muted` while the row is selected.
 *
 * This is a token-*usage* rule, so `contrast-tokens.test.ts` cannot catch it:
 * that test proves which pairs are legal, not that components pick legal ones.
 * The two components are asserted together because the rule is shared and the
 * glossary side was originally missed — `DictionaryListRow` was fixed in
 * isolation, and nothing failed when its sibling was not.
 */

const FAINT = "text-foreground-faint";
const MUTED = "text-foreground-muted";

function dictEntry(overrides: Partial<DictEntry> = {}): DictEntry {
  return {
    uid: "peace-corps:abu",
    headword: "abu",
    pos: "verb",
    dialects: ["common"],
    definitions: [
      { gloss: "to swallow", targetLang: "en", pos: "verb", examples: [] },
    ],
    sourceId: "peace-corps",
    confidence: 1,
    ...overrides,
  };
}

function glossEntry(overrides: Partial<GlossaryEntry> = {}): GlossaryEntry {
  return {
    id: "g-1",
    source: "and",
    targets: ["ku"],
    policy: "must",
    ...overrides,
  } as GlossaryEntry;
}

function hit(collectionName: string, entryUid: string): CollectionHit {
  return {
    collectionId: `c-${collectionName}`,
    collectionName,
    entryUid,
  };
}

/** Every element carrying a faint/muted foreground class, as a class list. */
function foregroundClasses(root: HTMLElement): string[] {
  return Array.from(root.querySelectorAll<HTMLElement>("*"))
    .map((el) => el.className)
    .filter((c) => typeof c === "string")
    .filter((c) => c.includes(FAINT) || c.includes(MUTED));
}

describe("DictionaryListRow — selected-row contrast", () => {
  it("uses faint for the POS label when the row is NOT selected", () => {
    const { container } = render(
      <DictionaryListRow
        entry={dictEntry()}
        selected={false}
        checked={false}
        hasFlag={false}
        bulkMode={false}
        onSelect={() => {}}
        onToggleCheck={() => {}}
      />
    );
    // `pos` is rendered through an abbreviation map (verb → "v"), so the
    // assertion is on the element carrying the token, not on the wording.
    const pos = container.querySelector<HTMLElement>(`.${FAINT}`);
    expect(pos).not.toBeNull();
    expect(pos?.textContent?.trim()).not.toBe("");
  });

  it("steps the POS label up to muted when the row IS selected", () => {
    const { container } = render(
      <DictionaryListRow
        entry={dictEntry()}
        selected={true}
        checked={false}
        hasFlag={false}
        bulkMode={false}
        onSelect={() => {}}
        onToggleCheck={() => {}}
      />
    );
    // No faint text may survive on the `bg-primary-muted` tint.
    expect(container.querySelector(`.${FAINT}`)).toBeNull();
    expect(container.querySelector(`.${MUTED}`)).not.toBeNull();
  });
});

describe("GlossaryListRow — selected-row contrast", () => {
  const hits = [hit("Peace Corps", "peace-corps:ku"), hit("My words", "u:ku")];

  it("uses faint for the multi-hit count when NOT selected", () => {
    const { container } = render(
      <GlossaryListRow
        entry={glossEntry()}
        selected={false}
        hits={hits}
        onSelect={() => {}}
        onOpenHit={() => {}}
      />
    );
    const counts = foregroundClasses(container as unknown as HTMLElement);
    expect(counts.some((c) => c.includes(FAINT))).toBe(true);
  });

  it("steps the multi-hit count up to muted when selected", () => {
    const { container } = render(
      <GlossaryListRow
        entry={glossEntry()}
        selected={true}
        hits={hits}
        onSelect={() => {}}
        onOpenHit={() => {}}
      />
    );
    const badge = Array.from(
      container.querySelectorAll<HTMLElement>("span")
    ).find((el) => el.textContent?.startsWith("×"));
    expect(badge).toBeDefined();
    expect(badge?.className).toContain(MUTED);
    expect(badge?.className).not.toContain(FAINT);
  });

  it("steps the em-dash empty state up to muted when selected", () => {
    const { container } = render(
      <GlossaryListRow
        entry={glossEntry()}
        selected={true}
        hits={[]}
        onSelect={() => {}}
        onOpenHit={() => {}}
      />
    );
    const dash = Array.from(
      container.querySelectorAll<HTMLElement>("span")
    ).find((el) => el.textContent === "—");
    expect(dash).toBeDefined();
    expect(dash?.className).toContain(MUTED);
    expect(dash?.className).not.toContain(FAINT);
  });

  it("leaves no faint text anywhere on a selected row", () => {
    const { container } = render(
      <GlossaryListRow
        entry={glossEntry()}
        selected={true}
        hits={hits}
        onSelect={() => {}}
        onOpenHit={() => {}}
      />
    );
    expect(container.querySelector(`.${FAINT}`)).toBeNull();
  });
});
