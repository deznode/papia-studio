import { QUADRANT_LABELS, type Quadrant } from "@/lib/docs/types";

const variants: Record<Quadrant, string> = {
  tutorial: "bg-primary/10 text-primary border-primary/20",
  "how-to": "bg-warning/10 text-warning border-warning/20",
  reference: "bg-background-tertiary text-foreground-muted border-border",
  explanation: "bg-background-secondary text-foreground border-border",
};

interface QuadrantChipProps {
  quadrant: Quadrant;
}

export function QuadrantChip({ quadrant }: QuadrantChipProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${variants[quadrant]}`}
    >
      {QUADRANT_LABELS[quadrant]}
    </span>
  );
}
