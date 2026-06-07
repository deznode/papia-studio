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
