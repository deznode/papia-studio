import { useTranslations } from "next-intl";
import { CONTAINER, GUTTER } from "./content";
import { FEATURED_TOOLS, SUPPORTING_TOOLS, type FeaturedToolId } from "./tools";
import { FeaturedToolCard } from "./FeaturedToolCard";
import { SupportingToolRow } from "./SupportingToolRow";
import { HairlineRows } from "./primitives/HairlineGrid";

/**
 * Layout, not content — which is why it lives here and not in `tools.ts`.
 * Skrebe is given the wider basis so it reads as the flagship even before the
 * chip is noticed.
 *
 * Keyed by `FeaturedToolId` rather than `string`: a renamed id is then a type
 * error, instead of a card silently losing its flex basis at runtime.
 */
const FEATURED_FLEX: Record<FeaturedToolId, string> = {
  skrebe: "flex-[1.3_1_380px]",
  "papia-asr": "flex-[1_1_320px]",
};

/** The tiered tool grid. Replaces the flat, scattered six-card ToolGrid. */
export function StudioGrid() {
  const t = useTranslations("studio");

  return (
    <section
      id="tools"
      className={`${CONTAINER} ${GUTTER} py-[clamp(48px,7vw,80px)]`}
    >
      <div className="mb-[clamp(24px,3vw,34px)] flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-[clamp(24px,3vw,30px)] font-bold tracking-[-0.025em]">
          {t("heading")}
        </h2>
        <span className="text-[13px] text-foreground-faint">{t("sub")}</span>
      </div>

      <div className="flex flex-wrap gap-[clamp(16px,2.5vw,20px)]">
        {FEATURED_TOOLS.map((tool) => (
          <FeaturedToolCard
            key={tool.id}
            tool={tool}
            className={FEATURED_FLEX[tool.id]}
          />
        ))}
      </div>

      <HairlineRows className="mt-[clamp(16px,2.5vw,20px)]">
        {SUPPORTING_TOOLS.map((tool) => (
          <SupportingToolRow key={tool.id} tool={tool} />
        ))}
      </HairlineRows>
    </section>
  );
}
