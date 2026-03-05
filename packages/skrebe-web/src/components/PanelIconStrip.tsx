'use client';

import type { ReactNode } from 'react';
import type { CheckSummary } from '@papia/text-core';
import type { RightPanel } from '@/types';

interface PanelIconStripProps {
  activePanel: RightPanel;
  onTogglePanel: (panel: Exclude<RightPanel, 'none'>) => void;
  issuesSummary: CheckSummary | null;
  versionCount: number;
  reviewLogCount: number;
  glossaryCount: number;
  wordListCount: number;
}

type BadgeSeverity = 'error' | 'warning' | 'info';

interface BadgeInfo {
  count: number;
  severity?: BadgeSeverity;
}

interface PanelItem {
  id: Exclude<RightPanel, 'none'>;
  label: string;
  shortcut: string;
  icon: ReactNode;
}

const BADGE_SEVERITY_STYLES: Record<BadgeSeverity, string> = {
  error: 'bg-destructive/15 text-destructive',
  warning: 'bg-warning/15 text-warning',
  info: 'bg-primary/15 text-primary',
};

const BADGE_DEFAULT_STYLE = 'bg-foreground-faint/15 text-foreground-muted';

const PANEL_ITEMS: PanelItem[] = [
  {
    id: 'issues',
    label: 'Issues',
    shortcut: '\u2318\u21E7M',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
  {
    id: 'history',
    label: 'History',
    shortcut: '\u2318\u21E7H',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    id: 'reviewlog',
    label: 'Review Log',
    shortcut: '\u2318\u21E7R',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    id: 'glossary',
    label: 'Glossary',
    shortcut: '\u2318\u21E7G',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    id: 'wordlist',
    label: 'Word List',
    shortcut: '\u2318K',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
      </svg>
    ),
  },
];

export function PanelIconStrip({
  activePanel,
  onTogglePanel,
  issuesSummary,
  versionCount,
  reviewLogCount,
  glossaryCount,
  wordListCount,
}: PanelIconStripProps) {
  function getBadge(panelId: PanelItem['id']): BadgeInfo | null {
    switch (panelId) {
      case 'issues': {
        const count = issuesSummary?.total ?? 0;
        if (count === 0) return null;
        let severity: BadgeSeverity = 'info';
        if (issuesSummary!.errors > 0) severity = 'error';
        else if (issuesSummary!.warnings > 0) severity = 'warning';
        return { count, severity };
      }
      case 'history': return versionCount > 0 ? { count: versionCount } : null;
      case 'reviewlog': return reviewLogCount > 0 ? { count: reviewLogCount } : null;
      case 'glossary': return glossaryCount > 0 ? { count: glossaryCount } : null;
      case 'wordlist': return wordListCount > 0 ? { count: wordListCount } : null;
    }
  }

  return (
    <div className="w-12 border-l border-border bg-background-secondary flex flex-col items-center shrink-0">
      <div className="h-9 shrink-0 border-b border-border w-full" />
      <div className="flex flex-col items-center py-2 gap-1 w-full">
      {PANEL_ITEMS.map((item) => {
        const isActive = activePanel === item.id;
        const badge = getBadge(item.id);

        return (
          <button
            key={item.id}
            onClick={() => onTogglePanel(item.id)}
            aria-label={`Toggle ${item.label}`}
            aria-pressed={isActive}
            className={`group/icon relative w-10 h-10 flex items-center justify-center border-l-2 cursor-pointer transition-colors ${
              isActive
                ? 'border-primary text-primary'
                : 'border-transparent text-foreground-muted hover:text-foreground hover:bg-background-tertiary'
            }`}
          >
            {item.icon}
            {badge && (
              <span
                className={`absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-3.5 h-3.5 px-0.5 rounded-full text-[8px] font-bold ${
                  badge.severity ? BADGE_SEVERITY_STYLES[badge.severity] : BADGE_DEFAULT_STYLE
                }`}
              >
                {badge.count > 99 ? '99+' : badge.count}
              </span>
            )}
            {/* Tooltip — appears to the left */}
            <span className="pointer-events-none absolute right-full mr-2 whitespace-nowrap rounded-md bg-popover text-popover-foreground border border-border px-2 py-1 text-xs font-medium shadow-md opacity-0 group-hover/icon:opacity-100 transition-opacity">
              {item.label}
              <span className="ml-1.5 text-foreground-muted text-[10px]">{item.shortcut}</span>
            </span>
          </button>
        );
      })}
      </div>
    </div>
  );
}
