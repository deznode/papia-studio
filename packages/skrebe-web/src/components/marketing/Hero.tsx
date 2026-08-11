import { useTranslations } from "next-intl";
import { FlagBar } from "@/components/FlagBar";
import { CONTAINER, GUTTER, HERO_LINKS } from "./content";
import { CtaLink } from "./primitives/CtaLink";
import { Eyebrow } from "./primitives/Eyebrow";
import { OrthographyCard } from "./OrthographyCard";

/**
 * Two columns: the pitch, and the orthography card that carries the whole
 * visual argument. Replaces the centred wordmark and the product screenshot,
 * which the audit flagged twice (light-mode-only, no LCP `priority`) — there
 * is no raster image on this page any more.
 */
export function Hero() {
  const t = useTranslations("hero");
  // The break is content, not a wrap. `t.raw` because this key is an array;
  // the catalog-parity test pins its length per locale for the same reason.
  const headingLines = t.raw("headingLines") as string[];

  return (
    <section
      className={`${CONTAINER} ${GUTTER} flex flex-wrap items-center gap-[clamp(32px,5vw,56px)] pt-[clamp(48px,8vw,88px)] pb-[clamp(40px,6vw,72px)]`}
    >
      <div className="min-w-[300px] flex-[1_1_420px]">
        <div className="mb-[22px] flex items-center gap-3">
          {/* 72×3px flag bar. Flag colours are reserved to FlagBar. */}
          <FlagBar className="h-[3px] w-[72px] overflow-hidden rounded-[1px]" />
          <Eyebrow>{t("eyebrow")}</Eyebrow>
        </div>

        {/* Each line is its own block so it survives any viewport. */}
        <h1 className="mb-[18px] text-[clamp(38px,5.4vw,60px)] leading-none font-extrabold tracking-[-0.045em] text-balance">
          {headingLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h1>

        <p className="mb-[30px] max-w-[46ch] text-[clamp(16px,1.5vw,18px)] leading-[1.55] text-pretty text-foreground-muted">
          {t("lead")}
        </p>

        <div className="mb-[22px] flex flex-wrap items-center gap-[14px]">
          <CtaLink href={HERO_LINKS.primaryCta} variant="primary" size="lg">
            {t("primaryCta")}
          </CtaLink>
          <CtaLink href={HERO_LINKS.secondaryCta} variant="text" size="md">
            {t("secondaryCta")}
          </CtaLink>
        </div>

        <p className="text-[13px] text-foreground-faint">{t("reassurance")}</p>
      </div>

      <OrthographyCard />
    </section>
  );
}
