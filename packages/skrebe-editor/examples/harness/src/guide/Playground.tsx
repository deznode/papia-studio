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
