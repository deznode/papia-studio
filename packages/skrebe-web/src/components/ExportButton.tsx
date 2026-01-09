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
      className={className ?? 'px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700'}
    >
      Export
    </button>
  );
}
