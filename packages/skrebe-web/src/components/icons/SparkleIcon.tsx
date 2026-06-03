/**
 * SparkleIcon — 4-point star used by the spec-050 refactor monolingual UI.
 *
 * Single source of truth for the proofread glyph. The CM6 paragraph gutter
 * widget (`proofread-overlay.ts`) renders its trigger as the literal `✦`
 * character (U+2726, BLACK FOUR-POINTED STAR), so this SVG mirrors that
 * silhouette: four straight rays of equal length meeting at the origin.
 * Keep the two glyphs visually identical — if you tune one, tune the other.
 */
export function SparkleIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {/*
       * Four straight rays meeting at (12, 12). Tips at the four cardinal
       * extremities; concave waist at ~25% of the half-extent. Matches the
       * "✦" U+2726 silhouette closely enough that the CM6 text widget and
       * this React SVG read as the same mark.
       */}
      <path d="M12 2 L13.5 10.5 L22 12 L13.5 13.5 L12 22 L10.5 13.5 L2 12 L10.5 10.5 Z" />
    </svg>
  );
}
