import { describe, it, expect } from "vitest";
import {
  companionsOf,
  canBeSecondary,
  PANEL_KEYS,
  type PanelKey,
} from "@/lib/editor/panel-companions";
import en from "../../../../messages/en.json";

describe("panel-companions", () => {
  it("offers references for action panels", () => {
    expect(companionsOf("issues")).toEqual(["wordlist", "glossary", "tm"]);
    expect(companionsOf("proofread")).toEqual(["wordlist", "glossary", "tm"]);
    expect(companionsOf("reviewlog")).toEqual(["wordlist", "glossary", "tm"]);
  });

  it("treats translation memory as a reference companion", () => {
    expect(companionsOf("tm")).toEqual(["issues", "proofread"]);
    expect(canBeSecondary("issues", "tm")).toBe(true);
  });

  it("offers actions for reference panels", () => {
    expect(companionsOf("glossary")).toEqual(["issues", "proofread"]);
    expect(companionsOf("wordlist")).toEqual(["issues", "proofread"]);
  });

  it("treats history as solo", () => {
    expect(companionsOf("history")).toEqual([]);
  });

  it("canBeSecondary is directional — reviewlog is not a valid secondary beside issues", () => {
    expect(canBeSecondary("issues", "glossary")).toBe(true);
    expect(canBeSecondary("issues", "reviewlog")).toBe(false);
  });
});

/**
 * These assertions used to read `PANEL_LABELS` / `COMPANION_REASONS`, two
 * module-scope records in `panel-companions.ts`. Spec 070 T-08 moved the
 * strings into the catalog, so they are asserted against `en.json` directly and
 * the expected values are unchanged.
 *
 * The literals stay literal on purpose. Per `src/test/intl.tsx`, a test that
 * asserts "Dictionary" *should* fail when someone edits `en.json` — that edit
 * changes what a visitor reads, and is worth a deliberate second look.
 */
describe("panels catalog", () => {
  it("labels the panels the chooser and strips render", () => {
    expect(en.panels.tm).toBe("Translation Memory");
    expect(en.panels.wordlist).toBe("Dictionary");
    expect(en.panels.reviewlog).toBe("Review Log");
  });

  it("gives every companion a reason", () => {
    expect(en.panels.reasons.tm).toBe("Reuse a past translation");
    expect(en.panels.reasons.wordlist).toBe("Look up the right word");
    expect(en.panels.reasons.glossary).toBe("Keep terms consistent");
    expect(en.panels.reasons.issues).toBe("See what to fix");
    expect(en.panels.reasons.proofread).toBe("Apply spelling fixes");
  });

  /**
   * The structural half: every key that can reach the UI must resolve. A label
   * missing from the catalog used to be impossible (the record was typed
   * `Record<PanelKey, string>`); now it is only impossible if something checks.
   */
  it("has a label for every panel key", () => {
    const labels = en.panels as unknown as Record<string, unknown>;
    for (const key of PANEL_KEYS) {
      expect(typeof labels[key], `panels.${key}`).toBe("string");
      expect(labels[key], `panels.${key}`).not.toBe("");
    }
  });

  /**
   * `history` deliberately has **no** reason: it is solo, so it is never
   * offered as a companion and the chooser never asks for one. Omitting the key
   * replaces the old `history: ""` placeholder, which encoded the same fact
   * invisibly and rendered a blank line if anything ever did ask.
   */
  it("has a reason for every panel that can be offered as a companion", () => {
    const offerable = new Set<PanelKey>(
      PANEL_KEYS.flatMap((key) => companionsOf(key))
    );
    const reasons = en.panels.reasons as unknown as Record<string, unknown>;

    for (const key of offerable) {
      expect(typeof reasons[key], `panels.reasons.${key}`).toBe("string");
    }
    expect(offerable.has("history")).toBe(false);
    expect(reasons.history).toBeUndefined();
  });

  /**
   * `reasons.reviewlog` is currently **unreachable copy**, and this test pins
   * that fact rather than hiding it.
   *
   * `reviewlog` is action-classified, so it can be a chooser *primary* — but it
   * is excluded from `SECONDARY_ACTION_PANELS` on purpose ("always the focus
   * panel, never the supporting one"), so `companionsOf` never returns it and
   * the chooser never renders its reason. The string has therefore never been
   * visible in the product.
   *
   * It is left in the catalog rather than deleted: removing shipped copy is a
   * product decision, not a side effect of a locale migration. But it means
   * Wave 2a would ask a native speaker to translate a string nobody can read,
   * so it is flagged in `wave-2a-context.md` for a keep-or-drop call.
   *
   * If `reviewlog` is ever added to `SECONDARY_ACTION_PANELS`, the assertion
   * above starts covering it and this test should simply be deleted.
   */
  it("documents reviewlog's reason as present but unreachable", () => {
    expect(en.panels.reasons.reviewlog).toBe("Track accepted changes");

    const offerable = new Set<PanelKey>(
      PANEL_KEYS.flatMap((key) => companionsOf(key))
    );
    expect(offerable.has("reviewlog")).toBe(false);
  });
});
