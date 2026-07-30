import type { ComponentType } from "react";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { SonuMark } from "@/components/icons/SonuMark";
import { DictionaryIcon } from "@/components/icons/DictionaryIcon";
import { CliIcon } from "@/components/icons/CliIcon";
import { KTxekaIcon } from "@/components/icons/KTxekaIcon";
import { MarketplaceIcon } from "@/components/icons/MarketplaceIcon";

/**
 * The six tools, split by tier.
 *
 * The flat six-card grid this replaces gave the CLI the same visual weight as
 * the editor most visitors came for. `tier` is the point of the redesign: two
 * tools do the work, four support them.
 */

export type Audience = "Translators" | "Diaspora";

interface BaseTool {
  id: string;
  name: string;
  description: string;
  Mark: ComponentType<{ className?: string }>;
}

export interface FeaturedTool extends BaseTool {
  tier: "featured";
  /** The mono FLAGSHIP badge. Skrebe only. */
  flagship?: boolean;
  audiences?: readonly Audience[];
  /** Whether the card shows the animated level meter. Papia ASR only. */
  waveform?: boolean;
  action: { label: string; href: string; variant: "primary" | "secondary" };
  /** The text link beside the action. */
  secondaryAction?: { label: string; href: string };
  /** Mono keyboard hint, in place of a secondary action. */
  hint?: string;
}

export interface SupportingTool extends BaseTool {
  tier: "supporting";
  /**
   * Most rows end in a link; the CLI row ends in an install command, which is
   * not a link and must not be styled as one.
   */
  action:
    | { kind: "link"; label: string; href: string; external?: boolean }
    | { kind: "code"; text: string };
}

export type Tool = FeaturedTool | SupportingTool;

export const FEATURED_TOOLS: readonly FeaturedTool[] = [
  {
    tier: "featured",
    id: "skrebe",
    name: "Skrebe",
    description:
      "A markdown editor that drafts Kriolu from your English, then proofreads the ALUPEC with you — inline linting, quick fixes, and a shared word list.",
    Mark: SkrebeIcon,
    flagship: true,
    audiences: ["Translators", "Diaspora"],
    // Deliberately not "Open Skrebe": the header and hero already carry that
    // label, and the audit flagged three identical CTAs (P3).
    action: { label: "Start writing", href: "/skrebe", variant: "primary" },
    secondaryAction: {
      label: "60-second tour →",
      href: "/docs/tutorial/try-skrebe-in-60-seconds",
    },
  },
  {
    tier: "featured",
    id: "papia-asr",
    name: "Papia ASR",
    description:
      "Speak Kriolu. Papia turns it into text — offline, on your own machine.",
    Mark: SonuMark,
    waveform: true,
    action: { label: "Start talking", href: "/papia", variant: "secondary" },
    hint: "Space or Enter to record · Esc to cancel",
  },
] as const;

export const SUPPORTING_TOOLS: readonly SupportingTool[] = [
  {
    tier: "supporting",
    id: "dictionary",
    name: "Dictionary",
    description: "The Kriolu wordlist every tool reads from.",
    Mark: DictionaryIcon,
    action: { kind: "link", label: "Browse →", href: "/dictionary" },
  },
  {
    tier: "supporting",
    id: "marketplace",
    name: "Marketplace",
    description: "Community glossary packs that merge into your drafts.",
    Mark: MarketplaceIcon,
    action: { kind: "link", label: "Browse →", href: "/marketplace" },
  },
  {
    tier: "supporting",
    id: "vscode-papia",
    name: "VS Code extension",
    description: "ALUPEC linting and quick fixes inside your editor.",
    Mark: KTxekaIcon,
    action: {
      kind: "link",
      label: "Install →",
      href: "https://marketplace.visualstudio.com/items?itemName=joaquimscosta.vscode-papia",
      external: true,
    },
  },
  {
    tier: "supporting",
    id: "papia-cli",
    name: "papia CLI",
    description: "Lint and validate orthography from the terminal.",
    Mark: CliIcon,
    action: { kind: "code", text: "npm i -g @papia/text-cli" },
  },
] as const;

/** Every tool, for anything that needs the full set. */
export const TOOLS: readonly Tool[] = [
  ...FEATURED_TOOLS,
  ...SUPPORTING_TOOLS,
] as const;
