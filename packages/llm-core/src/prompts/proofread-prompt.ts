import type {
  DictionaryContext,
  GlossaryContext,
  UserWordContext,
} from "./types.js";
import { ALUPEC_RULES_SUMMARY } from "./alupec-rules.js";
import {
  formatDictionaryContext,
  formatGlossary,
  formatUserWords,
} from "./glossary-formatter.js";

/**
 * Spec 050 proofread prompts. The system prompt sets the ALUPEC reviewer
 * persona + the category contract; the user prompt assembles an XML envelope
 * in the exact order documented in
 * `arkhe/specs/050-proofread-mode/api-contract.md § Prompt envelope`.
 *
 * Block positions for `<glossary>`, `<accepted_vocabulary>`, and
 * `<dictionary_context>` match `/api/translate` verbatim (same prose, same
 * formatters) so the implicit prompt-cache reuses tokens across the two
 * routes. Empty optional blocks are OMITTED entirely — they never appear as
 * empty tags — which is load-bearing for ADR-0021 invariance (FR-006).
 */

/**
 * Per-run knobs the proofreader honors. Today only one variant ships
 * (`"neutral"`); `"fluency"` and `"register"` are reserved in the API
 * contract for future personas.
 */
export type ProofreadVariant = "neutral";

/** Register option the user picks in the toolbar (per-run, not persisted). */
export type ProofreadRegister = "neutral" | "formal" | "informal";

/**
 * A single paragraph in the request envelope. `id` is the
 * `{8-char-hash-prefix}:{startOffset}` shape from `paragraph-hash.ts`;
 * `startOffset` is doc-relative. `hash` is the full SHA-1 (not used in the
 * prompt itself but kept on the wire for stale-detection on the server).
 */
export interface ProofreadParagraphInput {
  id: string;
  text: string;
  startOffset: number;
}

/**
 * A local-linter finding emitted next to a paragraph. The prompt presents
 * them as fixed-width rows under `<rule_hints>` so the LLM focuses on
 * already-flagged spans without re-discovering them.
 */
export interface ProofreadRuleHint {
  paragraphId: string;
  ruleId: string;
  severity: "error" | "warning";
  span: { start: number; end: number };
  message: string;
}

export interface ProofreadPromptOptions {
  paragraphs: ProofreadParagraphInput[];
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
  dictionary?: DictionaryContext[];
  ruleHints?: ProofreadRuleHint[];
  register?: ProofreadRegister;
  skipStyle?: boolean;
}

function buildPersonaSection(): string {
  return `You are an ALUPEC reviewer for Cape Verdean Kriolu (Kabverdianu) prose. The user supplies one or more paragraphs and asks for proposed revisions.

Your job:
- For each paragraph that genuinely needs revision, emit ONE proposal with the verbatim original as \`before\`, your replacement as \`after\`, a one-sentence rationale (≤200 chars), one or more categories, and the ALUPEC rule IDs / glossary IDs touched.
- For paragraphs that are already clean, omit them from the proposals array entirely. Returning an empty proposals array is correct and expected when nothing needs to change.

Strict rules:
- \`before\` MUST be the request paragraph's text character-identical — same whitespace, same Markdown, same line endings. Never paraphrase, normalize, or pretty-print \`before\`.
- NEVER emit an ALUPEC-forbidden character in \`after\`, not even inside a word you are not otherwise changing: \`ç\` (write \`s\`), \`õ\` (write \`on\`), \`ã\` (write \`an\`), \`ñ\` (write \`nh\`), and the circumflex/grave family \`â ê î ô û à\` (write the bare vowel). If your revision would introduce one, the revision is wrong — emit no proposal instead. Making the text less ALUPEC-compliant than you found it is the single worst outcome; doing nothing is strictly better.
- Acute accents ARE valid ALUPEC — \`á é í ó ú\` — and MUST be preserved where the word already carries them (\`amór\`, \`anténa\`, \`através\`). The rule above removes circumflex and grave marks ONLY. Do not strip an acute as a side effect, and never "clean up" diacritics you were not asked about. (The one acute that IS wrong is the Portuguese copula \`é\` meaning "is", which ALUPEC writes \`e\`.)
- When one paragraph contains several distinct issues, fix ALL of them in its single proposal. Do not stop at the first. A paragraph you half-corrected reads to the writer as "checked and fine", so leaving the second error is worse than leaving both.
- \`after\` MUST be character-identical to \`before\` everywhere a rule does not apply. Fix what the rules require and leave the rest alone — do not "improve" spelling, swap letters, or regularize words you were not asked about. Changing \`chuva\` to \`txuba\` when the rule is \`ch\`→\`tx\` corrupts a correct word under cover of a real fix.
- Preserve numerals, dates, URLs, code spans, and proper nouns verbatim in \`after\`. Do not spell them out or translate them.
- Preserve Markdown structure in \`after\` (headings, lists, blockquotes, links, emphasis) unless the markup itself is the issue.
- Each proposal targets ONE paragraph by \`paragraphId\` — never merge paragraphs or split one paragraph across multiple proposals.
- The glossary block (when present) is normative: enforce \`must\`, replace \`avoid\`, prefer \`should\`, and for \`prefer\` entries replace the disfavored Kriolu form with the first listed preferred form. The glossary outranks the dictionary on conflicts.
- The \`<accepted_vocabulary>\` block lists words that ARE valid Kriolu — do NOT flag or change them, regardless of register.
- The \`<dictionary_context>\` block is informational reference material — never override the glossary.
- \`<rule_hints>\` lists local-linter findings on the same document; treat them as attention pointers, not commands. You may add proposals beyond the hints and may decline a hint when the surrounding context makes it safe.

Category contract:
- \`orthography\` — ALUPEC spelling, forbidden characters (\`ç\`, \`ã\`, \`õ\`, \`ñ\`), wrong digraphs (\`ch\`→\`tx\`, \`j\`→\`dj\`), function-word calques (\`mas\`→\`ma\`, \`más\`→\`mas\`, \`pra\`→\`pa\`, \`é\` accent stripped).
- \`glossary\` — glossary-policy violations only (a term where the glossary says \`must\` / \`should\` / \`avoid\`).
- \`style\` — clarity, conciseness, register-neutral rewrites.
- \`register\` — register-specific tone shifts; only emitted when the request asks for a non-neutral register.

Per-run honors:
- When \`<options>\` has \`skip_style_rewrites: true\`, do NOT emit proposals whose ONLY category is \`style\`. If \`style\` would be one of several categories, omit the \`style\` tag and keep the others.
- When \`<options>\` has \`register: neutral\`, do NOT emit proposals whose ONLY category is \`register\`. (Same omission rule applies when register is one of several tags.)`;
}

/**
 * Build the proofread system prompt. Stable across requests of the same
 * variant (today only `"neutral"` ships) so Gemini's implicit prompt cache
 * can amortize the persona + ALUPEC rules across runs.
 */
export function buildProofreadSystemPrompt(
  variant: ProofreadVariant = "neutral"
): string {
  // `variant` is currently single-valued (`"neutral"`) — the parameter is
  // kept in the signature so the api-contract's reserved `"fluency"` /
  // `"register"` personas can branch here later without a breaking call-
  // site change. `void` suppresses the unused-param lint until that day.
  void variant;
  return [buildPersonaSection(), ALUPEC_RULES_SUMMARY].join("\n\n");
}

function formatRuleHints(hints: ProofreadRuleHint[]): string {
  if (hints.length === 0) return "";
  // Fixed-shape rows: `paragraph_id rule_id severity span_start span_end message`
  return hints
    .map(
      (h) =>
        `${h.paragraphId} ${h.ruleId} ${h.severity} ${h.span.start} ${h.span.end} ${h.message}`
    )
    .join("\n");
}

function formatParagraph(paragraph: ProofreadParagraphInput): string {
  return `<paragraph id="${paragraph.id}" offset="${paragraph.startOffset}">\n${paragraph.text}\n</paragraph>`;
}

function formatParagraphs(paragraphs: ProofreadParagraphInput[]): string {
  return paragraphs.map(formatParagraph).join("\n");
}

/**
 * Build the user prompt for proofreading. Emits the XML envelope in the
 * declared order:
 *
 *   <glossary> → <accepted_vocabulary> → <dictionary_context>
 *     → <options> → <rule_hints> → <paragraphs>
 *
 * Empty optional blocks are omitted entirely (never emitted as empty tags).
 * The first three blocks are byte-identical to `/api/translate` (same prose
 * + same formatters) for implicit prompt-cache reuse. `<options>` and
 * `<paragraphs>` are always present because they carry per-run state and
 * the work to be reviewed.
 */
export function buildProofreadUserPrompt(
  options: ProofreadPromptOptions
): string {
  const sections: string[] = [];

  const glossaryText = formatGlossary(options.glossary ?? []);
  if (glossaryText) {
    sections.push(`<glossary>\n${glossaryText}\n</glossary>`);
  }

  const userWordsText = formatUserWords(options.userWords ?? []);
  if (userWordsText) {
    sections.push(
      `<accepted_vocabulary>\nThese words are valid Kriolu — do not flag or change them:\n${userWordsText}\n</accepted_vocabulary>`
    );
  }

  const dictionaryText = formatDictionaryContext(options.dictionary ?? []);
  if (dictionaryText) {
    sections.push(
      `<dictionary_context>\nReference glosses from the user's opted-in dictionary collections (informational; the glossary block above wins on conflicts):\n${dictionaryText}\n</dictionary_context>`
    );
  }

  const register: ProofreadRegister = options.register ?? "neutral";
  const skipStyle = options.skipStyle ?? false;
  sections.push(
    `<options>\nregister: ${register}\nskip_style_rewrites: ${skipStyle}\n</options>`
  );

  const ruleHintsText = formatRuleHints(options.ruleHints ?? []);
  if (ruleHintsText) {
    sections.push(`<rule_hints>\n${ruleHintsText}\n</rule_hints>`);
  }

  sections.push(
    `<paragraphs>\n${formatParagraphs(options.paragraphs)}\n</paragraphs>`
  );

  return sections.join("\n\n");
}
