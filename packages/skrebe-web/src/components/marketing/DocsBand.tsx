import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  CONTAINER,
  CONTRIBUTE_LINKS,
  DOCS_BAND_ARTICLES,
  GUTTER,
} from "./content";
import { CtaLink } from "./primitives/CtaLink";
import { Eyebrow } from "./primitives/Eyebrow";

/** The closing band: what to read first, and how to give something back. */
export function DocsBand() {
  const t = useTranslations("docsBand");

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
            {t("heading")}
          </h2>
          <p className="mt-3 max-w-[46ch] text-[16px] leading-[1.55] text-foreground-muted">
            {t("lead")}
          </p>

          <div className="mt-6 flex flex-col gap-0.5">
            {DOCS_BAND_ARTICLES.map((article) => (
              <Link
                key={article.href}
                href={article.href}
                className="flex items-baseline gap-3 rounded-md bg-background px-3.5 py-3 transition-colors duration-150 ease-out hover:bg-background-tertiary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span className="font-mono text-[11px] text-foreground-faint">
                  {article.index}
                </span>
                <span className="text-[14px] font-semibold text-foreground">
                  {t(`articles.${article.id}`)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="flex-[1_1_320px] rounded-xl border border-border bg-card p-[clamp(22px,3vw,28px)]">
          <Eyebrow>{t("contribute.eyebrow")}</Eyebrow>
          <h3 className="mt-3 text-[18px] font-bold tracking-[-0.015em]">
            {t("contribute.heading")}
          </h3>
          <p className="mt-3 text-[15px] leading-[1.55] text-foreground-muted">
            {t("contribute.body")}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <CtaLink
              href={CONTRIBUTE_LINKS.primaryCta}
              variant="secondary"
              size="md"
            >
              {t("contribute.primaryCta")}
            </CtaLink>
            <CtaLink
              href={CONTRIBUTE_LINKS.secondaryCta}
              variant="text"
              size="sm"
            >
              {t("contribute.secondaryCta")}
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
