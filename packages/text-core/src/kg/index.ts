export type { Relation, CanonicalMatch } from "./types.js";
export type {
  WordVariants,
  WordAlternative,
  WordAlternatives,
} from "./graph.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getAlternatives,
  getOrthographicVariantStrings,
} from "./graph.js";
