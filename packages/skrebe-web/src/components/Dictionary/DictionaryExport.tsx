'use client';

import { useState } from 'react';
import { WordCorrectionService } from '@/lib/storage/word-corrections';

interface DictionaryExportProps {
  sourceId: string;
  correctionCount: number;
}

export function DictionaryExport({ sourceId, correctionCount }: DictionaryExportProps) {
  const [exported, setExported] = useState(false);

  const handleExport = async () => {
    const patch = await WordCorrectionService.exportPatch(sourceId);
    const json = JSON.stringify(patch, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);

    const a = document.createElement('a');
    a.href = url;
    a.download = `dictionary-corrections-${sourceId}-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setExported(true);
    setTimeout(() => setExported(false), 3000);
  };

  if (correctionCount === 0) return null;

  return (
    <button
      onClick={handleExport}
      className="text-[10px] font-medium text-foreground-faint hover:text-foreground transition-colors"
      title={`Export ${correctionCount} correction${correctionCount !== 1 ? 's' : ''}`}
    >
      {exported
        ? `Exported ${correctionCount}`
        : `Export (${correctionCount})`}
    </button>
  );
}
