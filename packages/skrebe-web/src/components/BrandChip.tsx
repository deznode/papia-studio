import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";

interface BrandChipProps {
  /**
   * `full` is the C1 lockup (K · wordmark · divider · tagline · flag bar) used
   * in the studio top chrome. Layers shed responsively (tagline → flag →
   * wordmark → K) per the responsive ladder.
   *
   * `compact` is K + wordmark only — used in dense workbench chrome (editor
   * Header) where the full C1 would crowd the 56px bar.
   */
  variant?: "full" | "compact";
}

/**
 * R2 umbrella chip — "Papia Studio" identity rendered on every app route.
 *
 * Anatomy (full): K mark · two-line column (wordmark + divider + italic
 * tagline, then 4:1:1 flag bar). Clicking the chip routes to `/` (the public
 * marketing landing), so the brand mark always returns to the top-of-funnel
 * home page from anywhere in the app. The flag bar is decorative-only per
 * the FlagBar reservation.
 */
export function BrandChip({ variant = "full" }: BrandChipProps): ReactNode {
  const t = useTranslations("appNav");

  return (
    <Link
      href="/"
      aria-label={t("brandHome")}
      className="-mx-2 flex min-h-11 shrink-0 items-center gap-[9px] rounded-md px-2 py-[5px] transition-colors hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      <SkrebeIcon className="h-7 w-7 shrink-0 rounded-md shadow-sm" />

      <div className="hidden min-[440px]:flex min-[440px]:flex-col min-[440px]:gap-[4px]">
        <div className="flex items-center gap-2 leading-none whitespace-nowrap">
          <span className="text-[16px] tracking-[-0.01em] text-foreground">
            <span className="font-extrabold">Papia</span>
            <span className="font-medium text-foreground-muted"> Studio</span>
          </span>

          {variant === "full" && (
            <>
              <span
                aria-hidden="true"
                className="hidden h-[14px] w-px shrink-0 self-stretch bg-border md:inline-block"
              />
              <span className="hidden text-[12.5px] text-foreground-faint italic md:inline">
                Bu ta papia. Nu ta skrebe.
              </span>
            </>
          )}
        </div>

        {variant === "full" && (
          <span
            aria-hidden="true"
            className="hidden h-[3px] w-[104px] overflow-hidden rounded-[1px] sm:flex"
          >
            <span
              className="grow-[4]"
              style={{ background: "var(--flag-blue, #2B4ACB)" }}
            />
            <span
              className="grow"
              style={{ background: "var(--flag-gold, #E5C24B)" }}
            />
            <span
              className="grow"
              style={{ background: "var(--flag-red, #C0392B)" }}
            />
          </span>
        )}
      </div>
    </Link>
  );
}
