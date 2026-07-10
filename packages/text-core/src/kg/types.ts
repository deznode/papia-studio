import type { Dialect, PartOfSpeech } from "../alupec/wordlist.js";

/** How a variant string relates to a canonical headword. */
export type Relation =
  | "orthographicVariantOf" // pure spelling variant (correction-worthy)
  | "dialectVariantOf" // valid alternate-dialect spelling (not a correction)
  | "synonymOf"; // distinct word, overlapping meaning (not a correction)

/** A canonical Kriolu headword node. */
export interface WordNode {
  word: string;
  pos?: PartOfSpeech | null;
  dialect: Dialect;
}

/** A canonical a variant maps to, with provenance for ranking. */
export interface CanonicalMatch {
  word: string;
  relation: Relation;
  dialect?: Dialect; // originating bucket for dialectVariantOf edges
  confidence: number;
  alupecVerified: boolean;
}
