export type Audience =
  | "Translators"
  | "Diaspora"
  | "Researchers"
  | "CV Community"
  | "Everyone"
  | "Developers";

export interface Tool {
  id: string;
  name: string;
  description: string;
  audiences: Audience[];
  cta: { label: string; href: string; external?: boolean };
  install?: string;
}

export const TOOLS: readonly Tool[] = [
  {
    id: "skrebe",
    name: "Skrebe",
    description:
      "Markdown editor with English → Kriolu translation, ALUPEC quality checks, and a shared glossary.",
    audiences: ["Translators", "Diaspora"],
    cta: { label: "Open Skrebe", href: "/skrebe" },
  },
  {
    id: "papia-asr",
    name: "Papia ASR",
    description:
      "Offline speech recognition for Cape Verdean Kriolu (Brava dialect).",
    audiences: ["Researchers", "CV Community"],
    cta: { label: "Try Papia ASR", href: "/papia" },
  },
  {
    id: "dictionary",
    name: "Dictionary",
    description:
      "Browse and search the Kriolu wordlist used across Papia Studio tools.",
    audiences: ["Everyone"],
    cta: { label: "Open dictionary", href: "/dictionary" },
  },
  {
    id: "papia-cli",
    name: "papia CLI",
    description: "Lint and validate ALUPEC orthography from the terminal.",
    audiences: ["Developers"],
    cta: {
      label: "View on npm",
      href: "https://www.npmjs.com/package/@papia/text-cli",
      external: true,
    },
    install: "npm i -g @papia/text-cli",
  },
  {
    id: "vscode-papia",
    name: "VS Code extension",
    description: "ALUPEC linting and quick-fixes inline in your editor.",
    audiences: ["Developers"],
    cta: {
      label: "Install from marketplace",
      href: "https://marketplace.visualstudio.com/items?itemName=joaquimscosta.vscode-papia",
      external: true,
    },
  },
  {
    id: "cspell-kea",
    name: "cspell-kea",
    description:
      "CSpell dictionary for Cape Verdean Kriolu — drop into any spell-check pipeline.",
    audiences: ["Developers"],
    cta: {
      label: "View on npm",
      href: "https://www.npmjs.com/package/@papia/cspell-kea",
      external: true,
    },
    install: "npm i -D @papia/cspell-kea",
  },
] as const;
