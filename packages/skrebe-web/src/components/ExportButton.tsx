'use client';

import type { DocumentBundle } from '@papia-asr/text-core';
import { exportBundle } from '@/lib/storage/export';

interface ExportButtonProps {
  bundle: DocumentBundle;
  className?: string;
}

export function ExportButton({ bundle, className }: ExportButtonProps) {
  return (
    <button
      onClick={() => exportBundle(bundle)}
      className={className ?? 'px-4 py-2 bg-secondary text-secondary-foreground border border-border rounded-md hover:bg-background-tertiary font-medium transition-colors'}
    >
      Export
    </button>
  );
}
