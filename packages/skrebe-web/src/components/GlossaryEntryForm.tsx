'use client';

import { useState, useEffect } from 'react';
import { nanoid } from 'nanoid';
import type { GlossaryEntry, GlossaryPolicy } from '@papia/text-core';

interface GlossaryEntryFormProps {
  /** Existing entry for edit mode, or undefined for create */
  entry?: GlossaryEntry;
  /** Pre-fill source field in create mode (ignored when entry is provided) */
  initialSource?: string;
  /** Pre-fill target field in create mode (ignored when entry is provided) */
  initialTarget?: string;
  onSave: (entry: GlossaryEntry) => void;
  onCancel: () => void;
}

const POLICIES: { value: GlossaryPolicy; label: string; description: string }[] = [
  { value: 'must', label: 'Must', description: 'Error if translation is missing' },
  { value: 'should', label: 'Should', description: 'Warning if non-preferred term used' },
  { value: 'avoid', label: 'Avoid', description: 'Error if term appears in target' },
];

export function GlossaryEntryForm({ entry, initialSource, initialTarget, onSave, onCancel }: GlossaryEntryFormProps) {
  const isEdit = !!entry;

  const [source, setSource] = useState(entry?.source ?? initialSource ?? '');
  const [targetsText, setTargetsText] = useState(entry?.targets.join(', ') ?? initialTarget ?? '');
  const [policy, setPolicy] = useState<GlossaryPolicy>(entry?.policy ?? 'must');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [errors, setErrors] = useState<string[]>([]);

  // Escape key dismisses
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const handleSubmit = () => {
    const validationErrors: string[] = [];

    // For avoid policy, source is optional
    if (policy !== 'avoid' && !source.trim()) {
      validationErrors.push('Source term is required');
    }

    const targets = targetsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (targets.length === 0) {
      validationErrors.push('At least one target term is required');
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    onSave({
      id: entry?.id ?? nanoid(),
      source: source.trim(),
      targets,
      policy,
      notes: notes.trim() || undefined,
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
      <div className="relative bg-background border border-border rounded-lg shadow-xl p-6 w-[440px] max-w-[90vw]">
        <h3 className="text-sm font-bold text-foreground">
          {isEdit ? 'Edit Glossary Entry' : 'Add Glossary Entry'}
        </h3>

        <div className="mt-4 space-y-4">
          {/* Source term */}
          <div>
            <label className="block text-[11px] font-bold text-foreground-muted mb-1.5">
              Source Term (English)
              {policy === 'avoid' && (
                <span className="ml-1 font-normal text-foreground-faint">optional for avoid</span>
              )}
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => { setSource(e.target.value); setErrors([]); }}
              placeholder="e.g., hello"
              className="w-full px-3 py-2 text-[13px] bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-foreground-faint"
              autoFocus
            />
          </div>

          {/* Target terms */}
          <div>
            <label className="block text-[11px] font-bold text-foreground-muted mb-1.5">
              Target Terms (Kriolu)
              <span className="ml-1 font-normal text-foreground-faint">comma-separated, first is preferred</span>
            </label>
            <input
              type="text"
              value={targetsText}
              onChange={(e) => { setTargetsText(e.target.value); setErrors([]); }}
              placeholder="e.g., oi, ola"
              className="w-full px-3 py-2 text-[13px] bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-foreground-faint"
            />
          </div>

          {/* Policy radio */}
          <div>
            <label className="block text-[11px] font-bold text-foreground-muted mb-2">
              Enforcement Policy
            </label>
            <div className="space-y-2">
              {POLICIES.map((p) => (
                <label
                  key={p.value}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md border cursor-pointer transition-colors ${
                    policy === p.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-background-secondary'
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
                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                      policy === p.value ? 'border-primary' : 'border-foreground-faint'
                    }`}
                  >
                    {policy === p.value && (
                      <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    )}
                  </div>
                  <div>
                    <span className="text-[12px] font-bold text-foreground">{p.label}</span>
                    <span className="ml-2 text-[11px] text-foreground-muted">{p.description}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-bold text-foreground-muted mb-1.5">
              Notes
              <span className="ml-1 font-normal text-foreground-faint">optional</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Context or guidance for translators..."
              rows={2}
              className="w-full px-3 py-2 text-[13px] bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-foreground-faint resize-none"
            />
          </div>

          {/* Validation errors */}
          {errors.length > 0 && (
            <div className="px-3 py-2 bg-destructive/10 border border-destructive/20 rounded-md">
              {errors.map((err, i) => (
                <p key={i} className="text-[11px] text-destructive font-medium">{err}</p>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-[11px] font-bold text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md transition-all border border-border"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="px-4 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-sm"
          >
            {isEdit ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </div>
    </div>
  );
}
