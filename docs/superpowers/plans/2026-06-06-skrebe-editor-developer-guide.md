# SkrebeEditor Developer Guide + Live Playground — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grow `packages/skrebe-editor/examples/harness` into a single-page developer guide with a live `<SkrebeEditor>` playground (controls drive the real component; a copy-paste snippet stays in lockstep) plus install / props / recipes / theming sections.

**Architecture:** One shared `GuideConfig` state in `App` fans out to (a) the live editor, (b) a generated JSX snippet, and (c) the controls. Pure functions (`buildBundle`, `applyMode`, `featuresProp`, `buildSnippet`) keep the editor and snippet from drifting and are unit-tested. The harness keeps consuming the **built** package (`dist/` + `exports` map + `styles.css`), so it remains the Playwright embeddable-contract gate.

**Tech Stack:** React 19, Vite 6, Vitest 4 (new to the harness), Playwright 1.57, the built `@papia/skrebe-editor` package.

**Spec:** `docs/superpowers/specs/2026-06-06-skrebe-editor-developer-guide-design.md`

---

## File structure

```
packages/skrebe-editor/examples/harness/
├── package.json            # MODIFY: add vitest devDep + "test" script
├── vitest.config.ts        # CREATE: node-env config for the pure-fn unit tests
├── src/
│   ├── App.tsx             # REWRITE: composes nav + Playground + sections; owns config+bundle
│   ├── bundle.ts           # KEEP (makeBundle stays; used by config seeds)
│   ├── guide.css           # CREATE: the guide PAGE's own chrome (not the package)
│   └── guide/
│       ├── config.ts            # CREATE: GuideConfig, DEFAULT_CONFIG, buildBundle, applyMode, featuresProp, buildSnippet
│       ├── config.test.ts       # CREATE: vitest unit tests for the pure builders
│       ├── CodeBlock.tsx        # CREATE: <pre> + Copy button
│       ├── Controls.tsx         # CREATE: mode/variant/flags/ai/readOnly/theme/height controls
│       ├── Playground.tsx       # CREATE: Controls + live <SkrebeEditor> + live snippet
│       └── sections/
│           ├── Install.tsx
│           ├── PropsReference.tsx
│           ├── Recipes.tsx
│           └── Theming.tsx
└── tests/
    └── harness.spec.ts     # MODIFY: drive new controls; keep readout testids; add new assertions
```

**Stable `data-testid` contract** (Playwright depends on these — do not rename):

| testid                                    | element                                 |
| ----------------------------------------- | --------------------------------------- |
| `editor-host`                             | wrapper div around `<SkrebeEditor>`     |
| `change-count`                            | onBundleChange counter readout          |
| `target-readout`                          | current target text readout             |
| `viewstate-readout`                       | captured view-state readout             |
| `capture-viewstate` / `restore-viewstate` | ref buttons                             |
| `ctl-mode`                                | mode select (`bilingual`/`monolingual`) |
| `ctl-variant`                             | variant select                          |
| `ctl-flag-lint` … `ctl-flag-ai`           | the six feature-flag checkboxes         |
| `ctl-ai-adapter`                          | "pass translate adapter" checkbox       |
| `ctl-readonly`                            | readOnly checkbox                       |
| `ctl-theme`                               | theme select (`light`/`dark`)           |
| `ctl-height`                              | height select                           |
| `code-snippet`                            | the live `<pre>` snippet                |
| `copy-snippet`                            | snippet Copy button                     |

---

## Task 1: Add a Vitest runner to the harness

The pure builders in `config.ts` need a unit-test runner. The harness has none yet.

**Files:**

- Modify: `packages/skrebe-editor/examples/harness/package.json`
- Create: `packages/skrebe-editor/examples/harness/vitest.config.ts`

- [ ] **Step 1: Add the vitest devDep + test script**

In `packages/skrebe-editor/examples/harness/package.json`, add `"test": "vitest run"` to `scripts` (after the `test:e2e:headed` line) and `"vitest": "^4.1.5"` to `devDependencies`. Final `scripts` block:

```jsonc
"scripts": {
  "build:pkg": "pnpm --filter @papia/skrebe-editor build",
  "dev": "vite",
  "preview": "vite preview",
  "build": "pnpm run build:pkg && vite build",
  "e2e:serve": "pnpm run build:pkg && vite --port 5180 --strictPort",
  "test:e2e": "playwright test",
  "test:e2e:headed": "playwright test --headed",
  "test": "vitest run"
}
```

Add to `devDependencies`:

```jsonc
"vitest": "^4.1.5"
```

- [ ] **Step 2: Create the vitest config (node env — the builders are pure)**

Create `packages/skrebe-editor/examples/harness/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

// The guide's pure builders (config.ts) have no DOM dependency — node env keeps
// them fast. Component tests live in the Playwright gate, not here.
export default defineConfig({
  test: {
    name: "skrebe-editor-harness",
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

- [ ] **Step 3: Install**

Run: `cd /home/jscosta/P/papia-studio && pnpm install`
Expected: completes; `@papia/skrebe-editor-harness` now has vitest. (A peer warning about `@vitejs/plugin-react` may appear — ignore; it is unrelated.)

- [ ] **Step 4: Verify the runner starts (no tests yet)**

Run: `pnpm --filter @papia/skrebe-editor-harness test`
Expected: vitest runs and reports **"No test files found"** (exit may be non-zero — that is fine; Task 2 adds the first test).

- [ ] **Step 5: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/package.json \
        packages/skrebe-editor/examples/harness/vitest.config.ts \
        pnpm-lock.yaml
git commit -m "test(repo): add vitest runner to skrebe-editor harness"
```

---

## Task 2: The pure config builders (`config.ts`) — TDD

This is the lockstep core: one `GuideConfig` produces both the live bundle and the code snippet.

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide/config.ts`
- Test: `packages/skrebe-editor/examples/harness/src/guide/config.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `packages/skrebe-editor/examples/harness/src/guide/config.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm --filter @papia/skrebe-editor-harness test`
Expected: FAIL — cannot resolve `./config` (module not created yet).

- [ ] **Step 3: Write `config.ts`**

Create `packages/skrebe-editor/examples/harness/src/guide/config.ts`:

```ts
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm --filter @papia/skrebe-editor-harness test`
Expected: PASS — all `config.test.ts` cases green.

- [ ] **Step 5: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide/config.ts \
        packages/skrebe-editor/examples/harness/src/guide/config.test.ts
git commit -m "feat(repo): guide config builders (bundle + snippet lockstep)"
```

---

## Task 3: CodeBlock component (Copy button)

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide/CodeBlock.tsx`

- [ ] **Step 1: Write the component**

Create `packages/skrebe-editor/examples/harness/src/guide/CodeBlock.tsx`:

```tsx
import { useState } from "react";

interface CodeBlockProps {
  code: string;
  /** data-testid for the <pre> (so Playwright can read snippet text). */
  testId?: string;
  /** data-testid for the Copy button. */
  copyTestId?: string;
}

/** A plain monospace code block with a Copy button. No syntax-highlighter dep. */
export function CodeBlock({ code, testId, copyTestId }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard may be blocked (e.g. headless without permission); ignore.
    }
  }

  return (
    <div className="guide-codeblock">
      <button
        type="button"
        className="guide-copy"
        data-testid={copyTestId}
        onClick={copy}
      >
        {copied ? "Copied" : "Copy"}
      </button>
      <pre data-testid={testId}>
        <code>{code}</code>
      </pre>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/jscosta/P/papia-studio/packages/skrebe-editor/examples/harness && pnpm exec tsc --noEmit`
Expected: exit 0 (no errors).

- [ ] **Step 3: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide/CodeBlock.tsx
git commit -m "feat(repo): guide CodeBlock with copy button"
```

---

## Task 4: Controls component

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide/Controls.tsx`

- [ ] **Step 1: Write the component**

Create `packages/skrebe-editor/examples/harness/src/guide/Controls.tsx`:

```tsx
import type { GuideConfig } from "./config";

interface ControlsProps {
  config: GuideConfig;
  onChange: (next: GuideConfig) => void;
}

const FLAG_KEYS: Array<keyof GuideConfig["features"]> = [
  "lint",
  "glossary",
  "segments",
  "reviewLog",
  "versionHistory",
  "ai",
];

/** The playground control panel. Every input drives one field of GuideConfig. */
export function Controls({ config, onChange }: ControlsProps) {
  const set = <K extends keyof GuideConfig>(key: K, value: GuideConfig[K]) =>
    onChange({ ...config, [key]: value });

  const setFlag = (key: keyof GuideConfig["features"], value: boolean) =>
    onChange({ ...config, features: { ...config.features, [key]: value } });

  return (
    <div className="guide-controls">
      <label>
        Mode
        <select
          data-testid="ctl-mode"
          value={config.mode}
          onChange={(e) => set("mode", e.target.value as GuideConfig["mode"])}
        >
          <option value="bilingual">bilingual</option>
          <option value="monolingual">monolingual</option>
        </select>
      </label>

      <label>
        Variant
        <select
          data-testid="ctl-variant"
          value={config.variant}
          onChange={(e) =>
            set("variant", e.target.value as GuideConfig["variant"])
          }
        >
          <option value="sotavento">sotavento</option>
          <option value="barlavento">barlavento</option>
          <option value="general">general</option>
        </select>
      </label>

      <label>
        Theme
        <select
          data-testid="ctl-theme"
          value={config.theme}
          onChange={(e) => set("theme", e.target.value as GuideConfig["theme"])}
        >
          <option value="light">light</option>
          <option value="dark">dark</option>
        </select>
      </label>

      <label>
        Height
        <select
          data-testid="ctl-height"
          value={String(config.height)}
          onChange={(e) => {
            const v = e.target.value;
            set(
              "height",
              v === "viewport" ? "viewport" : (Number(v) as 360 | 520 | 720)
            );
          }}
        >
          <option value="360">360</option>
          <option value="520">520</option>
          <option value="720">720</option>
          <option value="viewport">viewport</option>
        </select>
      </label>

      <fieldset className="guide-flags">
        <legend>features</legend>
        {FLAG_KEYS.map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              data-testid={`ctl-flag-${key}`}
              checked={config.features[key]}
              onChange={(e) => setFlag(key, e.target.checked)}
            />
            {key}
          </label>
        ))}
      </fieldset>

      <label>
        <input
          type="checkbox"
          data-testid="ctl-ai-adapter"
          checked={config.aiAdapter}
          onChange={(e) => set("aiAdapter", e.target.checked)}
        />
        pass translate adapter
      </label>

      <label>
        <input
          type="checkbox"
          data-testid="ctl-readonly"
          checked={config.readOnly}
          onChange={(e) => set("readOnly", e.target.checked)}
        />
        readOnly
      </label>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/jscosta/P/papia-studio/packages/skrebe-editor/examples/harness && pnpm exec tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide/Controls.tsx
git commit -m "feat(repo): guide playground controls"
```

---

## Task 5: Playground component

Composes the controls, the live editor, the readouts, and the live snippet. This is where editor and snippet stay in lockstep.

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide/Playground.tsx`

- [ ] **Step 1: Write the component**

Create `packages/skrebe-editor/examples/harness/src/guide/Playground.tsx`:

```tsx
import { useRef, useState } from "react";
import {
  SkrebeEditor,
  type SkrebeEditorHandle,
  type EditorViewState,
  type TranslateAdapter,
} from "@papia/skrebe-editor";
import type { DocumentBundle } from "@papia/text-core";
import {
  type GuideConfig,
  DEFAULT_CONFIG,
  buildBundle,
  applyMode,
  featuresProp,
  buildSnippet,
} from "./config";
import { Controls } from "./Controls";
import { CodeBlock } from "./CodeBlock";

// A fake translate adapter — honours the real contract (variant in, abortable,
// resolves a string) without a network. Presence is what FR-006 keys off.
const stubTranslate: TranslateAdapter = (text, { signal }) =>
  new Promise<string>((resolve, reject) => {
    const id = setTimeout(() => resolve(`[kriolu] ${text}`), 150);
    signal?.addEventListener("abort", () => {
      clearTimeout(id);
      reject(new DOMException("aborted", "AbortError"));
    });
  });

export function Playground() {
  const ref = useRef<SkrebeEditorHandle>(null);
  const [config, setConfig] = useState<GuideConfig>(DEFAULT_CONFIG);
  const [bundle, setBundle] = useState<DocumentBundle>(() =>
    buildBundle(DEFAULT_CONFIG)
  );
  const [changeCount, setChangeCount] = useState(0);
  const [captured, setCaptured] = useState<EditorViewState | null>(null);

  // Mode toggles transform the live bundle (preserving target edits); every
  // other control just updates config.
  function handleConfigChange(next: GuideConfig) {
    if (next.mode !== config.mode) {
      setBundle((b) => applyMode(b, next.mode));
    }
    setConfig(next);
  }

  function handleBundleChange(next: DocumentBundle) {
    setBundle(next);
    setChangeCount((n) => n + 1);
  }

  const height = config.height === "viewport" ? "100vh" : config.height;

  return (
    <section className="guide-playground">
      <Controls config={config} onChange={handleConfigChange} />

      <div className="guide-readouts">
        <span>
          onBundleChange calls: <b data-testid="change-count">{changeCount}</b>
        </span>
        <pre data-testid="target-readout">{bundle.target?.text ?? ""}</pre>
        <div className="guide-ref-row">
          <button
            type="button"
            data-testid="capture-viewstate"
            onClick={() => setCaptured(ref.current?.getViewState() ?? null)}
          >
            capture view state
          </button>
          <button
            type="button"
            data-testid="restore-viewstate"
            onClick={() => captured && ref.current?.setViewState(captured)}
          >
            restore view state
          </button>
          <pre data-testid="viewstate-readout">
            {captured ? JSON.stringify(captured) : "(none captured)"}
          </pre>
        </div>
      </div>

      <div
        className={config.theme === "dark" ? "dark" : undefined}
        data-testid="editor-host"
        style={{ height, border: "1px solid #ddd", borderRadius: 8 }}
      >
        <SkrebeEditor
          ref={ref}
          bundle={bundle}
          onBundleChange={handleBundleChange}
          variant={config.variant}
          features={featuresProp(config)}
          adapters={config.aiAdapter ? { translate: stubTranslate } : undefined}
          readOnly={config.readOnly}
        />
      </div>

      <CodeBlock
        code={buildSnippet(config)}
        testId="code-snippet"
        copyTestId="copy-snippet"
      />
    </section>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `cd /home/jscosta/P/papia-studio/packages/skrebe-editor/examples/harness && pnpm exec tsc --noEmit`
Expected: exit 0.

- [ ] **Step 3: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide/Playground.tsx
git commit -m "feat(repo): guide playground (live editor + lockstep snippet)"
```

---

## Task 6: Prose sections

Four static doc components. Each reuses `CodeBlock` for examples.

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide/sections/Install.tsx`
- Create: `packages/skrebe-editor/examples/harness/src/guide/sections/PropsReference.tsx`
- Create: `packages/skrebe-editor/examples/harness/src/guide/sections/Recipes.tsx`
- Create: `packages/skrebe-editor/examples/harness/src/guide/sections/Theming.tsx`

- [ ] **Step 1: Write `Install.tsx`**

```tsx
import { CodeBlock } from "../CodeBlock";

export function Install() {
  return (
    <section className="guide-section" id="install">
      <h2>Install</h2>
      <p>
        Add the package and its peer dependencies (React and CodeMirror are
        peers so the host dedupes a single copy), then import the stylesheet
        once.
      </p>
      <CodeBlock
        code={`pnpm add @papia/skrebe-editor

# peer dependencies (the host owns these versions)
pnpm add react react-dom \\
  @codemirror/state @codemirror/view @codemirror/autocomplete \\
  @codemirror/commands @codemirror/lang-markdown @codemirror/language`}
      />
      <p>Import the self-contained styles (no Tailwind config required):</p>
      <CodeBlock code={`import "@papia/skrebe-editor/styles.css";`} />
    </section>
  );
}
```

- [ ] **Step 2: Write `PropsReference.tsx`**

```tsx
interface Row {
  prop: string;
  type: string;
  def: string;
  note: string;
}

const ROWS: Row[] = [
  {
    prop: "bundle",
    type: "DocumentBundle",
    def: "—",
    note: "Required. The controlled document (host owns it).",
  },
  {
    prop: "onBundleChange",
    type: "(next) => void",
    def: "—",
    note: "Required. Called with the updated bundle on every edit.",
  },
  {
    prop: "variant",
    type: '"sotavento" | "barlavento" | "general"',
    def: "—",
    note: "Required. Dialect preference for linting.",
  },
  {
    prop: "onVariantChange",
    type: "(v) => void",
    def: "undefined",
    note: "Optional notifier; the prop stays the source of truth.",
  },
  {
    prop: "glossary",
    type: "EffectiveGlossaryEntry[]",
    def: "undefined",
    note: "Host-resolved glossary (run useEffectiveGlossary in the host).",
  },
  {
    prop: "saveStatus",
    type: "SaveStatus",
    def: "undefined",
    note: 'Host-reported. "host-managed" renders no indicator.',
  },
  {
    prop: "adapters",
    type: "{ translate?, suggest? }",
    def: "undefined",
    note: "Presence-driven: absent adapter hides its AI affordance.",
  },
  {
    prop: "features",
    type: "FeatureFlags",
    def: "all on (when omitted)",
    note: "Omit for the full surface; pass to narrow (unlisted = off; lint defaults true).",
  },
  {
    prop: "readOnly",
    type: "boolean",
    def: "false",
    note: "Disables all mutating affordances.",
  },
  {
    prop: "className",
    type: "string",
    def: "undefined",
    note: "Appended to the .skrebe-editor root.",
  },
  {
    prop: "ref",
    type: "SkrebeEditorHandle",
    def: "—",
    note: "get/setViewState for host autosave-on-switch (per-pane cursor + scroll).",
  },
];

export function PropsReference() {
  return (
    <section className="guide-section" id="props">
      <h2>Props reference</h2>
      <p>
        v0.1 is <b>controlled</b>: the host owns the bundle, persistence, and
        the autosave loop. (<code>store</code>/<code>bundleId</code> are typed
        but guarded off until v0.2.)
      </p>
      <table className="guide-props">
        <thead>
          <tr>
            <th>Prop</th>
            <th>Type</th>
            <th>Default</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r.prop}>
              <td>
                <code>{r.prop}</code>
              </td>
              <td>
                <code>{r.type}</code>
              </td>
              <td>{r.def}</td>
              <td>{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
```

- [ ] **Step 3: Write `Recipes.tsx`** (the five integration patterns)

```tsx
import { CodeBlock } from "../CodeBlock";

const CONTROLLED = `import { useState } from "react";
import { SkrebeEditor } from "@papia/skrebe-editor";
import type { DocumentBundle } from "@papia/text-core";
import "@papia/skrebe-editor/styles.css";

function Editor({ initial }: { initial: DocumentBundle }) {
  const [bundle, setBundle] = useState(initial);
  return (
    <div style={{ height: 600 }}>
      <SkrebeEditor bundle={bundle} onBundleChange={setBundle} variant="sotavento" />
    </div>
  );
}`;

const MONOLINGUAL = `// A single Kriolu pane (proofread mode) — no source, no divider.
const bundle: DocumentBundle = {
  version: "0.3",
  meta: { id, title, createdAt, updatedAt },
  target: { text: "Nha kriolu..." },
  mode: "monolingual",
  reviewLog: [],
  versions: [],
};

<SkrebeEditor bundle={bundle} onBundleChange={setBundle} variant="sotavento" />`;

const AI = `import { SkrebeEditor } from "@papia/skrebe-editor";
import {
  createTranslateAdapter,
  createSuggestAdapter,
} from "@papia/skrebe-editor/ai"; // only this subpath pulls @papia/llm-core

// A transport is yours — an HTTP route, llm-core, anything returning the shape.
const translate = createTranslateAdapter(async ({ text, variant, glossary, signal }) => {
  const res = await fetch("/api/translate", {
    method: "POST",
    body: JSON.stringify({ text, variant, glossary }),
    signal,
  });
  return { translation: (await res.json()).translation };
});

const suggest = createSuggestAdapter(async ({ text, variant, signal }) => {
  const res = await fetch("/api/suggest", { method: "POST", body: JSON.stringify({ text, variant }), signal });
  return await res.json(); // RawSuggestion[]
});

<SkrebeEditor
  bundle={bundle}
  onBundleChange={setBundle}
  variant="sotavento"
  adapters={{ translate, suggest }}
/>`;

const FS_HOST = `import { useRef } from "react";
import { SkrebeEditor } from "@papia/skrebe-editor";
import type { SkrebeEditorHandle, EditorViewState } from "@papia/skrebe-editor";

// Filesystem hosts capture/restore per-tab cursor + scroll across document
// switches via the imperative ref.
function FsHost() {
  const editor = useRef<SkrebeEditorHandle>(null);
  const stash = useRef<EditorViewState | null>(null);

  const onLeaveTab = () => { stash.current = editor.current?.getViewState() ?? null; };
  const onEnterTab = () => { if (stash.current) editor.current?.setViewState(stash.current); };

  return (
    <SkrebeEditor ref={editor} bundle={bundle} onBundleChange={writeToDisk} variant="sotavento" />
  );
}`;

const GLOSSARY = `import { mergeGlossaries, orderPresets } from "@papia/skrebe-editor";

// The host resolves the effective glossary (its Dexie/live-query stays in the
// host) and passes the merged result down as a plain prop.
const effective = mergeGlossaries({
  bundle: bundle.glossary,
  global: globalEntries,
  presets: orderPresets(installedPresets, priorityOrder),
});

<SkrebeEditor
  bundle={bundle}
  onBundleChange={setBundle}
  variant="sotavento"
  glossary={effective}
/>`;

export function Recipes() {
  return (
    <section className="guide-section" id="recipes">
      <h2>Recipes</h2>

      <h3>1. Minimal controlled</h3>
      <CodeBlock code={CONTROLLED} />

      <h3>2. Monolingual (proofread)</h3>
      <CodeBlock code={MONOLINGUAL} />

      <h3>3. AI translate &amp; suggest adapters</h3>
      <p>
        The <code>/ai</code> subpath is the only entry that pulls in{" "}
        <code>@papia/llm-core</code>.
      </p>
      <CodeBlock code={AI} />

      <h3>4. Filesystem host (per-tab view state)</h3>
      <CodeBlock code={FS_HOST} />

      <h3>5. Host-resolved glossary</h3>
      <CodeBlock code={GLOSSARY} />
    </section>
  );
}
```

- [ ] **Step 4: Write `Theming.tsx`**

```tsx
import { CodeBlock } from "../CodeBlock";

const TOKENS = `/* Tokens are scoped to .skrebe-editor (not :root), so overriding is local. */
.skrebe-editor {
  --primary: oklch(0.55 0.2 150);
  --background: #faf9f5;
  --border: #e5e5e5;
  --radius: 0.5rem;
}`;

const DARK = `/* Dark mode ships built in. Add .dark to the editor or any ancestor: */
<div className="dark">
  <SkrebeEditor bundle={bundle} onBundleChange={setBundle} variant="sotavento" />
</div>`;

export function Theming() {
  return (
    <section className="guide-section" id="theming">
      <h2>Theming</h2>
      <p>
        Override the CSS custom-property tokens under{" "}
        <code>.skrebe-editor</code>:
      </p>
      <CodeBlock code={TOKENS} />
      <p>Dark mode is a class toggle — no extra import:</p>
      <CodeBlock code={DARK} />
    </section>
  );
}
```

- [ ] **Step 5: Typecheck**

Run: `cd /home/jscosta/P/papia-studio/packages/skrebe-editor/examples/harness && pnpm exec tsc --noEmit`
Expected: exit 0.

- [ ] **Step 6: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide/sections
git commit -m "feat(repo): guide prose sections (install, props, recipes, theming)"
```

---

## Task 7: Page chrome (`guide.css`) + `App.tsx` rewrite

**Files:**

- Create: `packages/skrebe-editor/examples/harness/src/guide.css`
- Rewrite: `packages/skrebe-editor/examples/harness/src/App.tsx`

- [ ] **Step 1: Write `guide.css`** (the page's own chrome — distinct from the package's `styles.css`)

```css
/* Guide PAGE chrome. The editor itself is styled by @papia/skrebe-editor/styles.css. */
.guide-root {
  font:
    14px/1.5 system-ui,
    sans-serif;
  color: #1a1a1a;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 16px 96px;
}
.guide-root h1 {
  font-size: 22px;
  margin: 0 0 4px;
}
.guide-root h2 {
  font-size: 18px;
  margin: 32px 0 8px;
}
.guide-root h3 {
  font-size: 15px;
  margin: 20px 0 6px;
}
.guide-lede {
  color: #555;
  margin: 0 0 16px;
}

.guide-nav {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  margin: 0 0 16px;
  font-size: 13px;
}
.guide-nav a {
  color: #2b4acb;
  text-decoration: none;
}

.guide-controls {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  align-items: center;
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid #ccc;
  border-radius: 8px;
}
.guide-controls label {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.guide-flags {
  display: inline-flex;
  gap: 10px;
  flex-wrap: wrap;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 6px 10px;
}
.guide-flags legend {
  font-size: 12px;
  color: #777;
}

.guide-readouts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}
.guide-readouts pre,
.guide-codeblock pre {
  background: #f6f6f6;
  padding: 8px;
  border-radius: 6px;
  margin: 0;
  overflow: auto;
}
.guide-ref-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.guide-codeblock {
  position: relative;
  margin: 8px 0;
}
.guide-copy {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 12px;
  padding: 2px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  background: #fff;
  cursor: pointer;
}

.guide-section {
  border-top: 1px solid #eee;
  padding-top: 8px;
}
.guide-props {
  border-collapse: collapse;
  width: 100%;
  font-size: 13px;
}
.guide-props th,
.guide-props td {
  border: 1px solid #e5e5e5;
  padding: 6px 8px;
  text-align: left;
  vertical-align: top;
}
.guide-props th {
  background: #f6f6f6;
}
```

- [ ] **Step 2: Rewrite `App.tsx`**

Replace the entire contents of `packages/skrebe-editor/examples/harness/src/App.tsx` with:

```tsx
import "./guide.css";
import { Playground } from "./guide/Playground";
import { Install } from "./guide/sections/Install";
import { PropsReference } from "./guide/sections/PropsReference";
import { Recipes } from "./guide/sections/Recipes";
import { Theming } from "./guide/sections/Theming";

/**
 * Developer guide + live playground for `@papia/skrebe-editor`.
 *
 * Consumes the BUILT package (dist + exports map + styles.css) exactly like an
 * external embedder. Also the Playwright embeddable-contract gate.
 */
export function App() {
  return (
    <div className="guide-root">
      <h1>@papia/skrebe-editor</h1>
      <p className="guide-lede">
        Embeddable Kriolu (ALUPEC) document editor — live playground +
        integration guide.
      </p>

      <nav className="guide-nav">
        <a href="#install">Install</a>
        <a href="#props">Props</a>
        <a href="#recipes">Recipes</a>
        <a href="#theming">Theming</a>
      </nav>

      <Playground />
      <Install />
      <PropsReference />
      <Recipes />
      <Theming />
    </div>
  );
}
```

- [ ] **Step 3: Typecheck**

Run: `cd /home/jscosta/P/papia-studio/packages/skrebe-editor/examples/harness && pnpm exec tsc --noEmit`
Expected: exit 0.

- [ ] **Step 4: Smoke the build (the page compiles against the built package)**

Run: `pnpm --filter @papia/skrebe-editor-harness build`
Expected: exit 0 — package build + `vite build` both succeed.

- [ ] **Step 5: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/src/guide.css \
        packages/skrebe-editor/examples/harness/src/App.tsx
git commit -m "feat(repo): assemble skrebe-editor developer guide page"
```

---

## Task 8: Update the Playwright gate + run it green

The old spec drove `toggle-lint-only` / `toggle-ai` buttons that no longer exist. Rewrite it to drive the new controls, keep the readout testids, and add the new-behaviour assertions from the spec.

**Files:**

- Modify: `packages/skrebe-editor/examples/harness/tests/harness.spec.ts`

- [ ] **Step 1: Replace the spec**

Replace the entire contents of `packages/skrebe-editor/examples/harness/tests/harness.spec.ts` with:

```ts
import { test, expect } from "@playwright/test";

/**
 * Embeddable-contract gate for `@papia/skrebe-editor`, driven through the
 * developer-guide playground controls. Covers what jsdom unit tests cannot:
 * real CodeMirror behaviour, real CSS from styles.css, and the package exports
 * map resolving in a browser.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("FR-009: a bare consumer renders a styled editor from styles.css alone", async ({
  page,
}) => {
  await expect(page.locator(".skrebe-editor")).toBeVisible();
  const hasScopedRule = await page.evaluate(() =>
    [...document.styleSheets].some((sheet) => {
      try {
        return [...(sheet.cssRules ?? [])].some((r) =>
          r.cssText.includes(".skrebe-editor")
        );
      } catch {
        return false;
      }
    })
  );
  expect(hasScopedRule).toBe(true);
});

test("FR-002: typing in the target pane flows through onBundleChange", async ({
  page,
}) => {
  await expect(page.getByTestId("change-count")).toHaveText("0");
  await page.locator(".cm-content").last().click();
  await page.keyboard.type(" XYZ");
  await expect(page.getByTestId("change-count")).not.toHaveText("0");
  await expect(page.getByTestId("target-readout")).toContainText("XYZ");
});

test("FR-004: unchecking panel flags narrows the surface", async ({ page }) => {
  await expect(
    page.getByText("Glossary", { exact: false }).first()
  ).toBeVisible();
  await page.getByTestId("ctl-flag-glossary").uncheck();
  await page.getByTestId("ctl-flag-reviewLog").uncheck();
  await page.getByTestId("ctl-flag-versionHistory").uncheck();
  await expect(page.getByText("Glossary", { exact: false })).toHaveCount(0);
  await expect(page.getByText("Review Log", { exact: false })).toHaveCount(0);
  await expect(page.getByText("History", { exact: false })).toHaveCount(0);
  // lint stays → Issues panel remains
  await expect(
    page.getByText("Issues", { exact: false }).first()
  ).toBeVisible();
});

test("sidebar: turning every feature flag off removes the side panel entirely", async ({
  page,
}) => {
  for (const key of [
    "lint",
    "glossary",
    "segments",
    "reviewLog",
    "versionHistory",
    "ai",
  ]) {
    await page.getByTestId(`ctl-flag-${key}`).uncheck();
  }
  await expect(page.locator("aside")).toHaveCount(0);
});

test("FR-006: the AI affordance is presence-driven by the translate adapter", async ({
  page,
}) => {
  await expect(page.getByLabel("AI Draft")).toBeVisible();
  await page.getByTestId("ctl-ai-adapter").uncheck();
  await expect(page.getByLabel("AI Draft")).toHaveCount(0);
});

test("mode: monolingual renders a single pane with no divider", async ({
  page,
}) => {
  await expect(page.locator(".cm-content")).toHaveCount(2); // bilingual default
  await page.getByTestId("ctl-mode").selectOption("monolingual");
  await expect(page.locator(".cm-content")).toHaveCount(1);
  await expect(page.locator('[role="separator"]')).toHaveCount(0);
});

test("theme: dark wraps the editor in a .dark scope", async ({ page }) => {
  await page.getByTestId("ctl-theme").selectOption("dark");
  await expect(page.getByTestId("editor-host")).toHaveClass(/dark/);
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("FR-003: the imperative ref captures and restores view state", async ({
  page,
}) => {
  await page.locator(".cm-content").last().click();
  await page.getByTestId("capture-viewstate").click();
  await expect(page.getByTestId("viewstate-readout")).toContainText("target");
  await page.getByTestId("restore-viewstate").click();
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("snippet: the live code block tracks the controls", async ({ page }) => {
  // Full surface → no explicit features prop.
  await expect(page.getByTestId("code-snippet")).not.toContainText(
    "features={{"
  );
  await page.getByTestId("ctl-flag-glossary").uncheck();
  await expect(page.getByTestId("code-snippet")).toContainText("features={{");
  await expect(page.getByTestId("code-snippet")).toContainText(
    "glossary: false"
  );
  await expect(page.getByTestId("copy-snippet")).toBeVisible();
});

test("lint: the real text-core linter flags the forbidden ALUPEC diacritics", async ({
  page,
}) => {
  await expect(
    page.locator(".cm-lint-error, .cm-lint-warning, .cm-lint-info").first()
  ).toBeVisible();
});
```

- [ ] **Step 2: Run the full gate**

Run: `pnpm --filter @papia/skrebe-editor-harness test:e2e`
Expected: all tests pass (the `webServer` rebuilds the package, then serves Vite). If the monolingual or sidebar assertion fails, inspect the live page with `pnpm --filter @papia/skrebe-editor-harness test:e2e:headed` and adjust the selector to the real DOM — do not weaken the assertion's intent.

- [ ] **Step 3: Run the unit tests too (guard against regressions)**

Run: `pnpm --filter @papia/skrebe-editor-harness test`
Expected: `config.test.ts` PASS.

- [ ] **Step 4: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/tests/harness.spec.ts
git commit -m "test(repo): drive embeddable gate through the guide playground"
```

---

## Task 9: Refresh the harness README

The README still describes the old bare harness. Point it at the guide.

**Files:**

- Modify: `packages/skrebe-editor/examples/harness/README.md`

- [ ] **Step 1: Update the "Why this exists" + run instructions**

Replace the README body so it describes the developer guide. Keep the run commands accurate:

```markdown
# @papia/skrebe-editor — developer guide & playground

A Vite app that consumes the **built** `@papia/skrebe-editor` package exactly
like an external embedder (its `exports` map → `dist/`, `styles.css`, and
react/CodeMirror as peer deps). It serves two purposes:

1. **Developer guide** — a live `<SkrebeEditor>` playground (controls drive the
   real component; a copy-paste snippet stays in lockstep) plus install, props
   reference, integration recipes, and theming sections.
2. **Embeddable-contract gate** — the Playwright suite asserts the component
   behaves correctly in a real browser (skrebe-web consumes the
   `useSkrebeController` hook, not `<SkrebeEditor>`, so this is the component's
   only end-to-end coverage).

## Run it

\`\`\`bash

# from the repo root

pnpm install

# live guide in a browser (rebuilds the package, serves :5180)

pnpm dev:editor-harness

# the gate (builds the package, starts Vite, runs Playwright)

pnpm test:editor-harness

# the pure-builder unit tests

pnpm --filter @papia/skrebe-editor-harness test
\`\`\`

## What the gate asserts

| Test                                   | Requirement |
| -------------------------------------- | ----------- |
| styled from styles.css alone           | FR-009      |
| typing flows through onBundleChange    | FR-002      |
| unchecking flags narrows the surface   | FR-004      |
| all flags off → no sidebar             | layout      |
| AI affordance presence-driven          | FR-006      |
| monolingual → single pane, no divider  | layout      |
| dark theme wraps in .dark              | theming     |
| ref captures/restores view state       | FR-003      |
| live snippet tracks the controls       | lockstep    |
| real linter flags forbidden diacritics | lint path   |
```

- [ ] **Step 2: Commit**

```bash
cd /home/jscosta/P/papia-studio
git add packages/skrebe-editor/examples/harness/README.md
git commit -m "docs(repo): point harness README at the developer guide"
```

---

## Self-review notes

- **Spec coverage:** page shape (guide + playground) → Tasks 5–7; live snippet → Tasks 2/5; in-harness/built-package → unchanged Vite setup; full integration patterns → Task 6 Recipes (controlled, mono, AI `/ai`, FS-ref, glossary) + Theming; controls table → Task 4; props reference → Task 6; testing (unit + extended E2E) → Tasks 2 & 8. All spec sections map to tasks.
- **Type consistency:** `GuideConfig`, `buildBundle`, `applyMode`, `featuresProp`, `buildSnippet` defined in Task 2 and consumed verbatim in Tasks 4–5. `featuresProp` returns `FeatureFlags | undefined` (matches `<SkrebeEditor features>`). `createTranslateAdapter` transport shape in the Recipe matches `src/adapters/ai.ts` (`{ text, variant, glossary, signal } → { translation }`).
- **Default-config note:** `DEFAULT_CONFIG` has all flags on → `featuresProp` returns `undefined` → the live editor and the snippet both render the full surface with no `features` prop. The FR-004 and snippet tests start from that state.
- **Gate continuity:** readout/ref testids (`change-count`, `target-readout`, `viewstate-readout`, `capture-viewstate`, `restore-viewstate`, `editor-host`) are preserved; control testids are new and the spec is updated in lockstep (Task 8).

```

```
