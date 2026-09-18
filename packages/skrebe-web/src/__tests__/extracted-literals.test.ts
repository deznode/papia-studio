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
  // Slices 5 and 6. `Home` and `SkrebeApp` pull in the storage stack, so they
  // are guarded here too.
  ["src/components/Home.tsx", "} chars"],
  ["src/components/Home.tsx", "toLocaleDateString("],
  ["src/app/[locale]/(app)/skrebe/SkrebeApp.tsx", "Loading…"],
  ["src/app/[locale]/(app)/skrebe/SkrebeApp.tsx", "Already using folder"],
  ["src/app/[locale]/(app)/skrebe/SkrebeApp.tsx", "Could not reopen"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "Modified{"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "} chars`"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "Kriolu Words"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "} approved"],
  ["src/app/[locale]/(app)/editor/[id]/page.tsx", "toLocaleTimeString("],
  ["src/components/EditorView.tsx", "`Translated: "],
  ["src/components/EditorView.tsx", "Make a draft<"],
  ["src/components/EditorView.tsx", "Skrebe reads your English"],
  // Reachable only from a populated version list's delete dialog.
  ["src/components/VersionHistoryPanel.tsx", "toLocaleString()"],
  // Slice 7: the module-scope source-label record, gone from both consumers.
  ["src/lib/suggestion-source.ts", '"Memory"'],
  ["src/components/IssueRow.tsx", "SOURCE_LABELS"],
  ["src/components/AnnotationTooltip.tsx", "SOURCE_LABELS"],
  // Wave 2b. CodeMirror extensions and the editor page — DOM built outside
  // React, or a component too heavy to render here.
  ["src/lib/editor/proofread-overlay.ts", '"aria-label", "Accept this change"'],
  ["src/lib/editor/proofread-overlay.ts", 'acceptChange: "Accept'],
  ["src/lib/editor/proofread-overlay.ts", 'textContent = "Looks good."'],
  [
    "src/lib/editor/glossary-decorations.ts",
    'textContent = "Missing in target"',
  ],
  ["src/lib/editor/glossary-decorations.ts", "entry.policy.toUpperCase()"],
  ["src/lib/editor/glossary-completion.ts", 'name: "Glossary"'],
  ["src/lib/editor/tm-gutter.ts", '"(partial)"'],
  ["src/components/EditorView.tsx", "AI draft matches the current"],
  ["src/lib/proofread/rule-labels.ts", '"Orthography"'],
  // Every copy-bearing default a shared primitive used to carry.
  ["src/components/ui/ConfirmDialog.tsx", '"Confirm"'],
  ["src/components/ui/ChipInput.tsx", '"Add…"'],
  ["src/components/ui/SegmentedPolicy.tsx", '"Policy"'],
  // FR-002: the constants module holds identifiers only — no `label:` field
  // survives the split, so no display string can hide in it.
  ["src/lib/dictionary-constants.ts", "label:"],
  ["src/components/Dictionary/GlossaryEntryModal.tsx", "href={`/glossary"],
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
  "quotaUnlimited",
  "quotaUsage",
  "newButton",
  "charCount",
  "reopenPermissionDenied",
  "alreadyUsingFolder",
  "alreadyUsingCurrentFolder",
  "modifiedAt",
  "kriolWordCount",
  "approvedCount",
  "tmTranslatedMixed",
  "tmTranslatedOnly",
  "makeDraft",
  "makeDraftDescription",
  "tooltipSuggestion",
  "tooltipApplyFix",
  "tooltipAlternatives",
  "tooltipGetAiAlternatives",
  // Wave 2b keys added to namespaces that already existed.
  "groupLabel",
  "missingInTarget",
  "gutterPartial",
  "draftUnchanged",
] as const;

describe("no key ships without a caller", () => {
  for (const key of MUST_HAVE_CALLERS) {
    it(`${key} is referenced from src/`, () => {
      // A translator call specifically — `t(`, `tPanels(`, `t.rich(` — so a
      // comment or an unrelated `foo("key"` cannot satisfy the guard.
      const hits = execFileSync(
        "grep",
        [
          "-rlE",
          `\\bt([A-Z][A-Za-z]*)?(\\.rich)?\\("${key}"`,
          "src",
          "--include=*.tsx",
          "--include=*.ts",
        ],
        { encoding: "utf8" }
      )
        .trim()
        .split("\n")
        .filter((l) => l && !l.includes("__tests__"));
      expect(hits.length).toBeGreaterThan(0);
    });
  }
});
