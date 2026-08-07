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
 * the editor most visitors came for. The split into two lists is the point of
 * the redesign: two tools do the work, four support them.
 */

export type Audience = "Translators" | "Diaspora";

interface BaseTool {
  id: string;
  name: string;
  description: string;
  Mark: ComponentType<{ className?: string }>;
}

/** Narrow, so anything keyed by featured id is exhaustive at compile time. */
export type FeaturedToolId = "skrebe" | "papia-asr";

interface FeaturedToolBase extends BaseTool {
  id: FeaturedToolId;
  /** The mono FLAGSHIP badge. Skrebe only. */
  flagship?: boolean;
  audiences?: readonly Audience[];
  /** Whether the card shows the animated level meter. Papia ASR only. */
  waveform?: boolean;
  /** The text link beside the action. */
  secondaryAction?: { label: string; href: string };
  /** Mono keyboard hint, in place of a secondary action. */
  hint?: string;
}

/**
 * A featured card either sends you somewhere or says it isn't ready — never
 * neither, and never both. Modelled as a union rather than two optional fields
 * because the failure this encodes was real: the Papia ASR card shipped a
 * "Start talking" CTA to a route whose cloud endpoint 404s and whose local
 * mode needs a Python server on the visitor's machine (launch-readiness audit
 * `P0-2`). Making "unreleased" a state the type understands means the next
 * unfinished tool cannot quietly keep its button.
 */
export type FeaturedTool = FeaturedToolBase &
  (
    | {
        action: {
          label: string;
          href: string;
          variant: "primary" | "secondary";
        };
        status?: never;
      }
    | { action?: never; status: "coming-soon" }
  );

export interface SupportingTool extends BaseTool {
  /**
   * Most rows end in a link; the CLI row ends in an install command, which is
   * not a link and must not be styled as one.
   */
  action:
    | { kind: "link"; label: string; href: string; external?: boolean }
    | { kind: "code"; text: string };
}

export const FEATURED_TOOLS: readonly FeaturedTool[] = [
  {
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
    id: "papia-asr",
    name: "Papia ASR",
    description:
      "Speak Kriolu and get text back. Still in development — not yet something you can open in a browser.",
    Mark: SonuMark,
    waveform: true,
    status: "coming-soon",
  },
] as const;

export const SUPPORTING_TOOLS: readonly SupportingTool[] = [
  {
    id: "dictionary",
    name: "Dictionary",
    description: "The Kriolu wordlist every tool reads from.",
    Mark: DictionaryIcon,
    action: { kind: "link", label: "Browse →", href: "/dictionary" },
  },
  {
    id: "marketplace",
    name: "Marketplace",
    description: "Community glossary packs that merge into your drafts.",
    Mark: MarketplaceIcon,
    action: { kind: "link", label: "Browse →", href: "/marketplace" },
  },
  {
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
    id: "papia-cli",
    name: "papia CLI",
    description: "Lint and validate orthography from the terminal.",
    Mark: CliIcon,
    action: { kind: "code", text: "npm i -g @papia/text-cli" },
  },
] as const;
