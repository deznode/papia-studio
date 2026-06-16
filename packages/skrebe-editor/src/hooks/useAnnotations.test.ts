// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useAnnotations } from "./useAnnotations";

// `e` standalone is flagged as the copula/"and" collision by AND_COPULA_RULE,
// which only registers when strictSpec is on.
const TARGET_WITH_E_AS_AND = "pai e mae";

const STRICT_RULE_IDS = ["ALUPEC_FUNC_AND_COPULA", "ALUPEC_FUNC_AND_NP_NUDGE"];

const hasStrictRule = (annotations: { rule_id: string }[]) =>
  annotations.some((a) => STRICT_RULE_IDS.includes(a.rule_id));

describe("useAnnotations — strictSpec policy threading", () => {
  it("does NOT emit spec-strict 'and' rules when strictSpec is false (default)", async () => {
    const { result } = renderHook(() =>
      useAnnotations("", TARGET_WITH_E_AS_AND, { debounceMs: 0 })
    );

    await waitFor(() => expect(result.current.summary).not.toBeNull(), {
      timeout: 1000,
    });
    expect(hasStrictRule(result.current.annotations)).toBe(false);
  });

  it("emits spec-strict 'and' rules when strictSpec is true", async () => {
    const { result } = renderHook(() =>
      useAnnotations("", TARGET_WITH_E_AS_AND, {
        debounceMs: 0,
        strictSpec: true,
      })
    );

    await waitFor(
      () => expect(hasStrictRule(result.current.annotations)).toBe(true),
      { timeout: 1000 }
    );
  });

  it("re-runs checks when strictSpec flips from false to true", async () => {
    const { result, rerender } = renderHook(
      ({ strict }: { strict: boolean }) =>
        useAnnotations("", TARGET_WITH_E_AS_AND, {
          debounceMs: 0,
          strictSpec: strict,
        }),
      { initialProps: { strict: false } }
    );

    await waitFor(() => expect(result.current.summary).not.toBeNull(), {
      timeout: 1000,
    });
    expect(hasStrictRule(result.current.annotations)).toBe(false);

    rerender({ strict: true });

    await waitFor(
      () => expect(hasStrictRule(result.current.annotations)).toBe(true),
      { timeout: 1000 }
    );
  });
});

describe("useAnnotations — prefer glossary collision suppression (spec 056)", () => {
  // i ×4, e ×2 → AND_CONSISTENCY flags the minority `e`.
  const TARGET = "pai i mae i fidju i tudu i amor. pai e mae. fidju e amor.";

  const hasConsistency = (annotations: { rule_id: string }[]) =>
    annotations.some((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY");
  const hasPrefer = (annotations: { rule_id: string }[]) =>
    annotations.some((a) => a.rule_id?.startsWith("GLOSSARY_PREFER_"));

  it("control: AND_CONSISTENCY fires without a prefer entry", async () => {
    const { result } = renderHook(() =>
      useAnnotations("", TARGET, { debounceMs: 0 })
    );
    await waitFor(
      () => expect(hasConsistency(result.current.annotations)).toBe(true),
      { timeout: 1000 }
    );
  });

  it("suppresses AND_CONSISTENCY on a token owned by a prefer entry", async () => {
    const { result } = renderHook(() =>
      useAnnotations("", TARGET, {
        debounceMs: 0,
        glossary: [
          { id: "e-to-i", source: "e", targets: ["i"], policy: "prefer" },
        ],
      })
    );
    await waitFor(() => expect(result.current.summary).not.toBeNull(), {
      timeout: 1000,
    });
    expect(hasPrefer(result.current.annotations)).toBe(true);
    expect(hasConsistency(result.current.annotations)).toBe(false);
  });
});
