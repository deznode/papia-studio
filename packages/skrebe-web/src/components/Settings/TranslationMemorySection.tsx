"use client";

import {
  useCallback,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  Database,
  Download,
  Upload,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { exportTMX, importTMX } from "@/lib/storage/tmx-export";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface TranslationMemorySectionProps {
  onSettingChange: () => void;
}

export function TranslationMemorySection({
  onSettingChange,
}: TranslationMemorySectionProps): ReactNode {
  const { settings, setTMFuzzyThreshold } = useSettings();
  const [entryCount, setEntryCount] = useState<number | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshCount = useCallback(async () => {
    const count = await TranslationMemoryService.count();
    setEntryCount(count);
  }, []);

  useEffect(() => {
    void refreshCount();
  }, [refreshCount]);

  const handleThresholdChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setTMFuzzyThreshold(Number(e.target.value));
      onSettingChange();
    },
    [setTMFuzzyThreshold, onSettingChange]
  );

  const handleExportTMX = useCallback(async () => {
    await exportTMX();
  }, []);

  const handleImportTMX = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsImporting(true);
      try {
        const count = await importTMX(file);
        await refreshCount();
        alert(`Imported ${count} translation memory entries.`);
      } catch {
        alert("Failed to import TMX file. Please check the file format.");
      } finally {
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [refreshCount]
  );

  const handleClear = useCallback(async () => {
    const confirmed = confirm(
      "Delete all translation memory entries? This cannot be undone."
    );
    if (!confirmed) return;

    const entries = await TranslationMemoryService.getAll();
    for (const entry of entries) {
      await TranslationMemoryService.delete(entry.id);
    }
    await refreshCount();
  }, [refreshCount]);

  return (
    <SettingsCard title="Translation Memory">
      <SettingsRow
        icon={Database}
        label="TM Entries"
        description="Approved translations stored for reuse"
      >
        <span className="text-sm text-foreground-muted tabular-nums">
          {entryCount ?? "..."}
        </span>
      </SettingsRow>

      <SettingsRow
        icon={SlidersHorizontal}
        label="Fuzzy Threshold"
        description={`Minimum match score: ${settings.tmFuzzyThreshold}%`}
      >
        <input
          type="range"
          min={75}
          max={100}
          step={5}
          value={settings.tmFuzzyThreshold}
          onChange={handleThresholdChange}
          className="w-24 accent-primary"
          aria-label="Fuzzy match threshold"
        />
      </SettingsRow>

      <SettingsRow
        icon={Download}
        label="Export TMX"
        description="Download translation memory as TMX 1.4b"
      >
        <button
          onClick={() => void handleExportTMX()}
          disabled={entryCount === 0}
          className="text-sm text-foreground-muted transition-colors hover:text-foreground disabled:opacity-40"
        >
          Export
        </button>
      </SettingsRow>

      <SettingsRow
        icon={Upload}
        label="Import TMX"
        description="Load translation memory from a TMX file"
      >
        <label className="cursor-pointer text-sm text-foreground-muted transition-colors hover:text-foreground">
          {isImporting ? "Importing..." : "Import"}
          <input
            ref={fileInputRef}
            type="file"
            accept=".tmx,.xml"
            onChange={(e) => void handleImportTMX(e)}
            className="hidden"
          />
        </label>
      </SettingsRow>

      <SettingsRow
        icon={Trash2}
        label="Clear Translation Memory"
        description="Remove all stored translations"
      >
        <button
          onClick={() => void handleClear()}
          disabled={entryCount === 0}
          className="text-sm text-destructive transition-colors hover:text-destructive/80 disabled:opacity-40"
        >
          Clear
        </button>
      </SettingsRow>
    </SettingsCard>
  );
}
