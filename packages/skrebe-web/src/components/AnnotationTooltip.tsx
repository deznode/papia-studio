/**
 * AnnotationTooltip Component
 *
 * Renders tooltip content for lint annotations. Shows rule name,
 * message, optional suggestion/fix, and alternative candidates.
 *
 * Used by CodeMirror hoverTooltip extension (see lint-decorations.ts).
 */

import { dictionaryWord } from "@papia/text-core";
import type { Annotation, SuggestionCandidate } from "@papia/text-core";
import { suggestionBridge } from "@/lib/editor/lint-decorations";

/**
 * Every string the CodeMirror tooltip prints.
 *
 * `createTooltipDOM` runs inside a `hoverTooltip`, where no hook can reach, so
 * the labels arrive already resolved — from `useLintTooltipLabels` via
 * `suggestionBridge.labels`. Required rather than defaulted: a default here
 * would be a module-scope English string, the defect this type exists to close.
 */
export interface TooltipLabels {
  suggestion: string;
  applyFix: string;
  addToDictionary: string;
  alternatives: string;
  loadingSuggestions: string;
  getAiAlternatives: string;
  apply: string;
  sources: Record<SuggestionCandidate["source"], string>;
}

interface AnnotationTooltipProps {
  annotation: Annotation;
  onApplyFix?: () => void;
}

/**
 * Format a rule_id into a human-readable name
 * e.g., "ALUPEC_CALQUE_MAS" -> "Calque: Mas"
 */
function formatRuleName(ruleId: string): string {
  // Remove common prefixes
  const cleaned = ruleId
    .replace(/^ALUPEC_/, "")
    .replace(/^PRESERVATION_/, "")
    .replace(/^GLOSSARY_/, "");

  // Split on underscore and capitalize
  const parts = cleaned.split("_");
  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(": ");
}

/**
 * AnnotationTooltip - React component for tooltip display
 */
export function AnnotationTooltip({
  annotation,
  onApplyFix,
}: AnnotationTooltipProps) {
  const { severity, rule_id, message, data } = annotation;

  // Determine if we have a suggested fix
  const suggestion = data?.expected ?? data?.suggestion;
  const hasFix = !!suggestion && !!onApplyFix;

  // The word to offer for "Add to dictionary": full word, fragment fallback.
  const dictWord = dictionaryWord(data);

  return (
    <div
      className={`cm-lint-tooltip-content cm-lint-tooltip-${severity}`}
      role="tooltip"
    >
      {/* Header: severity dot + rule name */}
      <div className="cm-lint-tooltip-header">
        <span
          className={`cm-lint-tooltip-dot cm-lint-tooltip-dot-${severity}`}
        />
        <span className="cm-lint-tooltip-rule">{formatRuleName(rule_id)}</span>
      </div>

      {/* Message */}
      <div className="cm-lint-tooltip-message">{message}</div>

      {/* Suggestion block (if available) */}
      {suggestion && (
        <div className="cm-lint-tooltip-suggestion">
          Suggestion: <code>{suggestion}</code>
        </div>
      )}

      {/* Apply fix button (prep for Phase 5, T026-T029) */}
      {hasFix && (
        <div className="cm-lint-tooltip-actions">
          <button
            type="button"
            className="cm-lint-tooltip-fix-btn"
            onClick={onApplyFix}
          >
            Apply fix
          </button>
        </div>
      )}

      {/* Add to dictionary button for ALUPEC annotations. */}
      {annotation.type === "alupec" && dictWord && (
        <div className="cm-lint-tooltip-actions">
          <button
            type="button"
            className="cm-lint-tooltip-dict-btn"
            onClick={() => suggestionBridge.addToWordList(dictWord)}
          >
            Add to dictionary
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Create DOM element for CodeMirror tooltip
 *
 * This function creates a vanilla DOM element that can be used
 * in CodeMirror's hoverTooltip extension. It mirrors the React
 * component structure but uses direct DOM manipulation.
 *
 * Includes a candidates section that reads from suggestionBridge.
 *
 * @param annotation - The annotation to display
 * @param labels - Catalog-resolved copy (see `TooltipLabels`)
 * @param onApplyFix - Optional callback to apply the fix (called when button clicked)
 */
export function createTooltipDOM(
  annotation: Annotation,
  labels: TooltipLabels,
  onApplyFix?: () => void
): HTMLElement {
  const { severity, rule_id, message, data } = annotation;
  const suggestion = data?.expected ?? data?.suggestion;

  const container = document.createElement("div");
  container.className = `cm-lint-tooltip-content cm-lint-tooltip-${severity}`;
  container.setAttribute("role", "tooltip");

  // Header
  const header = document.createElement("div");
  header.className = "cm-lint-tooltip-header";

  const dot = document.createElement("span");
  dot.className = `cm-lint-tooltip-dot cm-lint-tooltip-dot-${severity}`;
  header.appendChild(dot);

  const ruleName = document.createElement("span");
  ruleName.className = "cm-lint-tooltip-rule";
  ruleName.textContent = formatRuleName(rule_id);
  header.appendChild(ruleName);

  container.appendChild(header);

  // Message
  const messageEl = document.createElement("div");
  messageEl.className = "cm-lint-tooltip-message";
  messageEl.textContent = message;
  container.appendChild(messageEl);

  // Suggestion (if available)
  if (suggestion) {
    const suggestionEl = document.createElement("div");
    suggestionEl.className = "cm-lint-tooltip-suggestion";
    suggestionEl.textContent = `${labels.suggestion} `;

    const codeEl = document.createElement("code");
    codeEl.textContent = suggestion;
    suggestionEl.appendChild(codeEl);

    container.appendChild(suggestionEl);
  }

  // Apply fix button (Phase 5: T026)
  // Only show when there's an expected fix value AND a callback is provided
  if (data?.expected && onApplyFix) {
    const actionsEl = document.createElement("div");
    actionsEl.className = "cm-lint-tooltip-actions";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "cm-lint-tooltip-fix-btn";
    button.textContent = labels.applyFix;
    button.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onApplyFix();
    });

    actionsEl.appendChild(button);
    container.appendChild(actionsEl);
  }

  // Add to dictionary button for ALUPEC annotations.
  const dictWord = dictionaryWord(data);
  if (annotation.type === "alupec" && dictWord) {
    const dictActionsEl = document.createElement("div");
    dictActionsEl.className = "cm-lint-tooltip-actions";

    const dictBtn = document.createElement("button");
    dictBtn.type = "button";
    dictBtn.className = "cm-lint-tooltip-dict-btn";
    dictBtn.textContent = labels.addToDictionary;
    dictBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      suggestionBridge.addToWordList(dictWord);
    });

    dictActionsEl.appendChild(dictBtn);
    container.appendChild(dictActionsEl);
  }

  // Candidates section (suggestion alternatives)
  appendCandidatesSection(container, annotation, labels);

  return container;
}

/**
 * Append the candidates section to a tooltip container.
 *
 * Reads current candidates from suggestionBridge, renders them as rows,
 * and adds a "Get AI alternatives" button for on-demand LLM fetch.
 */
function appendCandidatesSection(
  container: HTMLElement,
  annotation: Annotation,
  labels: TooltipLabels
): void {
  const candidates = suggestionBridge.getCandidates(annotation.id);
  const fetched = suggestionBridge.hasFetchedAI(annotation.id);
  const loading = suggestionBridge.isLoading(annotation.id);

  const hasCandidates = candidates.length > 0;
  const showAIButton = !fetched && !loading;
  const showSection = hasCandidates || showAIButton || loading;

  if (!showSection) return;

  const section = document.createElement("div");
  section.className = "cm-lint-tooltip-candidates";

  // Title
  if (hasCandidates) {
    const title = document.createElement("div");
    title.className = "cm-lint-tooltip-candidates-title";
    title.textContent = labels.alternatives;
    section.appendChild(title);
  }

  // Candidate rows
  for (const candidate of candidates) {
    section.appendChild(createCandidateRow(candidate, annotation, labels));
  }

  // "Get AI alternatives" button or loading indicator
  if (loading) {
    const loadingBtn = document.createElement("button");
    loadingBtn.type = "button";
    loadingBtn.className = "cm-lint-tooltip-ai-btn";
    loadingBtn.disabled = true;
    loadingBtn.textContent = labels.loadingSuggestions;
    section.appendChild(loadingBtn);
  } else if (showAIButton) {
    const aiBtn = document.createElement("button");
    aiBtn.type = "button";
    aiBtn.className = "cm-lint-tooltip-ai-btn";
    aiBtn.textContent = labels.getAiAlternatives;
    aiBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Disable and show loading
      aiBtn.disabled = true;
      aiBtn.textContent = labels.loadingSuggestions;

      suggestionBridge.requestAISuggestions(annotation.id).then(() => {
        // After fetch, re-render candidates if tooltip is still in the DOM
        if (!container.isConnected) return;

        // Remove old candidates section and re-append with new data
        // Re-read the bridge rather than reuse the labels captured when the
        // tooltip opened: the locale may have changed while the fetch ran.
        section.remove();
        appendCandidatesSection(container, annotation, suggestionBridge.labels);
      });
    });
    section.appendChild(aiBtn);
  }

  container.appendChild(section);
}

/**
 * Create a single candidate row element.
 */
function createCandidateRow(
  candidate: SuggestionCandidate,
  annotation: Annotation,
  labels: TooltipLabels
): HTMLElement {
  const row = document.createElement("div");
  row.className = "cm-lint-tooltip-candidate-row";

  // Source badge
  const badge = document.createElement("span");
  badge.className = `cm-lint-tooltip-candidate-badge cm-lint-tooltip-candidate-badge-${candidate.source}`;
  badge.textContent = labels.sources[candidate.source];
  row.appendChild(badge);

  // Candidate text
  const text = document.createElement("span");
  text.className = "cm-lint-tooltip-candidate-text";
  text.textContent = candidate.text;
  row.appendChild(text);

  // Apply button
  const applyBtn = document.createElement("button");
  applyBtn.type = "button";
  applyBtn.className = "cm-lint-tooltip-candidate-apply";
  applyBtn.textContent = labels.apply;
  applyBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    suggestionBridge.applyCandidate(annotation, candidate);
  });
  row.appendChild(applyBtn);

  return row;
}
