// @vitest-environment jsdom
/**
 * Spec 070 Wave 2b — `useEditorExtensionLabels` must land before `Editor`'s
 * passive effects.
 *
 * The TM gutter bakes its tooltip into each marker when `Editor` dispatches
 * decorations from a `useEffect`. The page writes the labels from a *layout*
 * effect one level up; this pins that ordering with the real hook and a child
 * that reads the bridge from a passive effect, the way `Editor` does. Moving
 * the hook to `useEffect` fails the first test (the child reads key paths).
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import { useEffect } from "react";

import { useEditorExtensionLabels } from "@/hooks/useEditorExtensionLabels";
import { extensionLabels } from "@/lib/editor/extension-labels";
import { CATALOGS, renderIntl } from "@/test/intl";

const UNWIRED = { ...extensionLabels.current };

afterEach(() => {
  cleanup();
  extensionLabels.current = { ...UNWIRED };
});

function Page({ seen }: { seen: string[] }) {
  useEditorExtensionLabels();
  return <Child seen={seen} />;
}

/** Stands in for `Editor`: reads the bridge in a passive effect on mount. */
function Child({ seen }: { seen: string[] }) {
  useEffect(() => {
    seen.push(extensionLabels.current.tmPartial);
  }, [seen]);
  return null;
}

describe("useEditorExtensionLabels", () => {
  it("is written before a child's passive effect reads it on first mount", () => {
    const seen: string[] = [];
    renderIntl(<Page seen={seen} />, "kea");
    expect(seen).toEqual([CATALOGS.kea.translationMemory.gutterPartial]);
  });

  it("resolves every label from the catalog, never a key path", () => {
    renderIntl(<Page seen={[]} />, "kea");
    const labels = extensionLabels.current;
    expect(labels.glossaryMissingInTarget).toBe(
      CATALOGS.kea.glossaryPanel.missingInTarget
    );
    expect(labels.glossaryCompletionSection).toBe(CATALOGS.kea.panels.glossary);
    expect(labels.glossaryPolicy.avoid).toBe(CATALOGS.kea.glossaryPolicy.avoid);
  });
});
