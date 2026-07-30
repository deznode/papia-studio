import { CONTAINER, GUTTER, VERBS } from "./content";
import { Eyebrow } from "./primitives/Eyebrow";
import { HairlineGrid } from "./primitives/HairlineGrid";

/** The three verbs the studio is named for: papia, skrebe, look up. */
export function VerbStrip() {
  return (
    <section className={`${CONTAINER} ${GUTTER} pb-[clamp(48px,7vw,80px)]`}>
      <HairlineGrid>
        {VERBS.map(({ eyebrow, verb, line }) => (
          // Cells must paint their own background or the hairline gap shows
          // through as a block (see HairlineGrid).
          <div
            key={eyebrow}
            className="flex flex-col gap-[7px] bg-background px-[26px] py-6"
          >
            <Eyebrow>{eyebrow}</Eyebrow>
            <div className="text-[18px] font-semibold tracking-[-0.015em]">
              {verb}
            </div>
            <p className="text-[14px] leading-[1.55] text-foreground-muted">
              {line}
            </p>
          </div>
        ))}
      </HairlineGrid>
    </section>
  );
}
