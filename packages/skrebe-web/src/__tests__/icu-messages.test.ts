import { describe, it, expect } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../messages/en.json";

/**
 * Spec 070 T-10 — the ICU messages that replaced hand-built plurals.
 *
 * These are asserted at the message level rather than through a rendered
 * component because what changed is the *message*, not any component's
 * behaviour: several of these were previously assembled from a base string, an
 * inline `n !== 1 ? "s" : ""` ternary, and one or two appended fragments. A
 * component test would prove the string reaches the DOM; it would not pin the
 * plural boundaries, which is where the old form actually failed.
 *
 * English is the reference locale, so these assert English output. The Kriolu
 * plural forms are deliberately **not** asserted here: FR-004 and T-10 both put
 * that choice with T-11's native-speaker reviewer, not with a derivation from
 * English. When `kea.json` gains these keys, the parity test covers their
 * presence and the reviewer covers their correctness.
 */
const t = createTranslator({ locale: "en", messages: en });

describe("ICU plural messages (spec 070 T-10)", () => {
  it("pluralises panel and memory counts at the 0/1/n boundaries", () => {
    expect(t("translationMemory.entryCount", { count: 0 })).toBe("0 entries");
    expect(t("translationMemory.entryCount", { count: 1 })).toBe("1 entry");
    expect(t("translationMemory.entryCount", { count: 2 })).toBe("2 entries");

    expect(t("reviewLog.eventCount", { count: 1 })).toBe("1 event");
    expect(t("reviewLog.eventCount", { count: 3 })).toBe("3 events");

    expect(t("versionHistory.versionCount", { count: 1 })).toBe("1 version");
    expect(t("versionHistory.versionCount", { count: 9 })).toBe("9 versions");
  });

  it("pluralises the preset-update badge shared by three nav surfaces", () => {
    // NavLinks, UserMenu and MobileTabBar each built this string separately;
    // all three now read this one message.
    expect(t("common.presetUpdates", { count: 1 })).toBe(
      "1 preset update available"
    );
    expect(t("common.presetUpdates", { count: 4 })).toBe(
      "4 preset updates available"
    );
  });

  it("pluralises the sidebar update badge without splicing the item name", () => {
    // Was `${count} ${item.label} updates`, assembled across two files.
    expect(t("appNav.updatesBadge", { count: 1, item: "Marketplace" })).toBe(
      "1 Marketplace update"
    );
    expect(t("appNav.updatesBadge", { count: 2, item: "Marketplace" })).toBe(
      "2 Marketplace updates"
    );
  });

  it("pluralises the TM clear-all confirmation", () => {
    expect(t("translationMemory.clearMessage", { count: 1 })).toContain(
      "the 1 stored translation"
    );
    expect(t("translationMemory.clearMessage", { count: 5 })).toContain(
      "all 5 stored translations"
    );
  });
});

/**
 * The glossary import result is the message T-10 names explicitly. It used to
 * be four concatenated pieces with two inline plural ternaries:
 *
 *     `Imported ${n} glossary entr${n !== 1 ? "ies" : "y"}${scopeLabel}` +
 *     `${skipped > 0 ? ` (${skipped} duplicate${skipped !== 1 ? "s" : ""} skipped)` : ""}`
 *
 * Three independent axes — count, scope, skipped — each with its own English
 * assumption about word order. These cases pin that the single ICU message
 * reproduces every branch of the old output exactly.
 */
describe("glossary import result (spec 070 T-10)", () => {
  const importedGlossary = (
    count: number,
    scope: "global" | "document",
    skipped: number
  ) => t("editor.importedGlossary", { count, scope, skipped });

  it("reproduces the singular, document-scoped, nothing-skipped case", () => {
    expect(importedGlossary(1, "document", 0)).toBe(
      "Imported 1 glossary entry"
    );
  });

  it("pluralises the entry count", () => {
    expect(importedGlossary(3, "document", 0)).toBe(
      "Imported 3 glossary entries"
    );
  });

  it("appends the scope only when global", () => {
    expect(importedGlossary(2, "global", 0)).toBe(
      "Imported 2 glossary entries to global glossary"
    );
    expect(importedGlossary(2, "document", 0)).not.toContain("global");
  });

  it("omits the skipped clause entirely at zero, and pluralises it above", () => {
    expect(importedGlossary(2, "document", 0)).not.toContain("skipped");
    expect(importedGlossary(2, "document", 1)).toBe(
      "Imported 2 glossary entries (1 duplicate skipped)"
    );
    expect(importedGlossary(2, "document", 4)).toBe(
      "Imported 2 glossary entries (4 duplicates skipped)"
    );
  });

  it("combines all three axes", () => {
    expect(importedGlossary(1, "global", 2)).toBe(
      "Imported 1 glossary entry to global glossary (2 duplicates skipped)"
    );
  });

  it("pluralises the dictionary import result too", () => {
    expect(t("editor.importedWords", { count: 1 })).toBe("Imported 1 word");
    expect(t("editor.importedWords", { count: 7 })).toBe("Imported 7 words");
  });
});
