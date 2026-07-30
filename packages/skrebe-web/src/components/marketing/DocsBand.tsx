import Link from "next/link";
import { CONTAINER, DOCS_BAND, GUTTER } from "./content";
import { CtaLink } from "./primitives/CtaLink";
import { Eyebrow } from "./primitives/Eyebrow";

/** The closing band: what to read first, and how to give something back. */
export function DocsBand() {
  const { contribute } = DOCS_BAND;

  return (
    <section
      id="docs"
      className="border-t border-border bg-background-secondary py-[clamp(48px,7vw,76px)]"
    >
      <div
        className={`${CONTAINER} ${GUTTER} flex flex-wrap gap-[clamp(28px,5vw,56px)]`}
      >
        <div className="flex-[1_1_340px]">
          <h2 className="text-[clamp(22px,2.6vw,28px)] font-bold tracking-[-0.025em]">
            {DOCS_BAND.heading}
          </h2>
          <p className="mt-3 max-w-[46ch] text-[16px] leading-[1.55] text-foreground-muted">
            {DOCS_BAND.lead}
          </p>

          <div className="mt-6 flex flex-col gap-0.5">
            {DOCS_BAND.articles.map((article) => (
              <Link
                key={article.href}
                href={article.href}
                className="flex items-baseline gap-3 rounded-md bg-background px-3.5 py-3 transition-colors duration-150 ease-out hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span className="font-mono text-[11px] text-foreground-faint">
                  {article.index}
                </span>
                <span className="text-[14px] font-semibold text-foreground">
                  {article.title}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex-[1_1_320px] rounded-xl border border-border bg-card p-[clamp(22px,3vw,28px)]">
          <Eyebrow>{contribute.eyebrow}</Eyebrow>
          <h3 className="mt-3 text-[18px] font-bold tracking-[-0.015em]">
            {contribute.heading}
          </h3>
          <p className="mt-3 text-[15px] leading-[1.55] text-foreground-muted">
            {contribute.body}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <CtaLink
              href={contribute.primaryCta.href}
              variant="secondary"
              size="md"
            >
              {contribute.primaryCta.label}
            </CtaLink>
            <CtaLink
              href={contribute.secondaryCta.href}
              variant="text"
              size="sm"
            >
              {contribute.secondaryCta.label}
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
