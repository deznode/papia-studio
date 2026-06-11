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
