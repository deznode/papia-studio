import { describe, it, expect } from "vitest";
import {
  resolveCheckCompletion,
  type CheckCompletionInput,
} from "../check-completion";

/**
 * UX-007 (`P1-4`). The whole reason this is a pure module rather than an
 * inline branch: `runChecks` is wired to a 300ms debounced auto-run
 * (`useAnnotations.ts` `autoRun` defaults to true), so the editor fires checks
 * continuously while you type. "Open Issues when a check completes" would pop
 * the panel open on every keystroke pause. The `explicit` flag is the gate.
 */

const base = {
  explicit: true,
  totalFindings: 3,
  activePanel: "none",
  secondaryPanel: null,
  suppressed: false,
} satisfies CheckCompletionInput;

describe("resolveCheckCompletion", () => {
  it("opens Issues when an explicit check finds something", () => {
    expect(resolveCheckCompletion(base)).toBe("open-issues");
  });

  it("stays silent for the debounced auto-run, however many findings", () => {
    // The load-bearing case. Without this the panel opens while typing.
    expect(
      resolveCheckCompletion({ ...base, explicit: false, totalFindings: 99 })
    ).toBe("none");
  });

  it("stays silent for an auto-run that finds nothing", () => {
    // No toast either — a clean debounce tick is not news.
    expect(
      resolveCheckCompletion({
        ...base,
        explicit: false,
        totalFindings: 0,
      })
    ).toBe("none");
  });

  it("confirms a clean document rather than saying nothing", () => {
    expect(resolveCheckCompletion({ ...base, totalFindings: 0 })).toBe(
      "confirm-clean"
    );
  });

  it("does not re-open a panel that is already the primary", () => {
    // AC: "it stays open and updates" — nothing to do, not a second open.
    expect(resolveCheckCompletion({ ...base, activePanel: "issues" })).toBe(
      "none"
    );
  });

  it("does not re-open a panel already docked as the dual-pane secondary", () => {
    // Regression: reading only the primary slot made this return "open-issues",
    // and the caller then promoted Issues to primary WITHOUT reconciling the
    // secondary — rendering the Issues panel twice, side by side. Reproduced in
    // the browser at 1600px with Glossary primary + Issues beside it.
    expect(
      resolveCheckCompletion({
        ...base,
        activePanel: "glossary",
        secondaryPanel: "issues",
      })
    ).toBe("none");
  });

  it("still opens when some other panel pair is docked", () => {
    // Issues is nowhere on screen, so the auto-open is exactly right here.
    expect(
      resolveCheckCompletion({
        ...base,
        activePanel: "glossary",
        secondaryPanel: "proofread",
      })
    ).toBe("open-issues");
  });

  it("does not fight a user who dismissed the panel this session", () => {
    expect(resolveCheckCompletion({ ...base, suppressed: true })).toBe("none");
  });

  it("still confirms a clean run after the user dismissed the panel", () => {
    // Suppression is about the panel taking over the screen. A toast on a
    // button the user just pressed is the feedback they asked for.
    expect(
      resolveCheckCompletion({
        ...base,
        totalFindings: 0,
        suppressed: true,
      })
    ).toBe("confirm-clean");
  });

  it("confirms clean even when the panel is open and empty", () => {
    expect(
      resolveCheckCompletion({
        ...base,
        totalFindings: 0,
        activePanel: "issues",
      })
    ).toBe("confirm-clean");
  });

  it("treats a missing summary as nothing found", () => {
    // `checkSummary` is `CheckSummary | null` before the first run resolves.
    expect(resolveCheckCompletion({ ...base, totalFindings: null })).toBe(
      "confirm-clean"
    );
  });
});
