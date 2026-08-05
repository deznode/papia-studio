"use client";

import { useMemo } from "react";
import { LANGUAGE, type DictEntry, type DictMeta } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { isUnverifiedEntry } from "@/lib/dictionary/visibility";

export interface MobileDetailProps {
  entry: DictEntry | null;
  correction: WordCorrection | undefined;
  providers: DictMeta[];
  activeProvider: string;
  onBack: () => void;
  onSuggestFix: () => void;
  onFlag: () => void;
}

const DATASET_LABEL: Record<string, string> = {
  "peace-corps": "Peace Corps",
};

function padEntryNumber(value: string): string {
  // Stable 4-digit hash of the headword so the detail nav has a "ticket
  // number" feel without us threading the filtered index through props.
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return (hash % 10000).toString().padStart(4, "0");
}

export function MobileDetail(props: MobileDetailProps) {
  const {
    entry,
    correction,
    providers,
    activeProvider,
    onBack,
    onSuggestFix,
    onFlag,
  } = props;

  const datasetLabel = useMemo(() => {
    const meta = providers.find((p) => p.id === activeProvider);
    return DATASET_LABEL[activeProvider] ?? meta?.name ?? "Dataset";
  }, [providers, activeProvider]);

  if (!entry) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center bg-[#F5F5F7] px-6 text-center text-[#6E6E73]">
        <p className="text-[15px] font-semibold text-[#1C1C1E]">
          No entry selected
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-3 text-[14px] font-semibold text-[var(--primary)]"
        >
          Back to list
        </button>
      </div>
    );
  }

  const entryNumber = padEntryNumber(entry.headword);
  const english = entry.definitions[0]?.gloss ?? "";
  const dialect = entry.dialects[0] ?? "common";
  const hasPronunciation = Boolean(entry.pronunciation);
  const flags = correction?.flags ?? [];
  const isFlagged = flags.length > 0 || isUnverifiedEntry(entry, correction);
  const examples = entry.definitions[0]?.examples ?? [];

  return (
    <div className="relative flex h-full flex-1 flex-col overflow-hidden">
      {/* Sticky nav */}
      <div className="flex items-center justify-between border-b border-[#E5E5EA] bg-white px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to list"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F7] text-[#1C1C1E]"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12.78 4.22a.75.75 0 0 1 0 1.06L8.06 10l4.72 4.72a.75.75 0 1 1-1.06 1.06l-5.25-5.25a.75.75 0 0 1 0-1.06l5.25-5.25a.75.75 0 0 1 1.06 0Z" />
          </svg>
        </button>
        <span className="text-[13px] font-medium text-[#6E6E73]">
          Entry #{entryNumber}
        </span>
        <button
          type="button"
          aria-label="More options"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F7] text-[#1C1C1E]"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 10a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Zm5.25 0a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Zm5.25 0a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Z" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pb-32">
        {/* Hero */}
        <section className="bg-white px-5 pt-5 pb-6">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
            <span className="capitalize">{dialect}</span>
            <span aria-hidden="true"> · </span>
            <span>{datasetLabel}</span>
          </p>
          <h1
            lang={LANGUAGE.KRIOLU}
            className="mt-2 text-[44px] leading-[1.05] font-bold text-[#1C1C1E]"
            style={{ letterSpacing: "-0.03em" }}
          >
            {entry.headword}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {entry.pos ? (
              <span className="text-[14px] text-[#6E6E73] italic">
                {entry.pos}
              </span>
            ) : null}
            {entry.pronunciation ? (
              <span className="font-mono text-[13px] text-[#6E6E73]">
                /{entry.pronunciation}/
              </span>
            ) : null}
            <button
              type="button"
              disabled={!hasPronunciation}
              aria-label={
                hasPronunciation ? "Play pronunciation" : "No pronunciation"
              }
              className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full border border-[var(--primary)] text-[var(--primary)] disabled:border-[#E5E5EA] disabled:text-[#A1A1A6]"
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 12 12"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M3.5 2.25a.5.5 0 0 1 .77-.42l5 3.25a.5.5 0 0 1 0 .84l-5 3.25a.5.5 0 0 1-.77-.42v-6.5Z" />
              </svg>
            </button>
          </div>
          {english ? (
            <p className="mt-4 text-[20px] leading-snug font-normal text-[#1C1C1E]">
              {english}
            </p>
          ) : null}
        </section>

        {/* Flag callout */}
        {isFlagged ? (
          <div className="mx-5 mt-4 rounded-[10px] bg-[oklch(0.82_0.16_85_/_0.14)] px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <svg
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M10 2a6 6 0 0 0-6 6v2.586l-.707.707A1 1 0 0 0 4 13h12a1 1 0 0 0 .707-1.707L16 10.586V8a6 6 0 0 0-6-6Zm0 16a2.5 2.5 0 0 0 2.45-2H7.55A2.5 2.5 0 0 0 10 18Z" />
              </svg>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#1C1C1E]">
                  Flagged for review
                </p>
                {correction?.notes ? (
                  <p className="mt-0.5 font-mono text-[12px] text-[#6E6E73]">
                    {correction.notes}
                  </p>
                ) : flags.length > 0 ? (
                  <p className="mt-0.5 font-mono text-[12px] text-[#6E6E73]">
                    {flags.join(" · ")}
                  </p>
                ) : entry.confidence === 0 ? (
                  <p className="mt-0.5 font-mono text-[12px] text-[#6E6E73]">
                    confidence=0 — needs review
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {/* Examples */}
        <section className="px-5 pt-6">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
            Examples
          </p>
          <div className="mt-2.5 rounded-[12px] border border-[#E5E5EA] bg-white px-4 py-4">
            {examples.length > 0 ? (
              <ul className="space-y-2.5">
                {examples.map((ex, idx) => (
                  <li key={idx} className="text-[14px] text-[#1C1C1E]">
                    {ex}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-[#6E6E73]">No examples yet</p>
            )}
          </div>
        </section>

        {/* Details */}
        <section className="px-5 pt-5">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
            Details
          </p>
          <div className="mt-2.5 overflow-hidden rounded-[12px] border border-[#E5E5EA] bg-white">
            <DetailRow label="Part of speech" value={entry.pos ?? "—"} />
            <DetailRow
              label="Dialect"
              value={
                entry.dialects.length > 0 ? entry.dialects.join(", ") : "—"
              }
            />
            <DetailRow label="Source" value={datasetLabel} />
          </div>
        </section>

        {/* Activity */}
        <section className="px-5 pt-5">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
            Activity
          </p>
          <div className="mt-2.5 rounded-[12px] border border-[#E5E5EA] bg-white px-4 py-4">
            <p className="text-[14px] text-[#6E6E73]">No activity yet</p>
          </div>
        </section>
      </div>

      {/* Sticky CTA */}
      <div
        className="pointer-events-none absolute right-0 bottom-0 left-0 px-4 pt-12 pb-5"
        style={{
          background:
            "linear-gradient(to bottom, rgba(245,245,247,0) 0%, #F5F5F7 55%)",
        }}
      >
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onSuggestFix}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--primary)] text-[15px] font-semibold text-white"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M8 1.5a.5.5 0 0 1 .47.33l1.04 2.95 2.95 1.04a.5.5 0 0 1 0 .94l-2.95 1.04-1.04 2.95a.5.5 0 0 1-.94 0L6.49 7.8 3.54 6.76a.5.5 0 0 1 0-.94l2.95-1.04 1.04-2.95A.5.5 0 0 1 8 1.5Zm4.5 8a.5.5 0 0 1 .47.33l.5 1.42 1.42.5a.5.5 0 0 1 0 .94l-1.42.5-.5 1.42a.5.5 0 0 1-.94 0l-.5-1.42-1.42-.5a.5.5 0 0 1 0-.94l1.42-.5.5-1.42a.5.5 0 0 1 .47-.33Z" />
            </svg>
            Suggest a fix
          </button>
          <button
            type="button"
            onClick={onFlag}
            aria-label="Flag entry"
            aria-pressed={flags.length > 0}
            className={`inline-flex h-12 w-12 items-center justify-center rounded-[12px] border ${
              flags.length > 0
                ? "border-[var(--warning)] bg-[oklch(0.82_0.16_85_/_0.14)] text-[var(--warning)]"
                : "border-[#E5E5EA] bg-white text-[#1C1C1E]"
            }`}
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M5 3a1 1 0 0 0-1 1v13a1 1 0 1 0 2 0v-5h7.382a1 1 0 0 0 .894-1.447l-1.276-2.553 1.276-2.553A1 1 0 0 0 13.382 3H5Z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#E5E5EA] px-4 py-3 last:border-b-0">
      <span className="text-[13px] text-[#6E6E73]">{label}</span>
      <span className="text-[14px] font-medium text-[#1C1C1E]">{value}</span>
    </div>
  );
}
