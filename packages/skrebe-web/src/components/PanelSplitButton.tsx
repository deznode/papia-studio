"use client";

import { useTranslations } from "next-intl";
import { Columns2 } from "lucide-react";

/**
 * Option C split affordance, rendered inside a panel header's action-button
 * group (left of the panel's own Add/close buttons). Sized to match
 * `PanelIconButton`, its sibling in every header. Active (filled) when a
 * secondary pane / chooser is open.
 */
export function PanelSplitButton({
  isActive,
  onClick,
}: {
  isActive: boolean;
  onClick: () => void;
}) {
  const t = useTranslations("panels");
  const label = t("splitButton");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      aria-label={label}
      title={label}
      className={`rounded-md p-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
        isActive
          ? "bg-[oklch(from_var(--primary)_l_c_h_/_0.1)] text-primary"
          : "text-foreground-muted hover:bg-background-secondary hover:text-foreground"
      }`}
    >
      <Columns2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
