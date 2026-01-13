/**
 * AnnotationTooltip Component
 *
 * Renders tooltip content for lint annotations. Shows rule name,
 * message, and optional suggestion/fix.
 *
 * Used by CodeMirror hoverTooltip extension (see lint-decorations.ts).
 */

import type { Annotation } from '@papia-asr/text-core';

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
    .replace(/^ALUPEC_/, '')
    .replace(/^PRESERVATION_/, '')
    .replace(/^GLOSSARY_/, '');

  // Split on underscore and capitalize
  const parts = cleaned.split('_');
  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(': ');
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

  return (
    <div
      className={`cm-lint-tooltip-content cm-lint-tooltip-${severity}`}
      role="tooltip"
    >
      {/* Header: severity dot + rule name */}
      <div className="cm-lint-tooltip-header">
        <span className={`cm-lint-tooltip-dot cm-lint-tooltip-dot-${severity}`} />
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
 * @param annotation - The annotation to display
 * @param onApplyFix - Optional callback to apply the fix (called when button clicked)
 */
export function createTooltipDOM(
  annotation: Annotation,
  onApplyFix?: () => void
): HTMLElement {
  const { severity, rule_id, message, data } = annotation;
  const suggestion = data?.expected ?? data?.suggestion;

  const container = document.createElement('div');
  container.className = `cm-lint-tooltip-content cm-lint-tooltip-${severity}`;
  container.setAttribute('role', 'tooltip');

  // Header
  const header = document.createElement('div');
  header.className = 'cm-lint-tooltip-header';

  const dot = document.createElement('span');
  dot.className = `cm-lint-tooltip-dot cm-lint-tooltip-dot-${severity}`;
  header.appendChild(dot);

  const ruleName = document.createElement('span');
  ruleName.className = 'cm-lint-tooltip-rule';
  ruleName.textContent = formatRuleName(rule_id);
  header.appendChild(ruleName);

  container.appendChild(header);

  // Message
  const messageEl = document.createElement('div');
  messageEl.className = 'cm-lint-tooltip-message';
  messageEl.textContent = message;
  container.appendChild(messageEl);

  // Suggestion (if available)
  if (suggestion) {
    const suggestionEl = document.createElement('div');
    suggestionEl.className = 'cm-lint-tooltip-suggestion';
    suggestionEl.textContent = 'Suggestion: ';

    const codeEl = document.createElement('code');
    codeEl.textContent = suggestion;
    suggestionEl.appendChild(codeEl);

    container.appendChild(suggestionEl);
  }

  // Apply fix button (Phase 5: T026)
  // Only show when there's an expected fix value AND a callback is provided
  if (data?.expected && onApplyFix) {
    const actionsEl = document.createElement('div');
    actionsEl.className = 'cm-lint-tooltip-actions';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cm-lint-tooltip-fix-btn';
    button.textContent = 'Apply fix';
    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onApplyFix();
    });

    actionsEl.appendChild(button);
    container.appendChild(actionsEl);
  }

  return container;
}
