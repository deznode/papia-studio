import { QUADRANT_LABELS, type Quadrant } from "@/lib/docs/types";
import { Chip } from "@/components/marketing/primitives/Chip";

interface QuadrantChipProps {
  quadrant: Quadrant;
}

/**
 * The Diátaxis tag in an article's meta row.
 *
 * The four per-quadrant colour variants are gone: colour-coding the quadrants
 * gave four different accents no legend explained, and the design specifies a
 * single tag treatment. This is now a thin wrapper over the shared `Chip`.
 */
export function QuadrantChip({ quadrant }: QuadrantChipProps) {
  return <Chip variant="quadrant">{QUADRANT_LABELS[quadrant]}</Chip>;
}
