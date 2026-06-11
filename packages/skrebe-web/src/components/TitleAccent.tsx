import type { ReactNode } from "react";
import { FlagBar } from "@/components/FlagBar";

/**
 * Title underline accent — shows the CV Flag Bar under a title.
 * Theme-invariant; rendered identically in classic and Kabuverdianu
 * themes so the brand mark never drifts with user theme choice.
 */
export function TitleAccent(): ReactNode {
  return (
    <FlagBar className="absolute -bottom-1.5 left-0 h-1.5 w-full overflow-hidden rounded-full" />
  );
}
