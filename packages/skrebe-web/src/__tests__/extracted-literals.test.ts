/**
 * Spec 070 extraction gap — a guard for the sites no render test can reach.
 *
 * `EditorView` and `SplitView` both mount the CodeMirror-backed `Editor`, and
 * the editor route is a page rather than a component, so none of the three can
 * be rendered cheaply in vitest. Their extraction is therefore verified at the
 * source level instead of through the DOM. Weaker than a render assertion, and
 * still stronger than nothing: each literal below was measured reaching a
 * `/kea` reader.
 *
 * The second half guards the opposite failure. `panels.collapse` shipped
 * drafted, translated, and with **zero callers** — parity cannot see an orphan,
 * because the key exists in both catalogs. Every key added while closing this
 * gap is asserted to have a caller.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const read = (p: string) => readFileSync(p, "utf8");

const EXTRACTED: ReadonlyArray<[file: string, literal: string]> = [
  ["src/components/EditorView.tsx", "AI Draft<"],
  ["src/components/EditorView.tsx", "Translating…<"],
  ["src/components/SplitView.tsx", "Add English source<"],
  ["src/components/SplitView.tsx", "Add Kriolu translation<"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "`Translation Memory$"],
  // Reachable only by opening a dialog from a populated version list, so it is
  // guarded here rather than through a render test.
  ["src/components/VersionHistoryPanel.tsx", ">Delete Version?<"],
];

describe("literals that were reaching /kea readers are gone", () => {
  for (const [file, literal] of EXTRACTED) {
    it(`${file} no longer hard-codes ${JSON.stringify(literal)}`, () => {
      expect(read(file)).not.toContain(literal);
    });
  }
});

/** Keys added while closing the extraction gap. */
const MUST_HAVE_CALLERS = [
  "addSourceLabel",
  "addTargetLabel",
  "translating",
  "collapse",
  "toggleHint",
  "deleteTitle",
  "emptyHint",
  "footerCount",
  "severityLabel",
] as const;

describe("no key ships without a caller", () => {
  for (const key of MUST_HAVE_CALLERS) {
    it(`${key} is referenced from src/`, () => {
      const hits = execFileSync(
        "grep",
        ["-rl", `("${key}"`, "src", "--include=*.tsx", "--include=*.ts"],
        { encoding: "utf8" }
      )
        .trim()
        .split("\n")
        .filter((l) => l && !l.includes("__tests__"));
      expect(hits.length).toBeGreaterThan(0);
    });
  }
});
