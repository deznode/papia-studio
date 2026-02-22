'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const STORAGE_KEY = 'skrebe-mobile-notice-dismissed';

export function MobileNotice() {
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    setDismissed(sessionStorage.getItem(STORAGE_KEY) === 'true');
  }, []);

  if (dismissed === null || dismissed) return null;

  return (
    <div className="md:hidden flex items-center gap-3 px-4 py-2.5 bg-warning/10 border-b border-warning/20 text-warning text-xs font-medium">
      <span className="flex-1">
        Skrebe&apos;s editor works best on desktop. For the best experience, use a wider screen.
      </span>
      <button
        onClick={() => {
          sessionStorage.setItem(STORAGE_KEY, 'true');
          setDismissed(true);
        }}
        className="p-0.5 rounded hover:bg-warning/10 transition-colors shrink-0"
        aria-label="Dismiss"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
