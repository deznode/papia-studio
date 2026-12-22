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
 *
 * Names, descriptions and action labels live in `messages/{locale}.json` under
 * `tools.featured.*` / `tools.supporting.*` (spec 068). What stays here is what
 * a translation must not change: which icon, which route, which tier, and
 * whether the tool is releasable at all.
 *
 * `id` **is** the catalog key — the catalogs are keyed by it verbatim, hyphens
 * and all (next-intl only treats `.` as a separator). A separate `messageKey`
 * field used to carry a camelCased copy of the same string, justified as making
 * a rename "a type error"; typed `string`, it never was one, so it was six
 * chances to disagree with `id` and no safety in return.
 */

/**
 * Catalog keys, not display strings — lowercase slugs like every other id in
 * this module. They were the English labels, which put an English copy edit
 * ("Translators" → "For translators") in the position of also having to re-key
 * both catalogs and change a TypeScript union.
 */
export type Audience = "translators" | "diaspora";

interface BaseTool {
  id: string;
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
  /** Where the text link beside the action goes; its label is `secondaryAction`. */
  secondaryActionHref?: string;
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
   * not a link and must not be styled as one — nor translated, which is why
   * its text stays here while the link labels moved to the catalog.
   */
  action:
    | { kind: "link"; href: string; external?: boolean }
    | { kind: "code"; text: string };
}

export const FEATURED_TOOLS: readonly FeaturedTool[] = [
  {
    id: "skrebe",
    Mark: SkrebeIcon,
    flagship: true,
    audiences: ["translators", "diaspora"],
    // The label is deliberately not "Open Skrebe": the header and hero already
    // carry that, and the audit flagged three identical CTAs (P3).
    action: { href: "/skrebe", variant: "primary" },
    secondaryActionHref: "/docs/tutorial/try-skrebe-in-60-seconds",
  },
  {
    id: "papia-asr",
    Mark: SonuMark,
    waveform: true,
    status: "coming-soon",
  },
] as const;

export const SUPPORTING_TOOLS: readonly SupportingTool[] = [
  {
    id: "dictionary",
    Mark: DictionaryIcon,
    action: { kind: "link", href: "/dictionary" },
  },
  {
    id: "marketplace",
    Mark: MarketplaceIcon,
    action: { kind: "link", href: "/marketplace" },
  },
  {
    id: "vscode-papia",
    Mark: KTxekaIcon,
    action: {
      kind: "link",
      // Not on the VS Code Marketplace: the extension ships as a .vsix on
      // GitHub releases. The README section has the download link and the
      // install command for VS Code and Cursor.
      href: "https://github.com/deznode/papia-studio/tree/main/packages/vscode-papia#install-sideload",
      external: true,
    },
  },
  {
    id: "papia-cli",
    Mark: CliIcon,
    action: { kind: "code", text: "npm i -g @papia/text-cli" },
  },
] as const;
