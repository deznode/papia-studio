import { cn } from "@/lib/utils";
import type { TextRun } from "@/components/marketing/content";

/**
 * The typographic treatment each `mark` selects. `mono` is a `<code>` because
 * the letters under discussion are being quoted as letters, not styled.
 */
const MARKS = {
  mono: { Tag: "code", className: "font-mono" },
  em: { Tag: "em", className: "" },
} as const;

/**
 * Renders a pre-split run of text, some of it marked.
 *
 * The orthography card and the "how it works" severity rows both set fragments
 * of a sentence in mono — before this they carried two different data shapes
 * and two inline renderers, which is two places for the same idea to drift.
 *
 * `markClassName` applies to the marked fragments only; the severity rows lift
 * theirs to full-strength `foreground` against muted surrounding text.
 */
export function Runs({
  runs,
  markClassName,
}: {
  runs: readonly TextRun[];
  markClassName?: string;
}) {
  return (
    <>
      {runs.map((run, i) => {
        if (!run.mark) return <span key={i}>{run.text}</span>;
        const { Tag, className } = MARKS[run.mark];
        return (
          <Tag key={i} className={cn(className, markClassName)}>
            {run.text}
          </Tag>
        );
      })}
    </>
  );
}
