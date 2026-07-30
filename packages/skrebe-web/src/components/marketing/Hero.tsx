import { FlagBar } from "@/components/FlagBar";
import { CONTAINER, GUTTER, HERO } from "./content";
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
  return (
    <section
      className={`${CONTAINER} ${GUTTER} flex flex-wrap items-center gap-[clamp(32px,5vw,56px)] pt-[clamp(48px,8vw,88px)] pb-[clamp(40px,6vw,72px)]`}
    >
      <div className="min-w-[300px] flex-[1_1_420px]">
        <div className="mb-[22px] flex items-center gap-3">
          {/* 72×3px flag bar. Flag colours are reserved to FlagBar. */}
          <FlagBar className="h-[3px] w-[72px] overflow-hidden rounded-[1px]" />
          <Eyebrow>{HERO.eyebrow}</Eyebrow>
        </div>

        {/* The line break is content, not a wrap — each line is its own block
            so it survives any viewport. */}
        <h1 className="mb-[18px] text-[clamp(38px,5.4vw,60px)] leading-none font-extrabold tracking-[-0.045em] text-balance">
          {HERO.headingLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </h1>

        <p className="mb-[30px] max-w-[46ch] text-[clamp(16px,1.5vw,18px)] leading-[1.55] text-pretty text-foreground-muted">
          {HERO.lead}
        </p>

        <div className="mb-[22px] flex flex-wrap items-center gap-[14px]">
          <CtaLink href={HERO.primaryCta.href} variant="primary" size="lg">
            {HERO.primaryCta.label}
          </CtaLink>
          <CtaLink href={HERO.secondaryCta.href} variant="text" size="md">
            {HERO.secondaryCta.label}
          </CtaLink>
        </div>

        <p className="text-[13px] text-foreground-faint">{HERO.reassurance}</p>
      </div>

      <OrthographyCard />
    </section>
  );
}
