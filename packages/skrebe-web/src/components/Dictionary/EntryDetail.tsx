"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import {
  LANGUAGE,
  type Dialect,
  type DictEntry,
  type GlossaryEntry,
  type PartOfSpeech,
} from "@papia/text-core";
import type { CorrectionFlag, WordCorrection } from "@/lib/storage/db";
import {
  DIALECT_VALUES,
  FLAG_DOT_TOKEN,
  POS_VALUES,
} from "@/lib/dictionary-constants";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import {
  glossaryForEntry,
  type CrossRefIndex,
} from "@/lib/dictionary/cross-ref";
import { isUnverifiedEntry } from "@/lib/dictionary/visibility";
import { XRefBadge } from "@/components/ui/XRefBadge";
import { PolicyChip } from "@/components/ui/PolicyChip";
import { Link } from "@/i18n/navigation";

const DOT_BG: Record<string, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

const FLAG_ORDER: ReadonlyArray<{ value: CorrectionFlag; label: string }> = [
  { value: "ocr-artifact", label: "OCR artifact" },
  { value: "non-alupec", label: "Non-ALUPEC" },
  { value: "needs-review", label: "Needs review" },
];

const FLAG_LABEL: Record<CorrectionFlag, string> = {
  "ocr-artifact": "OCR artifact",
  "non-alupec": "Non-ALUPEC",
  "needs-review": "Needs review",
  "migrated-from-userwords": "Migrated",
};

export interface EntryDetailSavePayload {
  word?: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  flags: CorrectionFlag[];
  notes?: string;
}

export interface EntryDetailHandle {
  /** Programmatically trigger a save (used by the workbench-level `⌘S`). */
  save(): void;
}

interface EntryDetailProps {
  entry: DictEntry | null;
  correction: WordCorrection | undefined;
  /** Optional 1-based position used for the `Entry · #{padded}` eyebrow. */
  entryNumber?: number;
  onPrev?: () => void;
  onNext?: () => void;
  onSave: (payload: EntryDetailSavePayload) => Promise<void> | void;
  /**
   * Persist a Mark-resolved action immediately (writes `reviewedAt` + clears
   * flags via the workbench's correction service). Without this prop, the
   * "Mark resolved →" button is a local-state no-op that does not survive
   * a Dexie re-emit — spec 047 W5d's virtual-flag suppression depends on
   * the DB write, not on the form's flag-chip state.
   */
  onMarkResolved?: () => Promise<void> | void;
  /** Optional: clear in-progress edits without committing. */
  onCancel?: () => void;
  /**
   * Live cross-reference index for the FR-002 glossary inlay (spec 049 T-08).
   * `null` while the underlying livequery is loading; `undefined` when the
   * workbench has not opted into the inlay yet. EntryDetail performs the
   * lookup internally using the post-correction `baseEnglish` (Risk 2: never
   * use raw `entry.definitions[0].gloss`).
   */
  crossRefIndex?: CrossRefIndex | null;
  /**
   * Callback invoked when the empty-state "Create glossary policy" button is
   * clicked. W2 leaves the button disabled — W4 wires the composer modal and
   * activates the button. Optional so the existing-tests-pass AC holds.
   */
  onCreateGlossaryPolicy?: () => void;
}

function pad4(n: number): string {
  return n.toString().padStart(4, "0");
}

function formatRelative(iso: string): string {
  try {
    const then = new Date(iso).getTime();
    const now = Date.now();
    const diff = Math.max(0, now - then);
    const minutes = Math.floor(diff / 60_000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.floor(days / 30);
    return `${months}mo ago`;
  } catch {
    return "";
  }
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
      {children}
    </span>
  );
}

function SectionHeader({
  label,
  trailing,
}: {
  label: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center gap-3">
      <span className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
        {label}
      </span>
      <span aria-hidden className="h-px flex-1 bg-border" />
      {trailing}
    </div>
  );
}

function IconButton({
  ariaLabel,
  onClick,
  disabled,
  children,
}: {
  ariaLabel: string;
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      className="grid h-7 w-7 place-items-center rounded-[5px] border border-border text-foreground-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function EmptyDetail() {
  return (
    <div className="flex h-full items-center justify-center px-10 py-16 text-center text-foreground-muted">
      <p className="text-[13px]">Select an entry to view details.</p>
    </div>
  );
}

export const EntryDetail = forwardRef<EntryDetailHandle, EntryDetailProps>(
  function EntryDetail(
    {
      entry,
      correction,
      entryNumber,
      onPrev,
      onNext,
      onSave,
      onMarkResolved,
      onCancel,
      crossRefIndex,
      onCreateGlossaryPolicy,
    },
    ref
  ) {
    // Form state — reset whenever `entry` identity changes.
    const baseWord = correction?.corrections.word ?? entry?.headword ?? "";
    const baseEnglish =
      correction?.corrections.english ?? entry?.definitions[0]?.gloss ?? "";
    const basePos: PartOfSpeech | "" =
      correction?.corrections.pos ?? entry?.pos ?? "";
    const baseDialect: Dialect | "" =
      correction?.corrections.dialect ??
      // Coerce the richer DialectTag down — the form select stores `Dialect`.
      (entry?.dialects[0] === "santiago" ||
      entry?.dialects[0] === "sotavento" ||
      entry?.dialects[0] === "fogo" ||
      entry?.dialects[0] === "brava"
        ? "badiu"
        : entry?.dialects[0] === "sao-vicente" ||
            entry?.dialects[0] === "barlavento" ||
            entry?.dialects[0] === "santo-antao" ||
            entry?.dialects[0] === "sal" ||
            entry?.dialects[0] === "boa-vista" ||
            entry?.dialects[0] === "sao-nicolau"
          ? "sanpajudu"
          : "common");
    const baseFlags = useMemo(
      () => new Set<CorrectionFlag>(correction?.flags ?? []),
      [correction]
    );
    const baseNotes = correction?.notes ?? "";

    const [word, setWord] = useState(baseWord);
    const [english, setEnglish] = useState(baseEnglish);
    const [pos, setPos] = useState<PartOfSpeech | "">(basePos);
    const dictLabels = useDictionaryLabels();
    const [dialect, setDialect] = useState<Dialect | "">(baseDialect);
    const [flags, setFlags] = useState<Set<CorrectionFlag>>(baseFlags);
    const [notes, setNotes] = useState(baseNotes);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the draft fields when a different entry (or a new correction) is selected; the form is uncontrolled between selections by design
      setWord(baseWord);
      setEnglish(baseEnglish);
      setPos(basePos);
      setDialect(baseDialect);
      setFlags(new Set(correction?.flags ?? []));
      setNotes(baseNotes);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [entry?.headword, entry?.sourceId, correction?.id]);

    // Defined before the early return so the imperative handle below stays
    // valid across renders even when no entry is selected.
    const handleSave = async () => {
      if (!entry) return;
      setSaving(true);
      try {
        const payload: EntryDetailSavePayload = {
          word: word !== entry.headword ? word : undefined,
          english:
            english !== (entry.definitions[0]?.gloss ?? "")
              ? english
              : undefined,
          pos: pos && pos !== entry.pos ? (pos as PartOfSpeech) : undefined,
          dialect: dialect ? (dialect as Dialect) : undefined,
          flags: Array.from(flags),
          notes: notes || undefined,
        };
        await onSave(payload);
      } finally {
        setSaving(false);
      }
    };

    useImperativeHandle(ref, () => ({
      save: () => {
        void handleSave();
      },
    }));

    if (!entry) return <EmptyDetail />;

    const hasUserFlags = (correction?.flags?.length ?? 0) > 0;
    const isVirtualNeedsReview =
      !hasUserFlags && isUnverifiedEntry(entry, correction);
    const showFlagCallout = hasUserFlags || isVirtualNeedsReview;

    // FR-002 glossary inlay (spec 049 T-08).
    //
    // Risk 2: lookup uses the POST-correction `baseEnglish`, never raw
    // `entry.definitions[0].gloss`. `baseEnglish` is defined above and is
    // the single source of truth — keep this expression on the same value.
    //
    // The inlay is hidden entirely when `baseEnglish` is empty; when present
    // but unmatched, the empty-state prompt renders (button disabled until W4
    // wires the composer).
    const effectiveEnglishKey = baseEnglish.trim();
    const showGlossaryInlay =
      effectiveEnglishKey !== "" && crossRefIndex != null;
    const glossaryMatch: GlossaryEntry | null = showGlossaryInlay
      ? glossaryForEntry(crossRefIndex, effectiveEnglishKey)
      : null;
    const calloutFlagsLabel = hasUserFlags
      ? (correction!.flags.map((f) => FLAG_LABEL[f]).join(" · ") as string)
      : "Needs review · OCR artifact";

    const toggleFlag = (flag: CorrectionFlag) => {
      setFlags((prev) => {
        const next = new Set(prev);
        if (next.has(flag)) next.delete(flag);
        else next.add(flag);
        return next;
      });
    };

    const handleMarkResolved = () => {
      // Local reset for immediate UI feedback on the flag chips; the parent's
      // onMarkResolved writes `reviewedAt` so the suppression survives reload.
      setFlags(new Set());
      void onMarkResolved?.();
    };

    const dialectTag = entry.dialects[0] ?? "common";
    const sourceShort =
      entry.sourceId === "peace-corps" ? "Peace Corps" : entry.sourceId;
    const editedAt = correction?.updatedAt
      ? `Edited ${formatRelative(correction.updatedAt)}`
      : "";

    return (
      <div className="flex h-full flex-col">
        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-9 py-7">
          {/* Hero */}
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-foreground-faint">
                <Eyebrow>{dialectTag}</Eyebrow>
                <span aria-hidden>·</span>
                <Eyebrow>{sourceShort}</Eyebrow>
                {entryNumber !== undefined ? (
                  <>
                    <span aria-hidden>·</span>
                    <Eyebrow>Entry · #{pad4(entryNumber)}</Eyebrow>
                  </>
                ) : null}
              </div>
              <h1 className="mt-2 flex items-baseline gap-3.5 text-[40px] leading-[1.05] font-bold tracking-[-0.025em] text-foreground">
                <span lang={LANGUAGE.KRIOLU} className="truncate">
                  {entry.headword}
                </span>
                {entry.pos ? (
                  <span className="text-[17px] font-normal text-foreground-faint italic">
                    {entry.pos}
                  </span>
                ) : null}
              </h1>
              {entry.definitions[0] ? (
                <p className="mt-2.5 text-[19px] leading-[1.4] text-foreground-muted">
                  {entry.definitions[0].gloss}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <IconButton ariaLabel="Previous entry" onClick={onPrev}>
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M3 7.5l3-3 3 3"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </IconButton>
              <IconButton ariaLabel="Next entry" onClick={onNext}>
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M3 4.5l3 3 3-3"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </IconButton>
              <IconButton ariaLabel="More actions">
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                >
                  <circle cx="2.5" cy="6" r="1" fill="currentColor" />
                  <circle cx="6" cy="6" r="1" fill="currentColor" />
                  <circle cx="9.5" cy="6" r="1" fill="currentColor" />
                </svg>
              </IconButton>
            </div>
          </div>

          {/* FR-002 glossary inlay (spec 049 T-08) */}
          {showGlossaryInlay ? (
            <GlossaryInlay
              match={glossaryMatch}
              sourceShort={
                entry.sourceId === "peace-corps"
                  ? "Peace Corps"
                  : entry.sourceId
              }
              effectiveEnglish={effectiveEnglishKey}
              onCreateGlossaryPolicy={onCreateGlossaryPolicy}
            />
          ) : null}

          {/* Flag callout */}
          {showFlagCallout ? (
            <div
              className="mt-[22px] flex items-start gap-3 rounded-r-md border-l-[3px] border-warning bg-[oklch(from_var(--warning)_l_c_h/0.08)] px-3.5 py-3"
              role="note"
            >
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden
              >
                <path
                  d="M7 1.5v.5M7 12.5v-3M3 5a4 4 0 118 0v3l1 2H2l1-2V5z"
                  stroke="currentColor"
                  strokeWidth={1.3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-foreground">
                  {calloutFlagsLabel}
                </p>
                {correction?.notes ? (
                  <p className="mt-0.5 truncate font-mono text-[12.5px] text-foreground-muted">
                    {correction.notes}
                  </p>
                ) : isVirtualNeedsReview ? (
                  <p className="mt-0.5 font-mono text-[12.5px] text-foreground-muted">
                    [Blanked by ADR-0011 Phase 0 cleanup — confirm spelling and
                    gloss.]
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={handleMarkResolved}
                className="shrink-0 text-[12px] font-semibold text-primary hover:text-primary-hover"
              >
                Mark resolved →
              </button>
            </div>
          ) : null}

          {/* Correction form */}
          <section className="mt-7">
            <SectionHeader label="Correction" />
            <div className="grid grid-cols-2 gap-[14px]">
              <FieldText
                label="Word (ALUPEC)"
                value={word}
                onChange={setWord}
              />
              <FieldText
                label="English gloss"
                value={english}
                onChange={setEnglish}
              />
              <FieldSelect<PartOfSpeech | "">
                label="Part of speech"
                value={pos}
                onChange={(v) => setPos(v as PartOfSpeech | "")}
                options={[
                  { value: "", label: "— Choose —" },
                  ...POS_VALUES.map((value) => ({
                    value,
                    label: dictLabels.pos(value),
                  })),
                ]}
              />
              <FieldSelect<Dialect | "">
                label="Dialect"
                value={dialect}
                onChange={(v) => setDialect(v as Dialect | "")}
                options={[
                  { value: "", label: "— Choose —" },
                  ...DIALECT_VALUES.map((value) => ({
                    value,
                    label: dictLabels.dialect(value),
                  })),
                ]}
              />
            </div>

            {/* Curator Tools */}
            <details className="group mt-5 rounded-md border border-border bg-background-secondary p-3">
              <summary className="cursor-pointer text-[12px] font-semibold text-foreground-muted select-none hover:text-foreground">
                Curator tools & flags
              </summary>
              <div className="mt-4 pb-1">
                {/* Flag chips */}
                <div>
                  <p className="mb-2 text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
                    Flags
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {FLAG_ORDER.map(({ value, label }) => {
                      const checked = flags.has(value);
                      const dot =
                        DOT_BG[FLAG_DOT_TOKEN[value] ?? "warning"] ??
                        "bg-warning";
                      return (
                        <label
                          key={value}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-[11px] py-[5px] pl-[9px] text-[12.5px] transition-colors ${
                            checked
                              ? "bg-background-secondary text-foreground"
                              : "bg-background font-medium text-foreground-muted"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFlag(value)}
                            className="h-3 w-3 rounded-sm border-border-muted accent-primary"
                          />
                          <span
                            className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                            aria-hidden
                          />
                          {label}
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Notes */}
                <div className="mt-5">
                  <p className="mb-2 text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
                    Notes
                  </p>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add curator notes…"
                    className="w-full resize-y rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                  />
                </div>
              </div>
            </details>
          </section>

          {/* Examples */}
          <section className="mt-7">
            <SectionHeader
              label="Examples"
              trailing={
                <button
                  type="button"
                  className="rounded border border-border bg-background-secondary px-2 py-0.5 text-[11.5px] font-semibold text-foreground-muted hover:text-foreground"
                >
                  + Add
                </button>
              }
            />
            <p className="text-[12.5px] text-foreground-faint">
              No examples yet
            </p>
          </section>

          {/* Activity */}
          <section className="mt-7 mb-4">
            <SectionHeader label="Activity" />
            <p className="text-[12.5px] text-foreground-faint">
              No activity yet
            </p>
          </section>
        </div>

        {/* Sticky footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-border bg-background px-9 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save correction"}
              <kbd className="rounded bg-[oklch(from_var(--primary-foreground)_l_c_h/0.15)] px-1 py-px font-mono text-[10px] text-primary-foreground">
                ⌘S
              </kbd>
            </button>
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground"
              >
                Cancel
              </button>
            ) : null}
          </div>
          {editedAt ? (
            <p className="text-[11.5px] text-foreground-faint">{editedAt}</p>
          ) : null}
        </footer>
      </div>
    );
  }
);

// ---------- helpers ----------

/**
 * FR-002 glossary inlay (spec 049 T-08). Rendered between the Hero and the
 * Flag callout when `effectiveEnglish` is non-empty AND `crossRefIndex` is
 * available. Two states:
 *
 * - **Matched** (`match` truthy): G badge + GLOSSARY POLICY eyebrow +
 *   "Open in glossary" link + PolicyChip lg + arrow + mono target tokens +
 *   footnote.
 * - **Empty** (`match` null): dashed-border prompt + book icon +
 *   "No glossary policy yet" + primary "Create glossary policy" button.
 *   Button is disabled in W2 — W4 will wire it via `onCreateGlossaryPolicy`.
 *
 * The "Open in glossary" link targets `/glossary?selectedId=...` (W6) through
 * the locale-aware `Link`, so a Kriolu reader keeps the `/kea` prefix — the
 * same fix `GlossaryEntryModal` got for its duplicate-banner link.
 */
function GlossaryInlay({
  match,
  sourceShort,
  effectiveEnglish: _effectiveEnglish,
  onCreateGlossaryPolicy,
}: {
  match: GlossaryEntry | null;
  sourceShort: string;
  effectiveEnglish: string;
  onCreateGlossaryPolicy?: () => void;
}) {
  if (match) {
    const tooltip = `Glossary: ${match.policy.toUpperCase()} → ${match.targets.join(", ")}`;
    return (
      <aside
        aria-label="Glossary policy for this entry"
        className="mt-5 rounded-md border border-border bg-background-secondary px-4 py-3"
      >
        {/* Header */}
        <div className="flex items-center gap-2">
          <XRefBadge variant="g" title={tooltip} />
          <span className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
            Glossary policy
          </span>
          <span aria-hidden className="flex-1" />
          <Link
            href={{ pathname: "/glossary", query: { selectedId: match.id } }}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:text-primary-hover"
          >
            Open in glossary
            <svg
              className="h-3 w-3"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <path
                d="M4 2h6v6M10 2L4 8M2 5v5h5"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
        {/* Body */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <PolicyChip policy={match.policy} size="lg" />
          <span aria-hidden className="text-foreground-faint">
            →
          </span>
          {match.targets.map((target) => (
            <span
              key={target}
              className="rounded-[5px] border border-border bg-background px-2 py-0.5 font-mono text-[12.5px] text-foreground"
            >
              {target}
            </span>
          ))}
        </div>
        {/* Footnote */}
        <p className="mt-2.5 text-[11.5px] text-foreground-faint">
          Linked from the global glossary on &lsquo;{sourceShort}&rsquo;.
          Editing the policy happens in the glossary, not here.
        </p>
      </aside>
    );
  }

  // Empty state.
  return (
    <aside
      aria-label="No glossary policy yet"
      className="mt-5 flex items-start gap-3 rounded-md border border-dashed border-border-muted px-4 py-3"
    >
      <svg
        className="mt-0.5 h-4 w-4 shrink-0 text-foreground-faint"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
      >
        <path
          d="M3 2.5h6.5a2 2 0 012 2V13H5a2 2 0 00-2 2V2.5z"
          stroke="currentColor"
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
        <path
          d="M3 2.5v10.5"
          stroke="currentColor"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-foreground">
          No glossary policy yet
        </p>
        <p className="mt-0.5 text-[12px] text-foreground-muted">
          Lock the translation by adding a MUST/SHOULD/AVOID rule for this
          gloss.
        </p>
      </div>
      <button
        type="button"
        // W4 wires the composer modal through `onCreateGlossaryPolicy`. The
        // inlay only renders when `effectiveEnglish` is non-empty, so the
        // "Add an English gloss first" disabled state for the EntryDetail
        // surface is implicit (no inlay → no button). The button stays
        // disabled when no `onCreateGlossaryPolicy` is wired (defensive —
        // shouldn't happen in production).
        disabled={!onCreateGlossaryPolicy}
        onClick={onCreateGlossaryPolicy}
        className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        Create glossary policy
      </button>
    </aside>
  );
}

function FieldText({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-[5px] block text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
        {label}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
      />
    </label>
  );
}

function FieldSelect<V extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  options: ReadonlyArray<{ value: V; label: string }>;
}) {
  return (
    <label className="block">
      <span className="mb-[5px] block text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as V)}
        className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
      >
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
