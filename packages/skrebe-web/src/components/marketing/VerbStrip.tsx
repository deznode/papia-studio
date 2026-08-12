import { useTranslations } from "next-intl";
import { CONTAINER, GUTTER, VERB_IDS } from "./content";
import { Eyebrow } from "./primitives/Eyebrow";
import { HairlineGrid } from "./primitives/HairlineGrid";

/** The three verbs the studio is named for: papia, skrebe, look up. */
export function VerbStrip() {
  const t = useTranslations("verbs");

  return (
    <section className={`${CONTAINER} ${GUTTER} pb-[clamp(48px,7vw,80px)]`}>
      <HairlineGrid>
        {VERB_IDS.map((id) => (
          // Cells must paint their own background or the hairline gap shows
          // through as a block (see HairlineGrid).
          <div
            key={id}
            className="flex flex-col gap-[7px] bg-background px-[26px] py-6"
          >
            <Eyebrow>{t(`${id}.eyebrow`)}</Eyebrow>
            <div className="text-[18px] font-semibold tracking-[-0.015em]">
              {t(`${id}.verb`)}
            </div>
            <p className="text-[14px] leading-[1.55] text-foreground-muted">
              {t(`${id}.line`)}
            </p>
          </div>
        ))}
      </HairlineGrid>
    </section>
  );
}
