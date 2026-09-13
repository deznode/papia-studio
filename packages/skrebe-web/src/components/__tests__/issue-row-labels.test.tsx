// @vitest-environment jsdom
/**
 * Spec 070 extraction gap — the expanded finding body.
 *
 * `IssueRow` already resolves eight keys from the `issues` namespace, so the
 * component is not "unextracted". The expanded body is: the eyebrow, both
 * action buttons, the AI affordance, the loading state, the copy toast and the
 * severity accessible name are all English literals sitting beside translated
 * siblings. Parity cannot see any of them, because none was ever a key.
 *
 * The severity name is the sharpest: it splices a raw enum into an English
 * frame (`${annotation.severity} severity`), so a Kriolu screen-reader user
 * hears "warning severity". It becomes an ICU select over the three nouns the
 * filter labels already use.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { renderIntl, CATALOGS } from "@/test/intl";
import type { Annotation, SuggestionCandidate } from "@papia/text-core";
import { IssueRow } from "../IssueRow";

afterEach(cleanup);

const t = createTranslator({
  locale: "kea",
  messages: CATALOGS.kea,
  namespace: "issues",
});

function annotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: "a1",
    type: "alupec",
    rule_id: "ALUPEC_AND_COPULA",
    message: "boom",
    severity: "warning",
    range: { side: "target", start: 0, end: 5 },
    createdAt: new Date(0).toISOString(),
    ...overrides,
  } as Annotation;
}

const candidate: SuggestionCandidate = { text: "ku", source: "alupec" };

/**
 * The row collapses by default; the body under test is behind the chevron.
 *
 * Click the chevron by its accessible name, as the sibling readability suite
 * does — not the first button in the tree. The row wrapper itself carries
 * `role="button"` for navigation, so clicking that fires `onClick` and leaves
 * the body collapsed, which would make every "does not contain English"
 * assertion pass vacuously.
 */
function expanded(ui: React.ReactElement) {
  const result = renderIntl(ui, "kea");
  fireEvent.click(result.getByLabelText(t("expandFinding")));
  return result;
}

describe("IssueRow — the expanded body reads the catalog", () => {
  it("labels the suggestions eyebrow in Kriolu", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[candidate]}
      />
    );
    expect(container.textContent).toContain(t("suggestions"));
    expect(container.textContent).not.toContain("Suggestions");
  });

  it("labels the Apply action in Kriolu", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[candidate]}
        onApplyCandidate={vi.fn()}
      />
    );
    expect(container.textContent).toContain(t("apply"));
    expect(container.textContent).not.toContain("Apply");
  });

  it("labels the candidate source badge in Kriolu", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[{ text: "ku", source: "tm" }]}
      />
    );
    expect(container.textContent).toContain(t("sources.tm"));
    expect(container.textContent).not.toContain("Memory");
  });

  it("labels the Copy action in Kriolu on preservation findings", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation({ type: "preservation" })}
        onClick={vi.fn()}
        candidates={[candidate]}
      />
    );
    expect(container.textContent).toContain(t("copy"));
    expect(container.textContent).not.toContain("Copy");
  });

  it("labels the AI affordance in Kriolu", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        onRequestAI={vi.fn()}
      />
    );
    expect(container.textContent).toContain(t("getAiSuggestions"));
    expect(container.textContent).not.toContain("Get AI suggestions");
  });

  it("labels the loading state in Kriolu", () => {
    const { container } = expanded(
      <IssueRow
        annotation={annotation()}
        onClick={vi.fn()}
        candidates={[candidate]}
        isLoadingAI
      />
    );
    expect(container.textContent).toContain(t("loadingSuggestions"));
    expect(container.textContent).not.toContain("Loading suggestions");
  });

  it("announces severity with a translated noun, not a spliced enum", () => {
    const { container } = renderIntl(
      <IssueRow annotation={annotation()} onClick={vi.fn()} />,
      "kea"
    );
    const labels = Array.from(container.querySelectorAll("[aria-label]")).map(
      (el) => el.getAttribute("aria-label") ?? ""
    );
    expect(labels).not.toContain("warning severity");
    expect(labels).toContain(t("severityLabel", { severity: "warning" }));
  });
});
