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
