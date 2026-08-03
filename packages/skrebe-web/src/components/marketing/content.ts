import { ISSUES_URL, REPO_URL } from "@/lib/docs/links";

/**
 * Every string the landing page renders.
 *
 * The copy in the design handoff was reviewed for Kriolu correctness — the
 * orthography pairs especially — so it lives in one reviewable module rather
 * than scattered through JSX. Changing a word here is a content edit; changing
 * a component is a layout edit. Keeping those separate is the point.
 */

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

// ---------------------------------------------------------------- hero

export const HERO = {
  eyebrow: "Kabuverdianu · ALUPEC",
  /** Rendered as two lines; the break is deliberate, not a wrap. */
  headingLines: ["Bu ta papia.", "Nu ta skrebe."],
  lead: "Kriolu written the way it sounds — in ALUPEC, the orthography made for the language. Papia Studio is a small set of free tools that get it right for you — speech, writing, and a wordlist we all share.",
  primaryCta: { label: "Open Skrebe", href: "/skrebe" },
  secondaryCta: { label: "See how the linter works →", href: "/#how" },
  reassurance: "No account. No API key. Your text stays in your browser.",
} as const;

// -------------------------------------------------- orthography card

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

export interface OrthographyPair {
  /** The Portuguese-shaped spelling, struck through. */
  printed: string;
  /** The ALUPEC form. */
  spoken: string;
  rule: readonly TextRun[];
}

/**
 * The four respellings, in cycle order. Reviewed for Kriolu correctness — do
 * not edit a pair without a check.
 */
export const ORTHOGRAPHY_PAIRS: readonly OrthographyPair[] = [
  {
    printed: "chuva",
    spoken: "txuba",
    rule: [
      { text: "rain — " },
      { text: "ch", mark: "mono" },
      { text: " is never ALUPEC" },
    ],
  },
  {
    printed: "coração",
    spoken: "korason",
    rule: [
      { text: "heart — no " },
      { text: "ç", mark: "mono" },
      { text: ", no " },
      { text: "ã", mark: "mono" },
    ],
  },
  {
    printed: "peixe",
    spoken: "pexi",
    rule: [
      { text: "fish — " },
      { text: "x", mark: "mono" },
      { text: " carries the " },
      { text: "sh", mark: "em" },
      { text: " sound" },
    ],
  },
  {
    printed: "obrigado",
    spoken: "obrigadu",
    rule: [
      { text: "thank you — final " },
      { text: "u", mark: "mono" },
      { text: ", not " },
      { text: "o", mark: "mono" },
    ],
  },
] as const;

export const ORTHOGRAPHY_CARD = {
  headerLeft: "as printed  →  as spoken",
  headerRight: "4 rules",
  footerNote: "Skrebe underlines all four as you type.",
  footerLink: { label: "The ALUPEC rules →", href: "/dictionary" },
} as const;

// ----------------------------------------------------------- verb strip

export const VERBS = [
  {
    eyebrow: "PAPIA",
    verb: "Talk",
    line: "Record Kriolu speech and get text back. The model runs offline.",
  },
  {
    eyebrow: "SKREBE",
    verb: "Write",
    line: "Draft from English, then polish the Kriolu with a linter at your side.",
  },
  {
    eyebrow: "DICTIONARY",
    verb: "Look up",
    line: "One shared wordlist behind every tool in the studio.",
  },
] as const;

// -------------------------------------------------------- how it works

/**
 * What a step shows below its copy. Cards 1 and 2 show the same sentence
 * before and after; card 3 shows what the linter said about it.
 *
 * Discriminated on `kind` rather than selected by a null check, so the
 * severity rows sit *inside* the step that owns them — reordering or adding a
 * step cannot misroute them, and no step carries a field it does not use.
 */
export const HOW_IT_WORKS = {
  heading: "Three steps, one paragraph at a time",
  sub: "AI drafts, you approve. Nothing is published, saved to a server, or corrected behind your back.",
  steps: [
    {
      number: "01",
      title: "Paste your English",
      body: "Or start in Kriolu — monolingual documents are first-class, not a stripped-down mode.",
      evidence: {
        kind: "text",
        tone: "source",
        text: "The boat leaves the port of Mindelo at six.",
      },
    },
    {
      number: "02",
      title: "Make a draft",
      body: "One keystroke. The Kriolu streams into the right pane in ALUPEC, usually in under five seconds.",
      evidence: {
        kind: "text",
        tone: "output",
        text: "Barku ta sai di portu di Mindelu as seis.",
      },
    },
    {
      number: "03",
      title: "Check my Kriolu",
      body: "Forbidden characters, Portuguese-interfered spellings and glossary conflicts, grouped by severity.",
      evidence: {
        kind: "severity",
        rows: [
          {
            severity: "warning",
            /** Split so the two Kriolu tokens can be set in mono. */
            runs: [
              { text: "seis", mark: "mono" },
              { text: " · glossary prefers " },
              { text: "sais", mark: "mono" },
            ],
          },
          {
            severity: "success",
            runs: [{ text: "No forbidden characters" }],
          },
        ],
      },
    },
  ],
} as const;

// -------------------------------------------------------------- studio

export const STUDIO = {
  heading: "The studio",
  sub: "Six tools. Two do the work, four support them.",
} as const;

// ----------------------------------------------------------- docs band

export const DOCS_BAND = {
  heading: "Learn it by doing",
  lead: "The docs are short and task-shaped: a tutorial to follow, recipes to look up, and the reasoning behind the choices.",
  /**
   * Real article routes. Nothing verifies them — renaming an MDX file under
   * `content/docs/` 404s these links silently, so check the slug when you edit
   * one. (`NewHereBox` and the Skrebe card's secondary CTA hardcode the
   * tutorial slug for the same reason.)
   */
  articles: [
    {
      index: "01",
      title: "Try Skrebe in 60 seconds",
      href: "/docs/tutorial/try-skrebe-in-60-seconds",
    },
    {
      index: "02",
      title: "Translate your first document end-to-end",
      href: "/docs/tutorial/translate-your-first-document",
    },
    {
      index: "03",
      title: "Set up your own API key (BYOK)",
      href: "/docs/tutorial/setup-byok",
    },
  ],
  contribute: {
    eyebrow: "HELP US IMPROVE",
    heading: "Kriolu é nos. Nu skrebe.",
    body: "Every accepted fix goes back into the shared wordlist. Suggest a spelling, add a word, or send us a recording — word by word.",
    primaryCta: { label: "Suggest a fix", href: ISSUES_URL },
    secondaryCta: { label: "GitHub →", href: REPO_URL },
  },
} as const;
