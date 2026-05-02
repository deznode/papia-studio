"use client";

import { useState } from "react";
import type { DictEntry, PartOfSpeech } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import {
  POS_LABELS,
  POS_OPTIONS,
  FLAG_OPTIONS,
} from "@/lib/dictionary-constants";

const DIALECT_COMMON = {
  bg: "bg-foreground-faint/10",
  text: "text-foreground-muted",
};
const DIALECT_COLORS: Record<string, { bg: string; text: string }> = {
  santiago: { bg: "bg-warning/10", text: "text-warning" },
  "sao-vicente": { bg: "bg-primary/10", text: "text-primary" },
  common: DIALECT_COMMON,
};

interface DictionaryEntryRowProps {
  entry: DictEntry;
  correction?: WordCorrection;
  isExpanded: boolean;
  onToggle: () => void;
  onSave: (corrections: {
    word?: string;
    english?: string;
    pos?: PartOfSpeech;
    flags: string[];
    notes?: string;
  }) => void;
}

export function DictionaryEntryRow({
  entry,
  correction,
  isExpanded,
  onToggle,
  onSave,
}: DictionaryEntryRowProps) {
  const definition = entry.definitions[0];
  const posLabel = entry.pos ? (POS_LABELS[entry.pos] ?? entry.pos) : null;
  const dialectTag = entry.dialects[0] ?? "common";
  const dialectColor = DIALECT_COLORS[dialectTag] ?? DIALECT_COMMON;
  const hasCorrection =
    correction && Object.keys(correction.corrections).length > 0;
  const hasFlags = correction && correction.flags.length > 0;
  const hasUserNeedsReview =
    correction?.flags.includes("needs-review") ?? false;
  const showVirtualNeedsReview = entry.confidence === 0 && !hasUserNeedsReview;

  return (
    <div className="border-b border-border">
      <div
        className="group cursor-pointer px-4 py-1.5 transition-colors hover:bg-background-secondary"
        onClick={onToggle}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold text-foreground">
                {entry.headword}
              </span>
              {posLabel && (
                <span className="rounded bg-background-tertiary px-1.5 py-0.5 text-[10px] font-bold text-foreground-muted">
                  {posLabel}
                </span>
              )}
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${dialectColor.bg} ${dialectColor.text}`}
              >
                {dialectTag}
              </span>
              <span
                title={
                  entry.sourceId === "peace-corps"
                    ? "Peace Corps Cape Verde"
                    : entry.sourceId
                }
                className="rounded bg-success/10 px-1.5 py-0.5 text-[10px] font-bold text-success"
              >
                {entry.sourceId === "peace-corps" ? "PC" : entry.sourceId}
              </span>
              {hasCorrection && (
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                  Edited
                </span>
              )}
              {hasFlags &&
                correction.flags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-bold text-warning"
                  >
                    {flag}
                  </span>
                ))}
              {showVirtualNeedsReview && (
                <span
                  title="Gloss blanked by ADR-0011 Phase 0 cleanup (signature collision)."
                  className="rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-bold text-warning"
                >
                  needs-review
                </span>
              )}
            </div>
            {definition && (
              <p className="mt-1 truncate text-xs text-foreground-muted">
                {definition.gloss}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center">
            <svg
              className={`h-4 w-4 text-foreground-faint transition-transform ${isExpanded ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>
      </div>
      {isExpanded && (
        <DictionaryEditForm
          entry={entry}
          correction={correction}
          onSave={onSave}
          onCancel={onToggle}
        />
      )}
    </div>
  );
}

// --- Inline Edit Form ---

function DictionaryEditForm({
  entry,
  correction,
  onSave,
  onCancel,
}: {
  entry: DictEntry;
  correction?: WordCorrection;
  onSave: (data: {
    word?: string;
    english?: string;
    pos?: PartOfSpeech;
    flags: string[];
    notes?: string;
  }) => void;
  onCancel: () => void;
}) {
  const [word, setWord] = useState(
    correction?.corrections.word ?? entry.headword
  );
  const [english, setEnglish] = useState(
    correction?.corrections.english ?? entry.definitions[0]?.gloss ?? ""
  );
  const [pos, setPos] = useState<string>(
    correction?.corrections.pos ?? entry.pos ?? ""
  );
  const [flags, setFlags] = useState<Set<string>>(
    new Set(correction?.flags ?? [])
  );
  const [notes, setNotes] = useState(correction?.notes ?? "");

  const toggleFlag = (flag: string) => {
    setFlags((prev) => {
      const next = new Set(prev);
      if (next.has(flag)) next.delete(flag);
      else next.add(flag);
      return next;
    });
  };

  const handleSave = () => {
    onSave({
      word: word !== entry.headword ? word : undefined,
      english:
        english !== (entry.definitions[0]?.gloss ?? "") ? english : undefined,
      pos: pos && pos !== (entry.pos ?? "") ? (pos as PartOfSpeech) : undefined,
      flags: Array.from(flags),
      notes: notes || undefined,
    });
  };

  return (
    <div className="space-y-3 bg-background-secondary/50 px-4 pt-2 pb-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-bold tracking-wider text-foreground-faint uppercase">
            Word
          </label>
          <input
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs focus:ring-1 focus:ring-ring focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold tracking-wider text-foreground-faint uppercase">
            English
          </label>
          <input
            type="text"
            value={english}
            onChange={(e) => setEnglish(e.target.value)}
            className="w-full rounded border border-border bg-background px-2 py-1.5 text-xs focus:ring-1 focus:ring-ring focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-bold tracking-wider text-foreground-faint uppercase">
          Part of Speech
        </label>
        <select
          value={pos}
          onChange={(e) => setPos(e.target.value)}
          className="rounded border border-border bg-background px-2 py-1.5 text-xs focus:ring-1 focus:ring-ring focus:outline-none"
        >
          <option value="">Unknown</option>
          {POS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-bold tracking-wider text-foreground-faint uppercase">
          Flags
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {FLAG_OPTIONS.map((f) => (
            <label
              key={f.value}
              className="flex cursor-pointer items-center gap-1.5 text-xs text-foreground-muted"
            >
              <input
                type="checkbox"
                checked={flags.has(f.value)}
                onChange={() => toggleFlag(f.value)}
                className="rounded border-border"
              />
              {f.label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-bold tracking-wider text-foreground-faint uppercase">
          Notes
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full resize-none rounded border border-border bg-background px-2 py-1.5 text-xs focus:ring-1 focus:ring-ring focus:outline-none"
          placeholder="Optional notes about this correction..."
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={handleSave}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
          Save Correction
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
