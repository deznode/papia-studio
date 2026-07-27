import type { ReactNode } from "react";
import { AlertTriangle, Info, Lightbulb, Lock } from "lucide-react";

export type CalloutType = "tip" | "warning" | "note" | "constraint";

interface CalloutProps {
  type?: CalloutType;
  title?: string;
  children: ReactNode;
}

const variants: Record<
  CalloutType,
  { icon: typeof Info; container: string; label: string }
> = {
  tip: {
    icon: Lightbulb,
    container: "border-primary/30 bg-primary/5 text-foreground",
    label: "Tip",
  },
  warning: {
    icon: AlertTriangle,
    container: "border-warning/40 bg-warning/10 text-foreground",
    label: "Warning",
  },
  note: {
    icon: Info,
    container: "border-border bg-background-secondary text-foreground",
    label: "Note",
  },
  constraint: {
    icon: Lock,
    container: "border-destructive/30 bg-destructive/5 text-foreground",
    label: "Constraint",
  },
};

export function Callout({ type = "note", title, children }: CalloutProps) {
  const v = variants[type];
  const Icon = v.icon;
  return (
    <aside
      className={`my-6 flex gap-3 rounded-lg border px-4 py-3 ${v.container}`}
    >
      <Icon className="mt-1 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{title ?? v.label}</div>
        <div className="prose-callout text-sm [&>*:first-child]:mt-1 [&>*:last-child]:mb-0">
          {children}
        </div>
      </div>
    </aside>
  );
}
