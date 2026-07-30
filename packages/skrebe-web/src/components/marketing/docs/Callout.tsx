import type { ReactNode } from "react";
import { AlertTriangle, Info, Lightbulb } from "lucide-react";

export type CalloutType = "tip" | "warning" | "note" | "constraint";

interface CalloutProps {
  type?: CalloutType;
  title?: string;
  children: ReactNode;
}

/**
 * The design defines three variants; the prop keeps all four.
 *
 * `constraint` maps onto the warning treatment rather than inventing a fourth
 * visual the design does not specify. Nothing in `content/docs/` uses it today
 * — and because the prop signature is unchanged, none of the 15 existing
 * usages across 8 MDX files needed editing.
 */
/** Shared, so retuning the warning treatment cannot leave `constraint` behind. */
const WARNING_TREATMENT = {
  icon: AlertTriangle,
  container: "border-l-warning bg-warning/6",
} as const;

const variants: Record<
  CalloutType,
  { icon: typeof Info; container: string; label: string }
> = {
  tip: {
    icon: Lightbulb,
    container: "border-l-primary bg-primary/4",
    label: "Tip",
  },
  warning: { ...WARNING_TREATMENT, label: "Warning" },
  note: {
    icon: Info,
    container: "border-l-border-muted bg-background-secondary",
    label: "Note",
  },
  constraint: { ...WARNING_TREATMENT, label: "Constraint" },
};

export function Callout({ type = "note", title, children }: CalloutProps) {
  const v = variants[type];
  const Icon = v.icon;
  return (
    <aside
      className={`my-6 flex gap-3 rounded-lg border border-l-[3px] border-border px-[18px] py-4 text-foreground ${v.container}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-semibold">{title ?? v.label}</div>
        <div className="prose-callout text-[14px] leading-[1.6] text-foreground-muted [&>*:first-child]:mt-1 [&>*:last-child]:mb-0">
          {children}
        </div>
      </div>
    </aside>
  );
}
