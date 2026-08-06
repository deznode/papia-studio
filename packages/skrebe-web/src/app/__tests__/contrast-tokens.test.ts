import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * WCAG 1.4.3 AA contrast gate for the foreground/surface token pairs
 * (spec 065 FR-005 / finding `A11Y-3`).
 *
 * This test reads the values out of `globals.css` rather than asserting
 * hardcoded numbers. That is the whole point: a test with baked-in expectations
 * stops protecting anything the moment someone edits the tokens, and correct
 * token values ARE the deliverable here.
 *
 * ## Why the review's browser measurements can be reproduced offline
 *
 * `oklch()` converts to linear sRGB analytically, and WCAG relative luminance
 * is a weighted sum of *linear* channels — so no rendering engine is needed.
 * The "colour math" suite below pins the conversion against a ratio measured
 * in a real browser on 2026-08-04; if the maths ever drifts, that assertion
 * fails before any of the token assertions do.
 *
 * Confirmed against three independent in-browser measurements from the review:
 * reverting light `--foreground-faint` to its old `oklch(0.6)` makes this file
 * report 3.95 / 3.78 / 3.62 on background / -secondary / -tertiary, matching
 * the review's reported figures for dataset counts, section eyebrows and key
 * hints respectively.
 */

const CSS_PATH = fileURLToPath(new URL("../globals.css", import.meta.url));
const CSS = readFileSync(CSS_PATH, "utf8");

const WCAG_AA_NORMAL_TEXT = 4.5;

/**
 * Minimum separation in oklch L between adjacent foreground levels. Raising
 * `--foreground-faint` to clear 4.5:1 walks it toward `--foreground-muted`;
 * this keeps a future retune from quietly flattening the three-level hierarchy
 * into two.
 */
const MIN_HIERARCHY_GAP_L = 0.08;

const FOREGROUND_TOKENS = ["--foreground-muted", "--foreground-faint"] as const;
const SURFACE_TOKENS = [
  "--background",
  "--background-secondary",
  "--background-tertiary",
  "--card",
] as const;

/**
 * Surfaces that only SOME foregrounds are cleared for, checked on top of the
 * full `FOREGROUND_TOKENS × SURFACE_TOKENS` grid.
 *
 * `--primary-muted` is the selected-row tint in the dictionary and glossary
 * lists. It is light enough that `--foreground-muted` clears 4.5:1 on it but
 * `--foreground-faint` does not (measured 4.06:1 in light mode) — so faint is
 * deliberately absent here, and every faint site on a selectable row steps up
 * to muted while selected: `DictionaryListRow`'s POS label, and
 * `GlossaryListRow`'s ×N multi-hit count and em-dash empty state. Adding faint
 * to this list would be asserting a rule the design does not follow.
 *
 * That step-up is a token-*usage* rule this file cannot enforce — it proves
 * which pairs are legal, not that components pick legal ones. The component
 * guard lives in `components/__tests__/selected-row-contrast.test.tsx`.
 */
const EXTRA_PAIRS = [
  { fg: "--foreground-muted", bg: "--primary-muted" },
] as const;

/**
 * Theme blocks in cascade order. Each inherits from its parent, so a block
 * that omits a token resolves to the parent's value — which is exactly how the
 * brand themes are expected to pick up `.dark`'s corrected muted/faint.
 */
const THEMES: ReadonlyArray<{ selector: string; inherits: string | null }> = [
  { selector: ":root", inherits: null },
  { selector: ".dark", inherits: ":root" },
  { selector: '.dark[data-brand="deznode"]', inherits: ".dark" },
  { selector: '.dark[data-brand="kabuverdianu"]', inherits: ".dark" },
  { selector: '.dark[data-brand="atlantic"]', inherits: ".dark" },
];

// ──────────────────────────────────────────────────────────────────────
// Colour math
// ──────────────────────────────────────────────────────────────────────

interface Oklch {
  l: number;
  c: number;
  h: number;
}

/** Oklch → linear sRGB (Björn Ottosson's constants). Channels may fall
 *  outside [0,1] for out-of-gamut colours; callers clamp. */
function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const lCbrt = l + 0.3963377774 * a + 0.2158037573 * b;
  const mCbrt = l - 0.1055613458 * a - 0.0638541728 * b;
  const sCbrt = l - 0.0894841775 * a - 1.291485548 * b;

  const lLms = lCbrt ** 3;
  const mLms = mCbrt ** 3;
  const sLms = sCbrt ** 3;

  return [
    4.0767416621 * lLms - 3.3077115913 * mLms + 0.2309699292 * sLms,
    -1.2684380046 * lLms + 2.6097574011 * mLms - 0.3413193965 * sLms,
    -0.0041960863 * lLms - 0.7034186147 * mLms + 1.707614701 * sLms,
  ];
}

/** WCAG 2.x relative luminance. Inputs are already linear, so the sRGB
 *  gamma-decode step is skipped — only the channel weighting applies. */
function relativeLuminance(color: Oklch): number {
  const [r, g, b] = oklchToLinearRgb(color);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return 0.2126 * clamp(r) + 0.7152 * clamp(g) + 0.0722 * clamp(b);
}

function contrastRatio(a: Oklch, b: Oklch): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x
  );
  return (hi! + 0.05) / (lo! + 0.05);
}

// ──────────────────────────────────────────────────────────────────────
// CSS parsing
// ──────────────────────────────────────────────────────────────────────

/** Body of the FIRST rule with this exact selector. Brace-counted rather than
 *  regex-matched so nested at-rules can't truncate a block early. Taking the
 *  first occurrence matters: `globals.css` has a second `:root` further down
 *  holding layout tokens, which must not shadow the colour block. */
function blockBody(selector: string): string {
  const start = CSS.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`Selector not found in globals.css: ${selector}`);
  }
  let depth = 0;
  for (let i = CSS.indexOf("{", start); i < CSS.length; i++) {
    if (CSS[i] === "{") depth++;
    else if (CSS[i] === "}" && --depth === 0) {
      return CSS.slice(CSS.indexOf("{", start) + 1, i);
    }
  }
  throw new Error(`Unterminated block for selector: ${selector}`);
}

/** Literal `oklch(L C H)` declarations only. Anything relative
 *  (`oklch(from …)`) or non-oklch is skipped — those are accents and overlays,
 *  not the flat surface/foreground pairs this gate covers. */
function parseTokens(body: string): Map<string, Oklch> {
  const out = new Map<string, Oklch>();
  const re = /--([\w-]+):\s*oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)\s*;/g;
  for (const m of body.matchAll(re)) {
    out.set(`--${m[1]}`, {
      l: Number(m[2]),
      c: Number(m[3]),
      h: Number(m[4]),
    });
  }
  return out;
}

const PARSED = new Map<string, Map<string, Oklch>>(
  THEMES.map((t) => [t.selector, parseTokens(blockBody(t.selector))])
);

/** Resolve a token for a theme, walking up the inheritance chain. */
function resolve(selector: string, token: string): Oklch {
  let current: string | null = selector;
  while (current) {
    const hit = PARSED.get(current)?.get(token);
    if (hit) return hit;
    current = THEMES.find((t) => t.selector === current)?.inherits ?? null;
  }
  throw new Error(`Token ${token} unresolved for ${selector}`);
}

// ──────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────

describe("globals.css colour math", () => {
  it("reproduces the browser-measured 3.95:1 for oklch(0.6) on white", () => {
    // Anchor from the 2026-08-04 UX review, measured live in Chrome against
    // the then-current light `--foreground-faint`. Pins the conversion so a
    // regression in the maths surfaces here and not as a false pass below.
    const ratio = contrastRatio({ l: 0.6, c: 0, h: 0 }, { l: 1, c: 0, h: 0 });
    expect(ratio).toBeCloseTo(3.95, 2);
  });
});

describe.each(THEMES.map((t) => t.selector))(
  "WCAG 1.4.3 AA — %s",
  (selector) => {
    it.each([
      ...FOREGROUND_TOKENS.flatMap((fg) =>
        SURFACE_TOKENS.map((bg) => [fg, bg] as const)
      ),
      ...EXTRA_PAIRS.map((p) => [p.fg, p.bg] as const),
    ])("%s on %s meets 4.5:1", (fg, bg) => {
      const ratio = contrastRatio(resolve(selector, fg), resolve(selector, bg));
      expect(
        ratio,
        `${fg} on ${bg} in ${selector} is ${ratio.toFixed(2)}:1`
      ).toBeGreaterThanOrEqual(WCAG_AA_NORMAL_TEXT);
    });

    it("keeps foreground / muted / faint perceptually distinct", () => {
      const fg = resolve(selector, "--foreground").l;
      const muted = resolve(selector, "--foreground-muted").l;
      const faint = resolve(selector, "--foreground-faint").l;

      // Light themes darken toward the foreground; dark themes lighten toward
      // it. Ordering is direction-dependent, separation is not.
      expect(Math.abs(fg - muted)).toBeGreaterThanOrEqual(MIN_HIERARCHY_GAP_L);
      expect(Math.abs(muted - faint)).toBeGreaterThanOrEqual(
        MIN_HIERARCHY_GAP_L
      );
      const descending = fg > muted && muted > faint;
      const ascending = fg < muted && muted < faint;
      expect(
        descending || ascending,
        `hierarchy inverted in ${selector}: fg=${fg} muted=${muted} faint=${faint}`
      ).toBe(true);
    });
  }
);
