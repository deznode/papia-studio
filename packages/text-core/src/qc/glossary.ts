/**
 * GlossaryCheck - Enforces glossary terminology policies
 *
 * Validates that translations respect glossary rules:
 * - must: Source term requires specific target translation
 * - should: Preferred translation, warns on alternatives
 * - avoid: Forbidden terms that should not appear
 */

import { nanoid } from "nanoid";
import type { Check, CheckContext } from "./types.js";
import type { Annotation } from "../annotations.js";
import type { GlossaryEntry } from "../glossary.js";
import { unicodeWord } from "../alupec/regex-utils.js";

/**
 * Escape special regex characters in a string
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * GlossaryCheck implementation
 *
 * Checks source/target text against glossary entries and enforces
 * terminology policies (must/should/avoid).
 */
export class GlossaryCheck implements Check {
  readonly id = "glossary";
  readonly name = "Glossary Check";

  /**
   * Run the glossary check
   */
  run(context: CheckContext): Annotation[] {
    const { source, target, glossary } = context;

    // Skip if no glossary provided
    if (!glossary || glossary.length === 0) {
      return [];
    }

    const annotations: Annotation[] = [];

    for (const entry of glossary) {
      const entryAnnotations = this.checkEntry(entry, source, target);
      annotations.push(...entryAnnotations);
    }

    return annotations;
  }

  /**
   * Check a single glossary entry against source/target text
   */
  private checkEntry(
    entry: GlossaryEntry,
    source: string,
    target: string
  ): Annotation[] {
    const annotations: Annotation[] = [];

    if (entry.policy === "prefer") {
      // For 'prefer' policy (spec 056), check if the disfavored Kriolu form
      // (entry.source) appears in the target text; suggest targets[0].
      annotations.push(...this.checkPreferPolicy(entry, target));
    } else if (entry.policy === "avoid") {
      // For 'avoid' policy, check if avoided terms appear in target
      annotations.push(...this.checkAvoidPolicy(entry, target));
    } else {
      // For 'must' and 'should' policies, check if source term is present
      // and target has appropriate translation
      annotations.push(...this.checkTranslationPolicy(entry, source, target));
    }

    return annotations;
  }

  /**
   * Check 'avoid' policy - flag any usage of avoided terms in target
   */
  private checkAvoidPolicy(entry: GlossaryEntry, target: string): Annotation[] {
    const annotations: Annotation[] = [];

    for (const avoidedTerm of entry.targets) {
      const avoidRegex = new RegExp(`\\b${escapeRegex(avoidedTerm)}\\b`, "gi");
      let match;

      while ((match = avoidRegex.exec(target)) !== null) {
        annotations.push({
          id: nanoid(),
          type: "glossary",
          severity: "error",
          range: {
            side: "target",
            start: match.index,
            end: match.index + match[0].length,
          },
          message: `Avoid "${avoidedTerm}"${entry.notes ? ` — ${entry.notes}` : ""}`,
          rule_id: `GLOSSARY_AVOID_${entry.id}`,
          data: {
            found: match[0],
            expected: undefined,
          },
          createdAt: new Date().toISOString(),
        });

        // Prevent infinite loop on zero-length matches
        if (match[0].length === 0) {
          avoidRegex.lastIndex++;
        }
      }
    }

    return annotations;
  }

  /**
   * Check 'prefer' policy (spec 056 / ADR-0028) — Kriolu→Kriolu preference.
   *
   * Matches `entry.source` (a disfavored Kriolu form) against the **target/Kriolu**
   * text and suggests `entry.targets[0]` (the preferred form). Mode-agnostic: it
   * never reads the source/English text, so it fires in monolingual mode too.
   *
   * Uses Unicode-aware word boundaries (`unicodeWord`) rather than JS `\b`, so
   * `prefer "sa"` does NOT match inside `saúdi` (the pre-existing must/should/avoid
   * branches still use `\b` — a separate latent bug, out of scope here).
   *
   * Autofix (FR-003): `data.found` = the matched span, `data.expected` = `targets[0]`.
   * When no preferred form is available, `expected` is left `undefined` so the
   * autofix chokepoint (`applyFix`) offers no replacement.
   */
  private checkPreferPolicy(
    entry: GlossaryEntry,
    target: string
  ): Annotation[] {
    const annotations: Annotation[] = [];

    if (!entry.source) {
      return annotations;
    }

    const preferred = entry.targets[0];
    const preferRegex = new RegExp(
      unicodeWord(escapeRegex(entry.source)),
      "giu"
    );
    let match;

    while ((match = preferRegex.exec(target)) !== null) {
      annotations.push({
        id: nanoid(),
        type: "glossary",
        severity: "warning",
        range: {
          side: "target",
          start: match.index,
          end: match.index + match[0].length,
        },
        message: preferred
          ? `Prefer "${preferred}" over "${entry.source}"${entry.notes ? ` — ${entry.notes}` : ""}`
          : `Avoid "${entry.source}"${entry.notes ? ` — ${entry.notes}` : ""}`,
        rule_id: `GLOSSARY_PREFER_${entry.id}`,
        data: {
          found: match[0],
          // Only offer an autofix when a preferred replacement exists.
          expected: preferred || undefined,
        },
        createdAt: new Date().toISOString(),
      });

      // Prevent infinite loop on zero-length matches
      if (match[0].length === 0) {
        preferRegex.lastIndex++;
      }
    }

    return annotations;
  }

  /**
   * Check 'must' and 'should' policies
   */
  private checkTranslationPolicy(
    entry: GlossaryEntry,
    source: string,
    target: string
  ): Annotation[] {
    const annotations: Annotation[] = [];

    // Check if source term is present in source text
    const sourceRegex = new RegExp(`\\b${escapeRegex(entry.source)}\\b`, "gi");

    if (!sourceRegex.test(source)) {
      // Source term not present, no need to check
      return [];
    }

    // Check if any target term is present
    const hasAnyTarget = entry.targets.some((t) => {
      const targetRegex = new RegExp(`\\b${escapeRegex(t)}\\b`, "i");
      return targetRegex.test(target);
    });

    // Check if preferred (first) target is present
    const preferredTarget = entry.targets[0];
    const hasPreferred = preferredTarget
      ? new RegExp(`\\b${escapeRegex(preferredTarget)}\\b`, "i").test(target)
      : false;

    if (entry.policy === "must" && !hasAnyTarget) {
      // Error: required translation missing — document-level sentinel
      annotations.push({
        id: nanoid(),
        type: "glossary",
        severity: "error",
        range: {
          side: "target",
          start: 0,
          end: 0,
        },
        message: `Must translate "${entry.source}" as "${preferredTarget}"`,
        rule_id: `GLOSSARY_MUST_${entry.id}`,
        data: {
          found: undefined,
          expected: preferredTarget,
          candidates: entry.targets.slice(1),
        },
        createdAt: new Date().toISOString(),
      });
    } else if (entry.policy === "should" && hasAnyTarget && !hasPreferred) {
      // Warning: locate the non-preferred term in the target text
      for (const altTarget of entry.targets.slice(1)) {
        const altRegex = new RegExp(`\\b${escapeRegex(altTarget)}\\b`, "gi");
        let match;

        while ((match = altRegex.exec(target)) !== null) {
          annotations.push({
            id: nanoid(),
            type: "glossary",
            severity: "warning",
            range: {
              side: "target",
              start: match.index,
              end: match.index + match[0].length,
            },
            message: `Prefer "${preferredTarget}" for "${entry.source}"`,
            rule_id: `GLOSSARY_SHOULD_${entry.id}`,
            data: {
              found: match[0],
              expected: preferredTarget,
              candidates: entry.targets.slice(1),
            },
            createdAt: new Date().toISOString(),
          });

          if (match[0].length === 0) {
            altRegex.lastIndex++;
          }
        }
      }
    }

    return annotations;
  }
}

/**
 * Create a new GlossaryCheck instance
 */
export function createGlossaryCheck(): GlossaryCheck {
  return new GlossaryCheck();
}
