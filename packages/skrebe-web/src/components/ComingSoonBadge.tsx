import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/** Small neutral pill marking a nav destination that is not available yet. */
export function ComingSoonBadge(): ReactNode {
  const t = useTranslations("appNav");
  return (
    <span className="ml-1 rounded-full bg-background-tertiary px-1.5 py-0.5 text-[10px] leading-none font-medium whitespace-nowrap text-foreground-faint">
      {t("comingSoon")}
    </span>
  );
}
