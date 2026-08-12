/**
 * Everything about the landing page that is *not* copy.
 *
 * The strings themselves moved to `messages/{locale}.json` (spec 068 T-02/T-06)
 * — this module keeps what a translation must never touch: layout idioms, the
 * routes each control points at, the orthography data the page argues about,
 * and the demo sentences the "how it works" cards display.
 *
 * The split is the same one this module always drew, just enforced by the file
 * boundary now: changing a word is a catalog edit, changing a component is a
 * layout edit, and changing a route is an edit here.
 */

import { ISSUES_URL, REPO_URL } from "@/lib/docs/links";

/** Shared layout idioms. The content column and its gutter, everywhere. */
export const CONTAINER = "mx-auto w-full max-w-[1180px]";
export const GUTTER = "px-[clamp(20px,4vw,40px)]";

/**
 * Every quiet link on the marketing and docs surfaces — footer, header nav,
 * breadcrumbs, the ToC's own footer. Carries the focus ring, so a link cannot
 * ship signalling focus by colour alone (FR-021). Size is the caller's.
 */
export const MUTED_LINK =
  "text-foreground-muted transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * The header's 32×32 bordered icon square (FR-003) — hamburger, drawer close,
 * and (via `className`) the locale and theme controls. One string so the four
 * read as one family, and so a token change is one edit rather than a hunt.
 */
export const ICON_BUTTON =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-foreground-muted transition-colors duration-150 ease-out hover:bg-background-tertiary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * What the locale and theme controls need on top of their own base styles to
 * match `ICON_BUTTON`'s box: both already ship a padded, transparent-bordered
 * button, so only the fixed size, the visible border and the muted colour are
 * overridden. `p-0` beats the sidebar's `p-1.5` so the 16px icon centres.
 */
export const ICON_BUTTON_OVERRIDE =
  "h-8 w-8 shrink-0 border-border p-0 text-foreground-muted";

// ------------------------------------------------------------ marked text

/**
 * A run of text. `mark` selects the typographic treatment the handoff gives
 * it: `mono` for the letters under discussion, `em` for the sound they make.
 * Pre-split rather than parsed from a marked-up string — a runtime parser
 * would be a second place for the orthography to go wrong.
 *
 * Shared with the "how it works" severity rows; `<Runs>` renders both.
 */
export interface TextRun {
  text: string;
  mark?: "mono" | "em";
}

/**
 * One fragment of a mixed sentence: either a **translated** span, named by the
 * catalog key that supplies it, or a **literal** marked token.
 *
 * The literals are letters and Kriolu word-forms — `ch`, `ç`, `x`, `dispos`. They
 * are the subject of the sentence, not its language, so they stay here rather
 * than being copied into every catalog where a translator could "fix" them.
 */
export type RunSlot = { from: string } | TextRun;

/**
 * Resolve slots into runs, given a lookup for the translated fragments.
 *
 * `resolve` is the caller's `useTranslations()` scoped to its own namespace, so
 * this stays independent of where in the catalog a component's keys live.
 */
export function resolveRuns(
  slots: readonly RunSlot[],
  resolve: (key: string) => string
): TextRun[] {
  return slots.map((slot) =>
    "from" in slot ? { text: resolve(slot.from) } : slot
  );
}

// ---------------------------------------------------------------- hero

/** Where the hero's two calls to action go. Their labels are in the catalog. */
export const HERO_LINKS = {
  primaryCta: "/skrebe",
  secondaryCta: "/#how",
} as const;

// -------------------------------------------------- orthography card

export interface OrthographyPair {
  /** Key under `orthography.rules.*`. */
  id: string;
  /** The Portuguese-shaped spelling, struck through. */
  printed: string;
  /** The ALUPEC form. */
  spoken: string;
  /** Translated fragments interleaved with the letters under discussion. */
  rule: readonly RunSlot[];
}

/**
 * The four respellings, in cycle order. Reviewed for Kriolu correctness — do
 * not edit a pair without a check.
 */
export const ORTHOGRAPHY_PAIRS: readonly OrthographyPair[] = [
  {
    id: "chuva",
    printed: "chuva",
    spoken: "txuba",
    rule: [{ from: "gloss" }, { text: "ch", mark: "mono" }, { from: "tail" }],
  },
  {
    id: "coracao",
    printed: "coração",
    spoken: "korason",
    rule: [
      { from: "gloss" },
      { text: "ç", mark: "mono" },
      { from: "middle" },
      { text: "ã", mark: "mono" },
    ],
  },
  {
    id: "peixe",
    printed: "peixe",
    spoken: "pexi",
    rule: [
      { from: "gloss" },
      { text: "x", mark: "mono" },
      { from: "middle" },
      { text: "sh", mark: "em" },
      { from: "tail" },
    ],
  },
  {
    id: "obrigado",
    printed: "obrigado",
    spoken: "obrigadu",
    rule: [
      { from: "gloss" },
      { text: "u", mark: "mono" },
      { from: "middle" },
      { text: "o", mark: "mono" },
    ],
  },
] as const;

/** The card's one link. Its label is in the catalog. */
export const ORTHOGRAPHY_CARD_LINK = "/dictionary";

// ----------------------------------------------------------- verb strip

/** The three verbs the studio is named for; keys under `verbs.*`. */
export const VERB_IDS = ["papia", "skrebe", "dictionary"] as const;

// -------------------------------------------------------- how it works

/**
 * What a step shows below its copy. Cards 1 and 2 show the same sentence
 * before and after; card 3 shows what the linter said about it.
 *
 * Discriminated on `kind` rather than selected by a null check, so the
 * severity rows sit *inside* the step that owns them — reordering or adding a
 * step cannot misroute them, and no step carries a field it does not use.
 *
 * The evidence is **not** translated: the source sentence is the English a
 * visitor pastes, the output is the Kriolu the tool produces, and `dispos`/`dipos`
 * are the two forms the linter is arguing about. Translating any of them
 * would demonstrate something the product does not do.
 *
 * The pair must be a real one. This demo previously claimed the glossary preferred
 * `sais` over `seis` for "six" — a rule that does not exist, and which the page then
 * broke two sections later by writing "Seis ferramenta". `dispos`/`dipos` is a genuine
 * Kriolu→Kriolu preference, and `dipos` is the form the rest of the catalog uses.
 */
export type StepEvidence =
  | { kind: "text"; tone: "source" | "output"; text: string }
  | {
      kind: "severity";
      rows: readonly {
        severity: "warning" | "success";
        runs: readonly RunSlot[];
      }[];
    };

export interface HowItWorksStep {
  /** Key under `howItWorks.steps.*`. */
  id: string;
  number: string;
  evidence: StepEvidence;
}

export const HOW_IT_WORKS_STEPS: readonly HowItWorksStep[] = [
  {
    id: "paste",
    number: "01",
    evidence: {
      kind: "text",
      tone: "source",
      text: "We eat cachupa after work.",
    },
  },
  {
    id: "draft",
    number: "02",
    evidence: {
      kind: "text",
      tone: "output",
      text: "Nu ta kume katxupa dispos di trabadju.",
    },
  },
  {
    id: "check",
    number: "03",
    evidence: {
      kind: "severity",
      rows: [
        {
          severity: "warning",
          /** Split so the two Kriolu tokens can be set in mono. */
          runs: [
            { text: "dispos", mark: "mono" },
            { from: "glossaryPrefers" },
            { text: "dipos", mark: "mono" },
          ],
        },
        {
          severity: "success",
          runs: [{ from: "noForbiddenChars" }],
        },
      ],
    },
  },
] as const;

// ----------------------------------------------------------- docs band

/**
 * Real article routes. Nothing verifies them — renaming an MDX file under
 * `content/docs/` 404s these links silently, so check the slug when you edit
 * one. (`NewHereBox` and the Skrebe card's secondary CTA hardcode the
 * tutorial slug for the same reason.)
 */
export const DOCS_BAND_ARTICLES = [
  {
    /** Key under `docsBand.articles.*`. */
    id: "trySkrebe",
    index: "01",
    href: "/docs/tutorial/try-skrebe-in-60-seconds",
  },
  {
    id: "translateFirst",
    index: "02",
    href: "/docs/tutorial/translate-your-first-document",
  },
  {
    id: "setupByok",
    index: "03",
    href: "/docs/tutorial/setup-byok",
  },
] as const;

export const CONTRIBUTE_LINKS = {
  primaryCta: ISSUES_URL,
  secondaryCta: REPO_URL,
} as const;
