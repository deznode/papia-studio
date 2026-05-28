"use client";

import { useEffect, useId, useState } from "react";
import type { DictEntry } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";
import type { SuggestFixPayload } from "./MobileDictionary";

export interface SuggestFixSheetProps {
  open: boolean;
  mode: "empty" | "edit";
  entry: DictEntry | null;
  onClose: () => void;
  onSubmit: (payload: SuggestFixPayload) => Promise<void>;
}

type Reason = SuggestFixPayload["reason"];

const REASON_OPTIONS: { value: Reason; label: string }[] = [
  { value: "wrong-gloss", label: "Wrong gloss" },
  { value: "ocr-error", label: "OCR error in original" },
  { value: "wrong-pos", label: "Wrong part of speech" },
  { value: "other", label: "Other" },
];

const POS_OPTIONS = [
  { value: "", label: "—" },
  { value: "noun", label: "Noun" },
  { value: "verb", label: "Verb" },
  { value: "adj", label: "Adjective" },
  { value: "adv", label: "Adverb" },
  { value: "prep", label: "Preposition" },
  { value: "conj", label: "Conjunction" },
  { value: "pron", label: "Pronoun" },
  { value: "intj", label: "Interjection" },
];

export function SuggestFixSheet(props: SuggestFixSheetProps) {
  const { open, mode, entry, onClose, onSubmit } = props;

  const titleId = useId();
  const [word, setWord] = useState("");
  const [english, setEnglish] = useState("");
  const [pos, setPos] = useState("");
  const [reason, setReason] = useState<Reason>("ocr-error");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && entry) {
      setWord(entry.headword);
      setEnglish(entry.definitions[0]?.gloss ?? "");
      setPos(entry.pos ?? "");
    } else {
      setWord("");
      setEnglish("");
      setPos("");
    }
    setReason("ocr-error");
    setNote("");
    setSubmitting(false);
  }, [open, mode, entry]);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!word.trim() || !english.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        word: word.trim(),
        english: english.trim(),
        pos: pos.trim(),
        reason,
        note: note.trim(),
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const canSend = word.trim().length > 0 && english.trim().length > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="fullscreen"
      labelledBy={titleId}
      className="bg-[#F5F5F7]"
    >
      <div className="flex h-full flex-col">
        {/* Sticky nav */}
        <div className="flex items-center justify-between border-b border-[#E5E5EA] bg-white px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="text-[15px] font-medium text-[var(--primary)]"
          >
            Cancel
          </button>
          <h2 id={titleId} className="text-[15px] font-bold text-[#1C1C1E]">
            Suggest a fix
          </h2>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSend || submitting}
            className="inline-flex items-center justify-center rounded-full bg-[var(--primary)] px-4 py-1.5 text-[14px] font-semibold text-white disabled:opacity-40"
          >
            {submitting ? "Sending…" : "Send"}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-5 pb-12">
          {/* Current entry card (edit mode only) */}
          {mode === "edit" && entry ? (
            <section className="mb-5">
              <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
                Current entry
              </p>
              <div className="mt-2 rounded-[12px] border border-[#E5E5EA] bg-white px-4 py-3.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[17px] font-bold text-[#1C1C1E]">
                    {entry.headword}
                  </span>
                  {entry.pos ? (
                    <span className="text-[12px] text-[#A1A1A6] italic">
                      {entry.pos}
                    </span>
                  ) : null}
                </div>
                {entry.definitions[0]?.gloss ? (
                  <p className="mt-1 text-[14px] text-[#6E6E73]">
                    {entry.definitions[0].gloss}
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Your suggestion */}
          <section>
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
              Your suggestion
            </p>
            <div className="mt-2 space-y-3">
              <Field label="Word (ALUPEC)">
                <input
                  type="text"
                  value={word}
                  onChange={(e) => setWord(e.target.value)}
                  placeholder="bandona"
                  className="block h-11 w-full rounded-[10px] border border-[#E5E5EA] bg-white px-3 text-[15px] text-[#1C1C1E] placeholder:text-[#A1A1A6] focus:ring-2 focus:ring-[var(--ring)] focus:outline-none"
                />
              </Field>
              <Field label="English gloss">
                <input
                  type="text"
                  value={english}
                  onChange={(e) => setEnglish(e.target.value)}
                  autoFocus
                  placeholder="to abandon"
                  className="block h-11 w-full rounded-[10px] border border-[#E5E5EA] bg-white px-3 text-[15px] text-[#1C1C1E] placeholder:text-[#A1A1A6] focus:ring-2 focus:ring-[var(--ring)] focus:outline-none"
                />
              </Field>
              <Field label="Part of speech">
                <select
                  value={pos}
                  onChange={(e) => setPos(e.target.value)}
                  className="block h-11 w-full rounded-[10px] border border-[#E5E5EA] bg-white px-3 text-[15px] text-[#1C1C1E] focus:ring-2 focus:ring-[var(--ring)] focus:outline-none"
                >
                  {POS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          {/* Why? radio group */}
          <section className="mt-5">
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
              Why?
            </p>
            <div
              className="mt-2 space-y-2"
              role="radiogroup"
              aria-label="Reason"
            >
              {REASON_OPTIONS.map((opt) => {
                const active = reason === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setReason(opt.value)}
                    role="radio"
                    aria-checked={active}
                    className={
                      active
                        ? "flex w-full items-center justify-between rounded-[10px] border-[1.5px] border-[var(--primary)] bg-[oklch(0.55_0.2_260_/_0.06)] px-3.5 py-3 text-left text-[14px] font-semibold text-[var(--primary)]"
                        : "flex w-full items-center justify-between rounded-[10px] border-[1.5px] border-[#E5E5EA] bg-white px-3.5 py-3 text-left text-[14px] font-semibold text-[#1C1C1E]"
                    }
                  >
                    <span>{opt.label}</span>
                    <span
                      aria-hidden="true"
                      className={
                        active
                          ? "h-4 w-4 rounded-full border-[5px] border-[var(--primary)]"
                          : "h-4 w-4 rounded-full border border-[#A1A1A6]"
                      }
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Note textarea */}
          <section className="mt-5">
            <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
              Note
            </p>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional context for the editor…"
              className="mt-2 block w-full resize-none rounded-[10px] border border-[#E5E5EA] bg-white px-3.5 py-3 text-[14.5px] text-[#1C1C1E] placeholder:text-[#A1A1A6] focus:ring-2 focus:ring-[var(--ring)] focus:outline-none"
            />
          </section>

          {/* Thank-you info card */}
          <div className="mt-5 rounded-[10px] border-l-2 border-[var(--primary)] bg-[oklch(0.55_0.2_260_/_0.05)] px-3 py-2.5">
            <p className="text-[13px] text-[#1C1C1E]">
              An editor will review your suggestion. Obrigadu —{" "}
              <em>bu ta ajuda nu skrebe Kriolu.</em>
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-[#6E6E73]">
        {label}
      </span>
      {children}
    </label>
  );
}
