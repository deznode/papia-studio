"use client";

import { useState } from "react";
import { WordCorrectionService } from "@/lib/storage/word-corrections";
import { downloadBlob } from "@/lib/utils";

interface DictionaryExportProps {
  sourceId: string;
  correctionCount: number;
}

export function DictionaryExport({
  sourceId,
  correctionCount,
}: DictionaryExportProps) {
  const [exported, setExported] = useState(false);

  const handleExport = async () => {
    const patch = await WordCorrectionService.exportPatch(sourceId);
    const json = JSON.stringify(patch, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const date = new Date().toISOString().slice(0, 10);
    downloadBlob(blob, `dictionary-corrections-${sourceId}-${date}.json`);

    setExported(true);
    setTimeout(() => setExported(false), 3000);
  };

  if (correctionCount === 0) return null;

  return (
    <button
      onClick={handleExport}
      className="text-[11px] font-medium text-foreground-faint transition-colors hover:text-foreground"
      title={`Export ${correctionCount} correction${correctionCount !== 1 ? "s" : ""}`}
    >
      {exported ? `Exported ${correctionCount}` : `Export (${correctionCount})`}
    </button>
  );
}
