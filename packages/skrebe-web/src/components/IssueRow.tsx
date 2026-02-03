'use client';

import type { Annotation } from '@papia/text-core';

interface IssueRowProps {
  /** The annotation to display */
  annotation: Annotation;
  /** Click handler for navigation */
  onClick: () => void;
  /** Whether this row is currently active/selected */
  isActive?: boolean;
  /** Line number for display (optional) */
  lineNumber?: number;
}

/**
 * Format rule_id into human-readable form
 * e.g., "ALUPEC_CALQUE_MAS" -> "Calque Mas"
 */
function formatRuleId(ruleId: string): string {
  // Remove prefix and split by underscore
  const parts = ruleId.replace(/^ALUPEC_|^PRESERVATION_|^GLOSSARY_/, '').split('_');
  // Capitalize each part
  return parts.map((p) => p.charAt(0) + p.slice(1).toLowerCase()).join(' ');
}

/**
 * IssueRow - Single issue list item (40px height)
 *
 * Displays severity dot, message, and optional line number.
 * Clickable for navigation to issue location in editor.
 */
export function IssueRow({ annotation, onClick, isActive = false, lineNumber }: IssueRowProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className={`group flex items-start gap-3 h-10 px-3 cursor-pointer transition-colors border-b border-border/50 last:border-0 ${
        isActive
          ? 'bg-primary/5'
          : 'hover:bg-background-secondary'
      }`}
    >
      {/* Severity shape: circle=error, triangle=warning, square=info */}
      <div className="shrink-0 mt-3" aria-label={`${annotation.severity} severity`}>
        <SeverityIcon severity={annotation.severity} />
      </div>

      {/* Message and rule name */}
      <div className="flex-1 min-w-0 flex flex-col justify-center h-full py-1.5">
        <p className="text-[13px] font-medium leading-tight text-foreground truncate">
          {annotation.message}
        </p>
        <p className="text-[10px] text-foreground-faint truncate mt-0.5">
          {formatRuleId(annotation.rule_id)}
        </p>
      </div>

      {/* Line number pill */}
      {lineNumber !== undefined && (
        <div className="shrink-0 flex items-center h-full">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-background-tertiary text-foreground-muted text-[10px] font-mono group-hover:bg-primary/10 group-hover:text-primary transition-colors">
            {lineNumber === 0 ? 'Doc' : `L${lineNumber}`}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Severity shape icons for accessibility:
 * - error: filled circle (red)
 * - warning: filled triangle (amber)
 * - info: filled square (blue)
 */
function SeverityIcon({ severity }: { severity: Annotation['severity'] }) {
  switch (severity) {
    case 'error':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <circle cx="5" cy="5" r="5" className="fill-destructive" />
        </svg>
      );
    case 'warning':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <polygon points="5,0 10,10 0,10" className="fill-warning" />
        </svg>
      );
    case 'info':
      return (
        <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <rect x="0" y="0" width="10" height="10" className="fill-primary" />
        </svg>
      );
  }
}
