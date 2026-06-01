// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { DictMeta } from "@papia/text-core";
import { WorkbenchToolbar } from "../WorkbenchToolbar";

beforeEach(() => {
  document.body.replaceChildren();
});

const PROVIDERS: DictMeta[] = [
  {
    id: "peace-corps",
    name: "Peace Corps",
    shortName: "PC",
    entryCount: 3196,
    license: "public-domain",
  },
];

const PROGRESS = {
  clean: 100,
  needsReview: 5,
  cleanPct: 95,
  needsReviewPct: 5,
} as const;

describe("WorkbenchToolbar — translation-context pill (spec-049 FR-005)", () => {
  it("does NOT render the pill when count is 0", () => {
    const { queryByText } = render(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
        translationContextCount={0}
      />
    );
    expect(queryByText(/Translation context: on/i)).toBeNull();
  });

  it("does NOT render the pill when prop is omitted (defaults to 0)", () => {
    const { queryByText } = render(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
      />
    );
    expect(queryByText(/Translation context: on/i)).toBeNull();
  });

  it("renders the pill with the count when ≥1 collection is enabled", () => {
    const { getByText, getByRole } = render(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
        translationContextCount={2}
      />
    );
    expect(getByText(/Translation context: on/i)).toBeTruthy();
    expect(getByText("2")).toBeTruthy();
    const status = getByRole("status");
    expect(status.getAttribute("aria-label")).toMatch(
      /2 collections enabled as translation context/i
    );
  });

  it("uses singular 'collection' in the aria-label when count is 1", () => {
    const { getByRole } = render(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
        translationContextCount={1}
      />
    );
    expect(getByRole("status").getAttribute("aria-label")).toMatch(
      /1 collection enabled as translation context/i
    );
  });

  it("updates the count reactively on rerender", () => {
    const { rerender, queryByText, queryByRole } = render(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
        translationContextCount={0}
      />
    );
    expect(queryByText(/Translation context: on/i)).toBeNull();
    rerender(
      <WorkbenchToolbar
        providers={PROVIDERS}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        progress={{ ...PROGRESS }}
        correctionCount={0}
        onAddWord={vi.fn()}
        translationContextCount={3}
      />
    );
    expect(queryByText(/Translation context: on/i)).toBeTruthy();
    expect(queryByRole("status")?.getAttribute("aria-label")).toMatch(
      /3 collections/i
    );
  });
});
