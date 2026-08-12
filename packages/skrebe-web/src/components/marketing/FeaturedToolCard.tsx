import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { FeaturedTool } from "./tools";
import { Chip } from "./primitives/Chip";
import { CtaLink } from "./primitives/CtaLink";
import { HoverCard } from "./primitives/HoverCard";
import { Waveform } from "./Waveform";

/**
 * One of the two tools that do the work.
 *
 * No rotation, no scatter transform — the old ToolGrid's stickers made every
 * card look like an afterthought and gave no hover affordance (audit P2-3).
 * The lift comes from `HoverCard`'s border + elevation change instead.
 */
export function FeaturedToolCard({
  tool,
  className,
}: {
  tool: FeaturedTool;
  className?: string;
}) {
  // Two scopes: this card's own slice, and the shared `flagship`/`audiences`
  // labels that every featured card draws from. `id` is the catalog key.
  const t = useTranslations(`tools.featured.${tool.id}`);
  const tShared = useTranslations("tools");
  const { Mark } = tool;

  return (
    <HoverCard
      shadow
      data-tool-card={tool.id}
      className={cn("flex flex-col p-[clamp(22px,3vw,28px)]", className)}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <Mark className="size-[34px] shrink-0" />
        <h3 className="text-[19px] font-bold tracking-[-0.015em]">
          {t("name")}
        </h3>
        {tool.flagship ? (
          <Chip variant="flagship">{tShared("flagship")}</Chip>
        ) : null}
      </div>

      <p className="mt-3.5 max-w-[46ch] text-[15px] leading-[1.55] text-foreground-muted">
        {t("description")}
      </p>

      {tool.audiences ? (
        <div className="mt-3.5 flex flex-wrap gap-2">
          {tool.audiences.map((audience) => (
            <Chip key={audience} variant="audience">
              {tShared(`audiences.${audience}`)}
            </Chip>
          ))}
        </div>
      ) : null}

      {tool.waveform ? (
        <div className="mt-4">
          <Waveform />
        </div>
      ) : null}

      {/* `mt-auto` is what keeps the two cards' footers on one line when their
          bodies differ in length. */}
      <div className="mt-auto flex flex-wrap items-center gap-3.5 pt-5">
        {/* Branch on `status`, the union's discriminant, not on the absence of
            `action` — otherwise the state the type models is never read, and
            "unreleased" silently degrades to "somebody forgot the CTA". */}
        {tool.status === "coming-soon" ? (
          /* An unreleased tool gets a state, not a disabled button: a disabled
             control still reads as "this should work", and the point is that
             there is nothing to click yet. */
          <Chip variant="soon">{t("comingSoon")}</Chip>
        ) : (
          <CtaLink
            href={tool.action.href}
            variant={tool.action.variant}
            size="md"
            className={tool.hint ? "self-start" : undefined}
          >
            {t("action")}
          </CtaLink>
        )}

        {tool.secondaryActionHref ? (
          <CtaLink href={tool.secondaryActionHref} variant="text" size="sm">
            {t("secondaryAction")}
          </CtaLink>
        ) : null}

        {tool.hint ? (
          <span className="font-mono text-[12px] text-foreground-faint">
            {tool.hint}
          </span>
        ) : null}
      </div>
    </HoverCard>
  );
}
