'use client';

import { useEffect, useId } from 'react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  side?: 'left' | 'right';
  width?: string;
}

/**
 * Slide-from-side drawer overlay.
 * Built from the ConfirmDialog overlay pattern.
 */
export function Drawer({ open, onClose, children, side = 'left', width = '280px' }: DrawerProps) {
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

  const isLeft = side === 'left';

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute top-0 bottom-0 bg-background border-border shadow-xl flex flex-col transition-transform duration-200
          ${isLeft ? 'left-0 border-r translate-x-0' : 'right-0 border-l translate-x-0'}`}
        style={{ width }}
      >
        {children}
      </div>
    </div>
  );
}
