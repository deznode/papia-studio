import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  ORTHOGRAPHY_CARD_LINK,
  ORTHOGRAPHY_PAIRS,
  resolveRuns,
} from "./content";
import { Runs } from "./primitives/Runs";

/** Each pane owns a 3.5s window of the shared 14s `ps-cyc` cycle. */
const PANE_DELAYS = ["0s", "3.5s", "7s", "10.5s"] as const;

/**
 * The hero's whole visual: four Portuguese-shaped spellings struck through and
 * respelled in ALUPEC, one at a time. Replaces the light-mode-only screenshot
 * (audit P3 ×2 — not dark-aware, no LCP `priority`).
 *
 * This is a **server component**. The reduced-motion fallback is pure CSS
 * (`globals.css`, T-02): `.ps-pane` animations stop and `.ps-pane:first-child`
 * is pinned `opacity: 1`, so the static state is correct in the initial HTML —
 * no `useReducedMotion`, no client boundary, no hydration flash.
 *
 * The `.ps-pane` / `.ps-strike` class names are a contract with that CSS: they
 * carry the whole animation, and only the per-pane delay is set here. If they
 * drift, reduced-motion users get four invisible panes and nothing throws;
 * `__tests__/OrthographyCard.test.tsx` is what holds the contract.
 *
 * The spellings themselves are never translated — they are the subject of the
 * card, not its language. Only the explanatory prose comes from the catalog.
 */
export function OrthographyCard() {
  const t = useTranslations("orthography");

  return (
    <div className="min-w-[300px] flex-[1_1_400px] overflow-hidden rounded-xl border border-border bg-background-secondary p-[clamp(20px,3vw,30px)]">
      <div className="mb-5 flex items-center justify-between font-mono text-[11px] text-foreground-faint">
        <span>{t("headerLeft")}</span>
        <span>{t("headerRight")}</span>
      </div>

      {/* The panes must be the stage's only children, and pane 1 must be
          first — `.ps-pane:first-child` is what reduced motion pins visible. */}
      <div className="relative h-[150px]">
        {ORTHOGRAPHY_PAIRS.map((pair, i) => (
          <div
            key={pair.printed}
            data-pane
            className="ps-pane absolute inset-0 opacity-0"
            style={{ animationDelay: PANE_DELAYS[i] }}
          >
            <div className="relative inline-block font-mono text-[clamp(24px,2.6vw,30px)] text-foreground-faint">
              {pair.printed}
              {/* Not `line-through`: the design wipes the bar in on a delay,
                  which a text-decoration cannot animate. */}
              <span
                aria-hidden="true"
                className="ps-strike absolute top-[52%] -right-0.5 -left-0.5 h-0.5 bg-destructive"
                style={{ animationDelay: PANE_DELAYS[i] }}
              />
            </div>
            <div className="mt-2 text-[clamp(34px,4vw,46px)] font-bold tracking-[-0.03em]">
              {pair.spoken}
            </div>
            <p className="mt-2.5 text-[13px] text-foreground-muted">
              <Runs
                runs={resolveRuns(pair.rule, (key) =>
                  t(`rules.${pair.id}.${key}`)
                )}
              />
            </p>
          </div>
        ))}
      </div>

      <div className="mt-[22px] flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        <span className="text-[12px] text-foreground-faint">
          {t("footerNote")}
        </span>
        <Link
          href={ORTHOGRAPHY_CARD_LINK}
          className="text-[12px] font-semibold text-primary transition-colors duration-150 ease-out hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {t("footerLink")}
        </Link>
      </div>
    </div>
  );
}
