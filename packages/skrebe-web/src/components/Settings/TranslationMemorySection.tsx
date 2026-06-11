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
import { toast } from "sonner";

import { useSettings } from "@/context/SettingsContext";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
import { exportTMX, importTMX } from "@/lib/storage/tmx-export";
import { Slider } from "@/components/ui/Slider";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshCount = useCallback(async () => {
    const count = await TranslationMemoryService.count();
    setEntryCount(count);
  }, []);

  useEffect(() => {
    void refreshCount();
  }, [refreshCount]);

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
        toast.success(`Imported ${count} translation memory entries.`);
      } catch {
        toast.error("Failed to import TMX file. Please check the file format.");
      } finally {
        setIsImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [refreshCount]
  );

  const handleClear = useCallback(async () => {
    await TranslationMemoryService.clearAll();
    await refreshCount();
    onSettingChange();
  }, [refreshCount, onSettingChange]);

  return (
    <>
      <SettingsCard title="Translation Memory">
        <SettingsRow
          icon={Database}
          label="TM Entries"
          description="Approved translations stored for reuse"
          control={
            <span className="text-sm text-foreground-muted tabular-nums">
              {entryCount ?? "..."}
            </span>
          }
        />

        <SettingsRow
          icon={SlidersHorizontal}
          label="Fuzzy Threshold"
          description={`Minimum match score: ${settings.tmFuzzyThreshold}%`}
          stackOnMobile
          control={
            <Slider
              value={settings.tmFuzzyThreshold}
              min={75}
              max={100}
              step={5}
              onChange={(v) => {
                setTMFuzzyThreshold(v);
                onSettingChange();
              }}
              ariaLabel="Fuzzy match threshold"
              suffix="%"
            />
          }
        />

        <SettingsRow
          icon={Download}
          label="Export TMX"
          description="Download translation memory as TMX 1.4b"
          control={
            <Button
              variant="secondary"
              size="sm"
              disabled={!entryCount}
              onClick={() => void handleExportTMX()}
            >
              Export
            </Button>
          }
        />

        <SettingsRow
          icon={Upload}
          label="Import TMX"
          description="Load translation memory from a TMX file"
          control={
            <Button asChild variant="secondary" size="sm">
              <label className="cursor-pointer">
                {isImporting ? "Importing…" : "Import"}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".tmx,.xml"
                  onChange={(e) => void handleImportTMX(e)}
                  className="hidden"
                />
              </label>
            </Button>
          }
        />

        <SettingsRow
          icon={Trash2}
          label="Clear Translation Memory"
          description="Remove all stored translations"
          control={
            <Button
              variant="ghost"
              size="sm"
              disabled={!entryCount}
              onClick={() => setConfirmOpen(true)}
              className="border border-destructive text-destructive hover:bg-destructive/10"
            >
              Clear
            </Button>
          }
        />
      </SettingsCard>
      {confirmOpen && (
        <ConfirmDialog
          title="Clear translation memory?"
          message="Delete all stored translations. This cannot be undone."
          confirmLabel="Clear memory"
          variant="destructive"
          onConfirm={() => {
            setConfirmOpen(false);
            void handleClear();
          }}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  );
}
