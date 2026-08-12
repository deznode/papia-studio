import { useTranslations } from "next-intl";
import { CONTAINER, GUTTER, HOW_IT_WORKS_STEPS, resolveRuns } from "./content";
import { EvidenceBlock } from "./primitives/EvidenceBlock";
import { Runs } from "./primitives/Runs";

const dotColor = {
  warning: "bg-warning",
  success: "bg-success",
} as const;

/**
 * The three-step band. Cards 1 and 2 show the same sentence before and after —
 * the source held back at `foreground-muted`, the Kriolu at full strength, so
 * the output reads stronger than the input. Card 3 shows what the linter says
 * about it.
 */
export function HowItWorks() {
  const t = useTranslations("howItWorks");

  return (
    <section
      id="how"
      className="border-y border-border bg-background-secondary py-[clamp(48px,7vw,76px)]"
    >
      <div className={`${CONTAINER} ${GUTTER}`}>
        <h2 className="text-[clamp(24px,3vw,30px)] font-bold tracking-[-0.025em]">
          {t("heading")}
        </h2>
        <p className="mt-3 max-w-[56ch] text-[16px] leading-[1.55] text-foreground-muted">
          {t("sub")}
        </p>

        <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-[clamp(16px,2.5vw,24px)]">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <div
              key={step.number}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-[26px]"
            >
              <span className="font-mono text-[12px] text-foreground-faint">
                {step.number}
              </span>
              <h3 className="text-[17px] font-semibold">
                {t(`steps.${step.id}.title`)}
              </h3>
              <p className="text-[14px] leading-[1.55] text-foreground-muted">
                {t(`steps.${step.id}.body`)}
              </p>

              {step.evidence.kind === "text" ? (
                <EvidenceBlock tone={step.evidence.tone}>
                  {step.evidence.text}
                </EvidenceBlock>
              ) : (
                <div className="flex flex-col gap-2">
                  {step.evidence.rows.map((row) => (
                    <div key={row.severity} className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 flex-none rounded-full ${dotColor[row.severity]}`}
                      />
                      <span className="text-[12.5px] leading-[1.45] text-foreground-muted">
                        <Runs
                          runs={resolveRuns(row.runs, (key) =>
                            t(`steps.${step.id}.${key}`)
                          )}
                          markClassName="text-foreground"
                        />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
