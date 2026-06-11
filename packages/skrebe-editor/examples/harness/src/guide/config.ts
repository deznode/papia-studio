import type { DocumentBundle } from "@papia/text-core";
import type { FeatureFlags } from "@papia/skrebe-editor";

/** The single source of truth the guide playground renders from. */
export interface GuideConfig {
  mode: "bilingual" | "monolingual";
  variant: "sotavento" | "barlavento" | "general";
  features: {
    lint: boolean;
    glossary: boolean;
    segments: boolean;
    reviewLog: boolean;
    versionHistory: boolean;
    ai: boolean;
  };
  /** Whether a (stub) translate adapter is passed — drives AI affordance presence. */
  aiAdapter: boolean;
  readOnly: boolean;
  theme: "light" | "dark";
  height: 360 | 520 | 720 | "viewport";
}

export const DEFAULT_CONFIG: GuideConfig = {
  mode: "bilingual",
  variant: "sotavento",
  features: {
    lint: true,
    glossary: true,
    segments: true,
    reviewLog: true,
    versionHistory: true,
    ai: true,
  },
  aiAdapter: true,
  readOnly: false,
  theme: "light",
  height: 520,
};

const ISO = "2026-01-01T00:00:00.000Z";
const SOURCE_TEXT = "My heart was aching and I could not sleep.";
// Target deliberately carries forbidden ALUPEC diacritics (ç, ã) so the linter
// always has something to flag in the playground.
const TARGET_TEXT = "Nha coração staba ta dói, ã N ka pôde durmi.";

/** Initial bundle for a given config (used once, for App's initial state). */
export function buildBundle(config: GuideConfig): DocumentBundle {
  const base: DocumentBundle = {
    version: "0.3",
    meta: {
      id: "guide-bundle",
      title: "Guide Doc",
      createdAt: ISO,
      updatedAt: ISO,
    },
    target: { text: TARGET_TEXT },
    reviewLog: [],
    versions: [],
    glossary: [],
  };
  return config.mode === "bilingual"
    ? { ...base, source: { text: SOURCE_TEXT }, mode: "bilingual" }
    : { ...base, mode: "monolingual" };
}

/**
 * Runtime mode switch — preserves the user's target edits. Monolingual drops the
 * source pane; bilingual restores one (the prior source, or the seed).
 */
export function applyMode(
  bundle: DocumentBundle,
  mode: GuideConfig["mode"]
): DocumentBundle {
  if (mode === "monolingual") {
    return { ...bundle, source: undefined, mode: "monolingual" };
  }
  return {
    ...bundle,
    source: bundle.source ?? { text: SOURCE_TEXT },
    mode: "bilingual",
  };
}

function allFeaturesOn(f: GuideConfig["features"]): boolean {
  return (
    f.lint &&
    f.glossary &&
    f.segments &&
    f.reviewLog &&
    f.versionHistory &&
    f.ai
  );
}

/**
 * The `features` prop to pass. When every flag is on, returning `undefined`
 * matches the package's own convention (omitting `features` = full surface);
 * any flag off returns the explicit object (unlisted flags default off).
 */
export function featuresProp(config: GuideConfig): FeatureFlags | undefined {
  return allFeaturesOn(config.features) ? undefined : config.features;
}

/** The copy-paste JSX snippet matching the current config (editor + wrapper). */
export function buildSnippet(config: GuideConfig): string {
  const props: string[] = [
    "bundle={bundle}",
    "onBundleChange={setBundle}",
    `variant="${config.variant}"`,
  ];

  const feats = featuresProp(config);
  if (feats) {
    const entries = Object.entries(feats)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
    props.push(`features={{ ${entries} }}`);
  }
  if (config.aiAdapter) props.push("adapters={{ translate }}");
  if (config.readOnly) props.push("readOnly");

  const indentedProps = props.map((p) => `    ${p}`).join("\n");
  const height = config.height === "viewport" ? `"100vh"` : `${config.height}`;
  const classAttr = config.theme === "dark" ? ` className="dark"` : "";

  return [
    `import { SkrebeEditor } from "@papia/skrebe-editor";`,
    `import "@papia/skrebe-editor/styles.css";`,
    ``,
    `<div${classAttr} style={{ height: ${height} }}>`,
    `  <SkrebeEditor`,
    indentedProps,
    `  />`,
    `</div>`,
  ].join("\n");
}
