/** Six bars, staggered across a shared 1.4s cycle. */
const BAR_DELAYS = ["0s", "0.18s", "0.36s", "0.54s", "0.72s", "0.9s"] as const;

/** Bar 4 is the accent — the design's one spot of non-primary colour here. */
const ACCENT_INDEX = 3;

/**
 * The Papia ASR card's decorative level meter.
 *
 * `ps-bar` is a contract with `globals.css` (T-02): reduced motion stops the
 * animation on that class, leaving the bars static at their authored scale.
 * Rename it and the bars keep pulsing for users who asked them not to.
 *
 * Delays are inline styles because Tailwind's JIT cannot scan values out of a
 * JS array — the same constraint the old ToolGrid documented.
 */
export function Waveform() {
  return (
    <div aria-hidden="true" className="flex h-8 items-end gap-[3px]">
      {BAR_DELAYS.map((delay, i) => (
        <span
          key={delay}
          className={`ps-bar h-full w-[3px] origin-bottom rounded-[2px] ${
            i === ACCENT_INDEX ? "bg-accent" : "bg-primary"
          }`}
          style={{
            animation: "ps-wave 1.4s ease-in-out infinite",
            animationDelay: delay,
          }}
        />
      ))}
    </div>
  );
}
