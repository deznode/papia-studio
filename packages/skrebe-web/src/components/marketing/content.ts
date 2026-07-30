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

// ---------------------------------------------------------------- hero

export const HERO = {
  eyebrow: "Kabuverdianu · ALUPEC",
  /** Rendered as two lines; the break is deliberate, not a wrap. */
  headingLines: ["Bu ta papia.", "Nu ta skrebe."],
  lead: "Kriolu written the way it sounds, not the way Portuguese spells it. Papia Studio is a small set of free tools that get the orthography right for you — speech, writing, and a wordlist we all share.",
  primaryCta: { label: "Open Skrebe", href: "/skrebe" },
  secondaryCta: { label: "See how the linter works →", href: "/#how" },
  reassurance: "No account. No API key. Your text stays in your browser.",
} as const;

// -------------------------------------------------- orthography card

/**
 * A run of rule text. `mark` selects the typographic treatment the handoff
 * gives it: `mono` for the letters under discussion, `em` for the sound they
 * make. Pre-split rather than parsed from a marked-up string — a runtime
 * parser would be a second place for the orthography to go wrong.
 */
export interface RuleRun {
  text: string;
  mark?: "mono" | "em";
}

export interface OrthographyPair {
  /** The Portuguese-shaped spelling, struck through. */
  printed: string;
  /** The ALUPEC form. */
  spoken: string;
  rule: readonly RuleRun[];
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

export const HOW_IT_WORKS = {
  heading: "Three steps, one paragraph at a time",
  sub: "AI drafts, you approve. Nothing is published, saved to a server, or corrected behind your back.",
  steps: [
    {
      number: "01",
      title: "Paste your English",
      body: "Or start in Kriolu — monolingual documents are first-class, not a stripped-down mode.",
      evidence: "The boat leaves the port of Mindelo at six.",
      tone: "source",
    },
    {
      number: "02",
      title: "Make a draft",
      body: "One keystroke. The Kriolu streams into the right pane in ALUPEC, usually in under five seconds.",
      evidence: "Barku ta sai di portu di Mindelu as seis.",
      tone: "output",
    },
    {
      number: "03",
      title: "Check my Kriolu",
      body: "Forbidden characters, Portuguese-interfered spellings and glossary conflicts, grouped by severity.",
      evidence: null,
      tone: "source",
    },
  ],
  /** Card 3's evidence is two severity rows rather than a mono block. */
  severityRows: [
    {
      severity: "warning",
      /** Split so the two Kriolu tokens can be set in mono. */
      parts: [
        { mono: true, text: "seis" },
        { mono: false, text: " · glossary prefers " },
        { mono: true, text: "sais" },
      ],
    },
    {
      severity: "success",
      parts: [{ mono: false, text: "No forbidden characters" }],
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
  /** Real article routes — these are checked against content/docs by the build. */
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
