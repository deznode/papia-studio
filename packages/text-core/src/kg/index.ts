export type { Relation, CanonicalMatch } from "./types.js";
export type { WordVariants } from "./graph.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getOrthographicVariantStrings,
} from "./graph.js";
