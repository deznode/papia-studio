"use client";

import { useState, useEffect } from "react";
import { nanoid } from "nanoid";
import type { UserWord } from "@/lib/storage/db";
import type { PartOfSpeech, Dialect } from "@papia/text-core";

interface UserWordFormProps {
  /** Existing word for edit mode, or undefined for create */
  word?: UserWord;
  /** Pre-fill word text (e.g., from editor selection) */
  initialWord?: string;
  onSave: (word: UserWord) => void;
  onCancel: () => void;
}

const POS_OPTIONS: { value: PartOfSpeech; label: string }[] = [
  { value: "noun", label: "Noun" },
  { value: "verb", label: "Verb" },
  { value: "adj", label: "Adjective" },
  { value: "adv", label: "Adverb" },
  { value: "prep", label: "Preposition" },
  { value: "conj", label: "Conjunction" },
  { value: "pron", label: "Pronoun" },
  { value: "intj", label: "Interjection" },
  { value: "art", label: "Article" },
  { value: "other", label: "Other" },
];

const DIALECT_OPTIONS: {
  value: Dialect | "common";
  label: string;
  description: string;
}[] = [
  { value: "common", label: "Common", description: "Used in all dialects" },
  {
    value: "badiu",
    label: "Badiu (Sotavento)",
    description: "Santiago, Fogo, Brava, Maio",
  },
  {
    value: "sanpajudu",
    label: "Sanpajudu (Barlavento)",
    description: "São Vicente, Santo Antão, Sal, etc.",
  },
];

export function UserWordForm({
  word,
  initialWord,
  onSave,
  onCancel,
}: UserWordFormProps) {
  const isEdit = !!word;

  const [wordText, setWordText] = useState(word?.word ?? initialWord ?? "");
  const [english, setEnglish] = useState(word?.english ?? "");
  const [pos, setPos] = useState<PartOfSpeech | "">(word?.pos ?? "");
  const [dialect, setDialect] = useState<Dialect>(word?.dialect ?? "common");
  const [notes, setNotes] = useState(word?.notes ?? "");
  const [errors, setErrors] = useState<string[]>([]);

  // Escape key dismisses
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const handleSubmit = () => {
    const validationErrors: string[] = [];

    if (!wordText.trim()) {
      validationErrors.push("Word is required");
    }

    // Check for valid ALUPEC characters (basic validation)
    const invalidChars = wordText.match(/[çõñãêîôûàèìòù]/gi);
    if (invalidChars) {
      validationErrors.push(
        `Contains non-ALUPEC characters: ${[...new Set(invalidChars)].join(", ")}`
      );
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSave({
      id: word?.id ?? nanoid(),
      word: wordText.trim().toLowerCase(),
      english: english.trim() || undefined,
      pos: pos || undefined,
      dialect,
      notes: notes.trim() || undefined,
      source: word?.source ?? "user",
      createdAt: word?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog card */}
      <div className="relative w-[440px] max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl">
        <h3 className="text-sm font-bold text-foreground">
          {isEdit ? "Edit Word" : "Add Word to Dictionary"}
        </h3>

        <div className="mt-4 space-y-4">
          {/* Word */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              Kriolu Word (ALUPEC)
            </label>
            <input
              type="text"
              value={wordText}
              onChange={(e) => {
                setWordText(e.target.value);
                setErrors([]);
              }}
              placeholder="e.g., djanta"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
              autoFocus
            />
          </div>

          {/* English translation */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              English Translation
              <span className="ml-1 font-normal text-foreground-faint">
                optional
              </span>
            </label>
            <input
              type="text"
              value={english}
              onChange={(e) => setEnglish(e.target.value)}
              placeholder="e.g., dinner"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          {/* Part of Speech */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              Part of Speech
              <span className="ml-1 font-normal text-foreground-faint">
                optional
              </span>
            </label>
            <select
              value={pos}
              onChange={(e) => setPos(e.target.value as PartOfSpeech | "")}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
            >
              <option value="">Select...</option>
              {POS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Dialect */}
          <div>
            <label className="mb-2 block text-[11px] font-bold text-foreground-muted">
              Dialect
            </label>
            <div className="space-y-2">
              {DIALECT_OPTIONS.map((d) => (
                <label
                  key={d.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors ${
                    dialect === d.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-background-secondary"
                  }`}
                >
                  <input
                    type="radio"
                    name="dialect"
                    value={d.value}
                    checked={dialect === d.value}
                    onChange={() => setDialect(d.value)}
                    className="sr-only"
                  />
                  <div
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                      dialect === d.value
                        ? "border-primary"
                        : "border-foreground-faint"
                    }`}
                  >
                    {dialect === d.value && (
                      <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </div>
                  <div>
                    <span className="text-[12px] font-bold text-foreground">
                      {d.label}
                    </span>
                    <span className="ml-2 text-[11px] text-foreground-muted">
                      {d.description}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              Notes
              <span className="ml-1 font-normal text-foreground-faint">
                optional
              </span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Usage notes, context..."
              rows={2}
              className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          {/* Validation errors */}
          {errors.length > 0 && (
            <div className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2">
              {errors.map((err, i) => (
                <p key={i} className="text-[11px] font-medium text-destructive">
                  {err}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
          >
            {isEdit ? "Save Changes" : "Add Word"}
          </button>
        </div>
      </div>
    </div>
  );
}
