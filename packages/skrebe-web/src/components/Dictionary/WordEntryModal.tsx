"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { Dialect, DictEntry, PartOfSpeech } from "@papia/text-core";
import type { UserWord } from "@/lib/storage/db";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { useResponsiveModalShell } from "@/components/ui/useResponsiveModalShell";
import { DIALECT_VALUES, POS_VALUES } from "@/lib/dictionary-constants";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import { useTranslations } from "next-intl";

export type WordEntryModalMode = "add" | "edit" | "suggest-fix";
export type WordEntryModalContext =
  "editor" | "workbench" | "mobile-dictionary";

export type WordEntryReason =
  "wrong-gloss" | "ocr-error" | "wrong-pos" | "other";

export interface WordEntryCollectionOption {
  id: string;
  name: string;
}

/**
 * Discriminated submission payload per `mode`. Callers narrow on `mode` to
 * reach the mode-specific fields.
 */
export type WordEntrySubmission =
  | {
      mode: "add";
      word: string;
      english: string;
      pos: PartOfSpeech | "";
      dialect: Dialect;
      example?: string;
      destinationCollectionId: string;
    }
  | {
      mode: "edit";
      entryId: string;
      word: string;
      english: string;
      pos: PartOfSpeech | "";
      dialect: Dialect;
      example?: string;
      destinationCollectionId: string;
    }
  | {
      mode: "suggest-fix";
      word: string;
      english: string;
      pos: string;
      reason: WordEntryReason;
      note: string;
    };

/**
 * Edit-mode pre-fill source. `DictEntry` covers bundled / collection entries
 * coming from the workbench/mobile detail; `UserWord` covers the editor's
 * legacy `db.userWords`-style entry shape (resolved at runtime — Spec 052 T-18
 * migrates the editor onto a `CollectionEntry` write but the form still
 * accepts the legacy shape during the transition).
 */
export type WordEntryEditable = DictEntry | UserWord;

export interface WordEntryModalHandle {
  /** Programmatically trigger submit (for `⌘⏎` from outside the modal). */
  submit(): void;
}

interface WordEntryModalProps {
  open: boolean;
  onClose: () => void;
  mode: WordEntryModalMode;
  context: WordEntryModalContext;
  /**
   * Writable user collections offered in the destination picker. Bundled
   * providers (PC) are never targets. Picker is hidden when omitted, when
   * empty, or when only one collection is offered in the editor context.
   */
  collections?: WordEntryCollectionOption[];
  /** Picker default. Falls back to the first collection if not provided. */
  defaultCollectionId?: string;
  /** `mode='edit'`: pre-fill source (DictEntry or UserWord). */
  entry?: WordEntryEditable | null;
  /** Pre-fill the Word field (e.g. no-results CTA, selection text). */
  initialWord?: string;
  onSubmit: (payload: WordEntrySubmission) => Promise<void> | void;
}

/** Reason codes in display order; labels are `wordEntry.reasons.{code}`. */
const REASON_VALUES: readonly WordEntryReason[] = [
  "wrong-gloss",
  "ocr-error",
  "wrong-pos",
  "other",
];

const ALUPEC_FORBIDDEN_PATTERN = /[çõñãêîôûàèìòù]/i;
const ALUPEC_FORBIDDEN_PATTERN_G = /[çõñãêîôûàèìòù]/gi;

function extractDictEntryFields(entry: WordEntryEditable | null | undefined): {
  word: string;
  english: string;
  pos: PartOfSpeech | "";
  dialect: Dialect;
  example: string;
  entryId?: string;
} {
  if (!entry) {
    return { word: "", english: "", pos: "", dialect: "common", example: "" };
  }
  // DictEntry has `headword` + `definitions[]`; UserWord has `word` + `english`.
  if ("headword" in entry) {
    // DictEntry.dialects uses the richer DialectTag taxonomy; UserWord uses
    // the simpler Dialect union. Coerce safely to `'common'` when the entry's
    // first dialect tag isn't a writable-form dialect.
    const firstTag = entry.dialects?.[0] as string | undefined;
    const writableDialect: Dialect =
      firstTag === "badiu" || firstTag === "sanpajudu"
        ? (firstTag as Dialect)
        : "common";
    return {
      word: entry.headword,
      english: entry.definitions[0]?.gloss ?? "",
      pos: (entry.pos as PartOfSpeech | undefined) ?? "",
      dialect: writableDialect,
      example: entry.definitions[0]?.examples?.[0] ?? "",
      entryId: entry.uid,
    };
  }
  return {
    word: entry.word,
    english: entry.english ?? "",
    pos: entry.pos ?? "",
    dialect: entry.dialect ?? "common",
    example: entry.example ?? "",
    entryId: entry.id,
  };
}

/**
 * Unified word-entry modal — replaces `<AddWordModal>`, `<UserWordForm>`, and
 * `<SuggestFixSheet>` per Spec 052 W3 (FR-001, FR-004, FR-006, FR-008).
 *
 * Three modes:
 * - `mode='add'`: blank composer with destination picker (collection writes).
 * - `mode='edit'`: pre-fills from `entry` (DictEntry or UserWord). Primary
 *   CTA is `Save changes`.
 * - `mode='suggest-fix'`: surfaces a reason picker + note field, omits the
 *   dialect field. Matches the legacy `<SuggestFixSheet>` shape.
 *
 * Three contexts drive the chrome:
 * - `context='editor'`: writes to the editor's "My words" collection;
 *   destination picker is hidden when only one collection is offered.
 * - `context='workbench'`: full destination picker (multiple writable
 *   collections from the registry).
 * - `context='mobile-dictionary'`: BottomSheet variant via the responsive
 *   shell; reason picker renders as vertical radio rows.
 *
 * ALUPEC validation: rejects `[çõñãêîôûàèìòù]` on the Word field per
 * `UserWordForm:82-88`.
 */
export const WordEntryModal = forwardRef<
  WordEntryModalHandle,
  WordEntryModalProps
>(function WordEntryModal(
  {
    open,
    onClose,
    mode,
    context,
    collections,
    defaultCollectionId,
    entry = null,
    initialWord = "",
    onSubmit,
  },
  ref
) {
  const t = useTranslations("wordEntry");
  const tUi = useTranslations("ui");
  const dictLabels = useDictionaryLabels();
  const titleId = useId();
  const wordInputId = useId();
  const englishInputId = useId();
  const posInputId = useId();
  const dialectInputId = useId();
  const exampleInputId = useId();
  const collectionSelectId = useId();
  const noteInputId = useId();

  const { Shell } = useResponsiveModalShell();

  const collectionsList = useMemo(() => collections ?? [], [collections]);

  const resolveDefaultDestination = useCallback((): string => {
    if (defaultCollectionId) return defaultCollectionId;
    return collectionsList[0]?.id ?? "";
  }, [defaultCollectionId, collectionsList]);

  // Pre-fill helpers — capture fields once per (re)open via `useEffect`.
  const initialFields = useMemo(() => {
    if (mode === "edit") return extractDictEntryFields(entry);
    if (mode === "suggest-fix") {
      // suggest-fix in edit context pre-fills current entry's headword/gloss/pos.
      if (entry) return extractDictEntryFields(entry);
    }
    return {
      word: initialWord,
      english: "",
      pos: "" as PartOfSpeech | "",
      dialect: "common" as Dialect,
      example: "",
    };
  }, [mode, entry, initialWord]);

  const [destinationCollectionId, setDestinationCollectionId] = useState(
    resolveDefaultDestination
  );
  const [word, setWord] = useState(initialFields.word);
  const [english, setEnglish] = useState(initialFields.english);
  const [pos, setPos] = useState<PartOfSpeech | "">(initialFields.pos);
  const [dialect, setDialect] = useState<Dialect>(initialFields.dialect);
  const [example, setExample] = useState(initialFields.example);
  const [reason, setReason] = useState<WordEntryReason>("ocr-error");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset on (re)open so the same modal instance can host different entries.
  useEffect(() => {
    if (!open) return;
    const next =
      mode === "edit" || (mode === "suggest-fix" && entry)
        ? extractDictEntryFields(entry)
        : {
            word: initialWord,
            english: "",
            pos: "" as PartOfSpeech | "",
            dialect: "common" as Dialect,
            example: "",
          };
    setDestinationCollectionId(resolveDefaultDestination());
    setWord(next.word);
    setEnglish(next.english);
    setPos(next.pos);
    setDialect(next.dialect);
    setExample(next.example);
    setReason("ocr-error");
    setNote("");
    setError(null);
    setSubmitting(false);
  }, [open, mode, entry, initialWord, resolveDefaultDestination]);

  const destinationName = useMemo(() => {
    const match = collectionsList.find((c) => c.id === destinationCollectionId);
    return match?.name ?? "";
  }, [collectionsList, destinationCollectionId]);

  // Destination picker visibility (FR-001 / T-13 / T-18):
  //   - hidden when no collections offered
  //   - hidden when `mode='suggest-fix'`
  //   - hidden when editor context offers a single collection
  const showDestinationPicker =
    mode !== "suggest-fix" &&
    collectionsList.length > 0 &&
    !(context === "editor" && collectionsList.length === 1);

  // ALUPEC validation — runs on every keystroke. Reports the offending
  // characters in a list so the diagnostic matches `UserWordForm:84`.
  const alupecError = useMemo(() => {
    if (!word) return null;
    if (!ALUPEC_FORBIDDEN_PATTERN.test(word)) return null;
    const matches = word.match(ALUPEC_FORBIDDEN_PATTERN_G) ?? [];
    const unique = [...new Set(matches)];
    return t("alupecError", { chars: unique.join(", ") });
  }, [word, t]);

  const trimmedWord = word.trim();
  const trimmedEnglish = english.trim();

  const destinationIsKnown = showDestinationPicker
    ? collectionsList.some((c) => c.id === destinationCollectionId)
    : true;

  const baseFieldsValid = trimmedWord.length > 0 && trimmedEnglish.length > 0;
  const isValid = baseFieldsValid && destinationIsKnown && alupecError === null;

  const submitEnabled = isValid && !submitting;

  const handleSubmit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      if (!submitEnabled) return;
      setSubmitting(true);
      setError(null);
      try {
        let payload: WordEntrySubmission;
        if (mode === "suggest-fix") {
          payload = {
            mode: "suggest-fix",
            word: trimmedWord,
            english: trimmedEnglish,
            pos: typeof pos === "string" ? pos : "",
            reason,
            note: note.trim(),
          };
        } else if (mode === "edit") {
          const entryId =
            extractDictEntryFields(entry).entryId ??
            (entry && "id" in entry ? entry.id : "");
          payload = {
            mode: "edit",
            entryId,
            word: trimmedWord,
            english: trimmedEnglish,
            pos,
            dialect,
            example: example.trim() || undefined,
            destinationCollectionId,
          };
        } else {
          payload = {
            mode: "add",
            word: trimmedWord,
            english: trimmedEnglish,
            pos,
            dialect,
            example: example.trim() || undefined,
            destinationCollectionId,
          };
        }
        await onSubmit(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : tUi("saveFailed"));
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitEnabled,
      mode,
      trimmedWord,
      trimmedEnglish,
      pos,
      dialect,
      example,
      destinationCollectionId,
      reason,
      note,
      entry,
      onSubmit,
      tUi,
    ]
  );

  useImperativeHandle(ref, () => ({
    submit: () => {
      void handleSubmit();
    },
  }));

  const handleFormKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLFormElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit]
  );

  // Eyebrow derivation per mode + context.
  // The collection name is the user's own data, so it is a placeholder in
  // one message rather than a fragment glued onto a translated one.
  const eyebrowLabel = useMemo(() => {
    if (mode === "suggest-fix") return t("suggestFix");
    const key = mode === "edit" ? "editing" : "newEntry";
    return destinationName
      ? t(`eyebrow.${key}In`, { collection: destinationName })
      : t(`eyebrow.${key}`);
  }, [mode, destinationName, t]);

  const titleLabel =
    mode === "suggest-fix"
      ? t("suggestFix")
      : mode === "edit"
        ? t("title.edit")
        : t("title.add");
  const primaryLabel =
    mode === "suggest-fix"
      ? t("primary.send")
      : mode === "edit"
        ? t("primary.save")
        : t("primary.add");

  if (!open) return null;

  // The suggest-fix layout omits the dialect field and renders a reason picker
  // + note field below the standard inputs.
  const isSuggestFix = mode === "suggest-fix";

  return (
    <Shell
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="w-[560px] max-w-[92vw] overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_20px_50px_oklch(0_0_0/0.25)]"
    >
      <form
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
        className="flex flex-col"
      >
        <ModalHeader
          eyebrow={eyebrowLabel}
          title={titleLabel}
          titleId={titleId}
          onClose={onClose}
          icon={
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 6.253v13M6.253 12h11.5" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          }
        />

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-[22px] py-5">
          {showDestinationPicker ? (
            <Field
              label={t("fields.addTo")}
              required
              htmlFor={collectionSelectId}
            >
              <select
                id={collectionSelectId}
                value={destinationCollectionId}
                onChange={(e) => setDestinationCollectionId(e.target.value)}
                className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              >
                {collectionsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}

          <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2">
            <Field label={t("fields.word")} required htmlFor={wordInputId}>
              <input
                id={wordInputId}
                type="text"
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder={t("fields.wordPlaceholder")}
                autoFocus
                aria-invalid={alupecError !== null}
                aria-required
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </Field>
            <Field
              label={t("fields.english")}
              required
              htmlFor={englishInputId}
            >
              <input
                id={englishInputId}
                type="text"
                value={english}
                onChange={(e) => setEnglish(e.target.value)}
                placeholder={t("fields.englishPlaceholder")}
                aria-required
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </Field>
            <Field label={t("fields.pos")} htmlFor={posInputId}>
              <select
                id={posInputId}
                value={pos}
                onChange={(e) => setPos(e.target.value as PartOfSpeech | "")}
                className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              >
                <option value="">{tUi("choose")}</option>
                {POS_VALUES.map((value) => (
                  <option key={value} value={value}>
                    {dictLabels.pos(value)}
                  </option>
                ))}
              </select>
            </Field>
            {!isSuggestFix ? (
              <Field label={t("fields.dialect")} htmlFor={dialectInputId}>
                <select
                  id={dialectInputId}
                  value={dialect}
                  onChange={(e) => setDialect(e.target.value as Dialect)}
                  className="w-full rounded-[5px] border border-border bg-background px-2 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                >
                  {DIALECT_VALUES.map((value) => (
                    <option key={value} value={value}>
                      {dictLabels.dialect(value)}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>

          {alupecError ? (
            <p
              role="alert"
              className="rounded-r-md border-l-[3px] border-destructive bg-[oklch(from_var(--destructive)_l_c_h/0.08)] px-3 py-2 text-[12.5px] text-destructive"
            >
              {alupecError}
            </p>
          ) : null}

          {!isSuggestFix ? (
            <Field label={t("fields.example")} htmlFor={exampleInputId}>
              <input
                id={exampleInputId}
                type="text"
                value={example}
                onChange={(e) => setExample(e.target.value)}
                placeholder={t("fields.examplePlaceholder")}
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </Field>
          ) : null}

          {isSuggestFix ? (
            <>
              <div>
                <p className="mb-1.5 text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase">
                  {t("fields.why")}
                </p>
                <ReasonPicker value={reason} onChange={setReason} />
              </div>
              <Field label={t("fields.note")} htmlFor={noteInputId}>
                <textarea
                  id={noteInputId}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("fields.notePlaceholder")}
                  rows={3}
                  className="w-full resize-none rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
                />
              </Field>
            </>
          ) : (
            <div className="rounded-[5px] border-l-2 border-primary bg-[oklch(from_var(--primary)_l_c_h/0.05)] px-3 py-2.5">
              <p className="text-[12.5px] text-foreground-muted">
                {t.rich("reviewNotice", {
                  strong: (chunks) => (
                    <strong className="text-foreground">{chunks}</strong>
                  ),
                })}
              </p>
            </div>
          )}

          {error ? (
            <p className="text-[12.5px] text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <ModalFooter
          kbdHint="⌘ ⏎"
          primaryLabel={primaryLabel}
          onCancel={onClose}
          onSubmit={() => void handleSubmit()}
          submitting={submitting}
          disabled={!isValid}
        />
      </form>
    </Shell>
  );
});

interface ReasonPickerProps {
  value: WordEntryReason;
  onChange: (next: WordEntryReason) => void;
}

/**
 * Reason picker — mobile-first vertical radio rows. The same component is
 * shown desktop and mobile per FR-001 audit decision §6.3: surfacing the
 * picker on desktop is a small a11y/parity win. Below `md:` each row is
 * a ≥44px tap target.
 */
function ReasonPicker({ value, onChange }: ReasonPickerProps) {
  const t = useTranslations("wordEntry");
  return (
    <div
      className="space-y-2"
      role="radiogroup"
      aria-label={t("fields.reason")}
    >
      {REASON_VALUES.map((reason) => {
        const active = value === reason;
        return (
          <button
            key={reason}
            type="button"
            onClick={() => onChange(reason)}
            role="radio"
            aria-checked={active}
            className={
              active
                ? "flex min-h-11 w-full items-center justify-between rounded-[8px] border-[1.5px] border-primary bg-[oklch(from_var(--primary)_l_c_h/0.08)] px-3 py-2.5 text-left text-[13px] font-semibold text-primary"
                : "flex min-h-11 w-full items-center justify-between rounded-[8px] border border-border bg-background px-3 py-2.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary"
            }
          >
            <span>{t(`reasons.${reason}`)}</span>
            <span
              aria-hidden="true"
              className={
                active
                  ? "h-3.5 w-3.5 rounded-full border-[4px] border-primary"
                  : "h-3.5 w-3.5 rounded-full border border-foreground-faint"
              }
            />
          </button>
        );
      })}
    </div>
  );
}

function Field({
  label,
  required,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      <span className="mb-[5px] block text-[10.5px] font-bold tracking-[0.05em] text-foreground-muted uppercase">
        {label}
        {required ? (
          <span aria-hidden className="ml-0.5 text-destructive">
            *
          </span>
        ) : null}
      </span>
      {children}
    </>
  );
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="block">
        {inner}
      </label>
    );
  }
  return <label className="block">{inner}</label>;
}
