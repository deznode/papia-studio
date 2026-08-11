import { Link } from "@/i18n/navigation";
import { Eyebrow } from "@/components/marketing/primitives/Eyebrow";

/**
 * A landing pad under the Explanation quadrant, which holds a single article
 * and would otherwise read as an unfinished column.
 *
 * The hub renders this only while that stays true — see `QuadrantSection`.
 */
export function NewHereBox() {
  return (
    <div className="mt-[18px] rounded-lg border border-border bg-background-secondary px-[18px] py-4">
      <Eyebrow>NEW HERE</Eyebrow>
      <p className="mt-2 text-[13.5px] leading-[1.5] text-foreground-muted">
        Start with the tutorial. It takes about a minute and you will have
        written Kriolu by the end of it.
      </p>
      <Link
        href="/docs/tutorial/try-skrebe-in-60-seconds"
        className="mt-2.5 inline-block text-[13px] font-semibold text-primary transition-colors duration-150 ease-out hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        Try Skrebe in 60 seconds →
      </Link>
    </div>
  );
}
