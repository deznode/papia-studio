import { describe, it, expect } from "vitest";
import {
  DEFAULT_CONFIG,
  buildBundle,
  applyMode,
  featuresProp,
  buildSnippet,
  type GuideConfig,
} from "./config";

function cfg(over: Partial<GuideConfig> = {}): GuideConfig {
  return { ...DEFAULT_CONFIG, ...over };
}

describe("buildBundle", () => {
  it("bilingual seed has both source and target and mode=bilingual", () => {
    const b = buildBundle(cfg({ mode: "bilingual" }));
    expect(b.source?.text).toBeTruthy();
    expect(b.target?.text).toBeTruthy();
    expect(b.mode).toBe("bilingual");
  });

  it("monolingual seed drops source and sets mode=monolingual", () => {
    const b = buildBundle(cfg({ mode: "monolingual" }));
    expect(b.source).toBeUndefined();
    expect(b.target?.text).toBeTruthy();
    expect(b.mode).toBe("monolingual");
  });
});

describe("applyMode", () => {
  it("bilingual → monolingual drops source but preserves target edits", () => {
    const edited = { ...buildBundle(cfg()), target: { text: "EDITED" } };
    const mono = applyMode(edited, "monolingual");
    expect(mono.source).toBeUndefined();
    expect(mono.mode).toBe("monolingual");
    expect(mono.target?.text).toBe("EDITED"); // edit survives the toggle
  });

  it("monolingual → bilingual restores a source pane and preserves target", () => {
    const mono = applyMode(
      { ...buildBundle(cfg()), target: { text: "KEEP" } },
      "monolingual"
    );
    const bi = applyMode(mono, "bilingual");
    expect(bi.source?.text).toBeTruthy();
    expect(bi.mode).toBe("bilingual");
    expect(bi.target?.text).toBe("KEEP");
  });
});

describe("featuresProp", () => {
  it("returns undefined when every flag is on (idiomatic: omit the prop)", () => {
    expect(featuresProp(cfg())).toBeUndefined();
  });

  it("returns the explicit object when any flag is off", () => {
    const f = featuresProp(
      cfg({ features: { ...DEFAULT_CONFIG.features, glossary: false } })
    );
    expect(f).toEqual({ ...DEFAULT_CONFIG.features, glossary: false });
  });
});

describe("buildSnippet", () => {
  it("omits the features prop when the surface is full", () => {
    expect(buildSnippet(cfg())).not.toContain("features={{");
  });

  it("emits an explicit features object when a flag is off", () => {
    const s = buildSnippet(
      cfg({ features: { ...DEFAULT_CONFIG.features, reviewLog: false } })
    );
    expect(s).toContain("features={{");
    expect(s).toContain("reviewLog: false");
  });

  it("includes the adapters line only when aiAdapter is on", () => {
    expect(buildSnippet(cfg({ aiAdapter: true }))).toContain(
      "adapters={{ translate }}"
    );
    expect(buildSnippet(cfg({ aiAdapter: false }))).not.toContain(
      "adapters={{ translate }}"
    );
  });

  it("includes readOnly only when set", () => {
    expect(buildSnippet(cfg({ readOnly: true }))).toContain("readOnly");
    expect(buildSnippet(cfg({ readOnly: false }))).not.toMatch(/\breadOnly\b/);
  });

  it("renders a dark wrapper and viewport height when chosen", () => {
    const s = buildSnippet(cfg({ theme: "dark", height: "viewport" }));
    expect(s).toContain('className="dark"');
    expect(s).toContain('height: "100vh"');
  });

  it("always emits bundle, onBundleChange and the chosen variant", () => {
    const s = buildSnippet(cfg({ variant: "barlavento" }));
    expect(s).toContain("bundle={bundle}");
    expect(s).toContain("onBundleChange={setBundle}");
    expect(s).toContain('variant="barlavento"');
  });
});
