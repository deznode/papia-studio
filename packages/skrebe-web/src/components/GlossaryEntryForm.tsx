"use client";

import { useState, useEffect } from "react";
import { nanoid } from "nanoid";
import type { GlossaryEntry, GlossaryPolicy } from "@papia/text-core";

export type GlossaryScope = "global" | "bundle";

interface GlossaryEntryFormProps {
  /** Existing entry for edit mode, or undefined for create */
  entry?: GlossaryEntry;
  /** Pre-fill source field in create mode (ignored when entry is provided) */
  initialSource?: string;
  /** Pre-fill target field in create mode (ignored when entry is provided) */
  initialTarget?: string;
  /** Initial scope selection (defaults to 'global') */
  initialScope?: GlossaryScope;
  onSave: (entry: GlossaryEntry, scope: GlossaryScope) => void;
  onCancel: () => void;
}

const POLICIES: {
  value: GlossaryPolicy;
  label: string;
  description: string;
}[] = [
  {
    value: "must",
    label: "Must",
    description: "Error if translation is missing",
  },
  {
    value: "should",
    label: "Should",
    description: "Warning if non-preferred term used",
  },
  {
    value: "avoid",
    label: "Avoid",
    description: "Error if term appears in target",
  },
];

export function GlossaryEntryForm({
  entry,
  initialSource,
  initialTarget,
  initialScope = "global",
  onSave,
  onCancel,
}: GlossaryEntryFormProps) {
  const isEdit = !!entry;

  const [source, setSource] = useState(entry?.source ?? initialSource ?? "");
  const [targetsText, setTargetsText] = useState(
    entry?.targets.join(", ") ?? initialTarget ?? ""
  );
  const [policy, setPolicy] = useState<GlossaryPolicy>(entry?.policy ?? "must");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [scope, setScope] = useState<GlossaryScope>(initialScope);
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

    // For avoid policy, source is optional
    if (policy !== "avoid" && !source.trim()) {
      validationErrors.push("Source term is required");
    }

    const targets = targetsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    if (targets.length === 0) {
      validationErrors.push("At least one target term is required");
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSave(
      {
        id: entry?.id ?? nanoid(),
        source: source.trim(),
        targets,
        policy,
        notes: notes.trim() || undefined,
      },
      scope
    );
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
          {isEdit ? "Edit Glossary Entry" : "Add Glossary Entry"}
        </h3>

        {/* Scope toggle */}
        <div className="mt-3 flex h-8 w-full items-center rounded-lg bg-background-tertiary p-1">
          <button
            type="button"
            onClick={() => setScope("global")}
            className={`flex h-full grow items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-semibold transition-all ${
              scope === "global"
                ? "bg-background text-primary shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            All documents
          </button>
          <button
            type="button"
            onClick={() => setScope("bundle")}
            className={`flex h-full grow items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-semibold transition-all ${
              scope === "bundle"
                ? "bg-background text-primary shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            This document only
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Source term */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              Source Term (English)
              {policy === "avoid" && (
                <span className="ml-1 font-normal text-foreground-faint">
                  optional for avoid
                </span>
              )}
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setErrors([]);
              }}
              placeholder="e.g., hello"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
              autoFocus
            />
          </div>

          {/* Target terms */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-foreground-muted">
              Target Terms (Kriolu)
              <span className="ml-1 font-normal text-foreground-faint">
                comma-separated, first is preferred
              </span>
            </label>
            <input
              type="text"
              value={targetsText}
              onChange={(e) => {
                setTargetsText(e.target.value);
                setErrors([]);
              }}
              placeholder="e.g., oi, ola"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </div>

          {/* Policy radio */}
          <div>
            <label className="mb-2 block text-[11px] font-bold text-foreground-muted">
              Enforcement Policy
            </label>
            <div className="space-y-2">
              {POLICIES.map((p) => (
                <label
                  key={p.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 transition-colors ${
                    policy === p.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-background-secondary"
                  }`}
                >
                  <input
                    type="radio"
                    name="policy"
                    value={p.value}
                    checked={policy === p.value}
                    onChange={() => setPolicy(p.value)}
                    className="sr-only"
                  />
                  <div
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 ${
                      policy === p.value
                        ? "border-primary"
                        : "border-foreground-faint"
                    }`}
                  >
                    {policy === p.value && (
                      <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </div>
                  <div>
                    <span className="text-[12px] font-bold text-foreground">
                      {p.label}
                    </span>
                    <span className="ml-2 text-[11px] text-foreground-muted">
                      {p.description}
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
              placeholder="Context or guidance for translators..."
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
            {isEdit ? "Save Changes" : "Add Entry"}
          </button>
        </div>
      </div>
    </div>
  );
}
