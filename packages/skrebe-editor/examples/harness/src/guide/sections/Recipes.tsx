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
