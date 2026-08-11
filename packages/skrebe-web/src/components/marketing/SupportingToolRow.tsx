import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { SupportingTool } from "./tools";

const ACTION_CLASS =
  "text-[14px] font-semibold text-primary transition-colors duration-150 ease-out hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

/** One of the four tools that support the two that do the work. */
export function SupportingToolRow({ tool }: { tool: SupportingTool }) {
  // Scoped to this row's own slice of the catalog, so the leaves below are
  // bare names rather than a hand-built prefix. `id` is the catalog key.
  const t = useTranslations(`tools.supporting.${tool.id}`);
  const { Mark, action } = tool;

  return (
    <div
      data-tool-row={tool.id}
      className="flex flex-wrap items-center gap-3.5 bg-background px-5 py-4 transition-colors duration-150 ease-out hover:bg-background-tertiary"
    >
      <Mark className="size-6 shrink-0" />
      <h3 className="min-w-[150px] text-[15px] font-semibold">{t("name")}</h3>
      <p className="flex-[1_1_220px] text-[14px] text-foreground-muted">
        {t("description")}
      </p>

      {action.kind === "code" ? (
        // Not a link — it is a command to copy, so it is not translated either.
        // `min-w-0` is what makes the other three load-bearing: as a flex item
        // this blockifies, and without it `min-width: auto` pins the box to
        // min-content, so `max-w-full` and `overflow-x-auto` never engage and
        // the row widens the page at 320px — exactly the failure mode of the
        // audit's P1-1 `<pre>` bug.
        <code className="inline-block max-w-full min-w-0 overflow-x-auto rounded-[4px] bg-background-tertiary px-[9px] py-[5px] font-mono text-[12px] text-foreground">
          {action.text}
        </code>
      ) : action.external ? (
        <a
          href={action.href}
          target="_blank"
          rel="noopener noreferrer"
          className={ACTION_CLASS}
        >
          {t("action")}
        </a>
      ) : (
        <Link href={action.href} className={ACTION_CLASS}>
          {t("action")}
        </Link>
      )}
    </div>
  );
}
