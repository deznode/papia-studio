'use client';

import { useEffect, useId } from 'react';

interface FullScreenOverlayProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
}

/**
 * Full-screen modal overlay for mobile panel rendering.
 * Uses the ConfirmDialog overlay pattern but fills the entire screen.
 */
export function FullScreenOverlay({ open, onClose, children, title }: FullScreenOverlayProps) {
  const titleId = useId();

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined}>
      {/* Header with close button */}
      <div className="h-14 flex items-center justify-between px-4 border-b border-border shrink-0">
        {title && <h2 id={titleId} className="text-sm font-semibold text-foreground">{title}</h2>}
        <button
          onClick={onClose}
          className="flex items-center justify-center min-w-[44px] min-h-[44px] text-foreground-muted hover:text-foreground transition-colors ml-auto"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
