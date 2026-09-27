"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { nanoid } from "nanoid";
import type {
  DictEntry,
  GlossaryEntry,
  GlossaryPolicy,
} from "@papia/text-core";
import { ChipInput } from "@/components/ui/ChipInput";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalHeader } from "@/components/ui/ModalHeader";
import { ScopePillToggle } from "@/components/ui/ScopePillToggle";
import { SegmentedPolicy } from "@/components/ui/SegmentedPolicy";
import { useResponsiveModalShell } from "@/components/ui/useResponsiveModalShell";
import { GlobalGlossaryService } from "@/lib/storage/global-glossary";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export type GlossaryScope = "global" | "bundle";

export type GlossaryEntryModalMode = "add" | "edit" | "from-dictionary";
export type GlossaryEntryModalContext = "editor" | "dictionary" | "glossary";

/**
 * Per-policy field presentation (spec 056 / ADR-0028). Drives the source/targets
 * labels, required-state, asides, mono-font, helper line, and info-banner copy
 * from `policy` alone — no scattered `policy === …` ternaries through the JSX.
 * `prefer` is Kriolu→Kriolu, so both fields are Kriolu (mono) and required.
 *
 * Every string-valued field is a key under `glossaryEntry.fields` (spec 070):
 * the table decides *which* label a policy shows, the catalog decides its
 * wording, so this module-scope record holds nothing a locale could freeze.
 */
interface PolicyFieldLabels {
  source: "englishSource" | "disfavoredForm";
  sourceRequired: boolean;
  sourceAside?: "asideKriolu";
  sourceMono: boolean;
  targets: "krioluTargets" | "preferredForm";
  targetsAside?: "asideFirstWins";
  helper?: "preferHelper";
  bannerPrefer: boolean;
}

const FIELD_LABELS: Record<GlossaryPolicy, PolicyFieldLabels> = {
  must: {
    source: "englishSource",
    sourceRequired: true,
    sourceMono: false,
    targets: "krioluTargets",
    bannerPrefer: false,
  },
  should: {
    source: "englishSource",
    sourceRequired: true,
    sourceMono: false,
    targets: "krioluTargets",
    bannerPrefer: false,
  },
  avoid: {
    source: "englishSource",
    sourceRequired: false,
    sourceMono: false,
    targets: "krioluTargets",
    bannerPrefer: false,
  },
  prefer: {
    source: "disfavoredForm",
    sourceRequired: true,
    sourceAside: "asideKriolu",
    sourceMono: true,
    targets: "preferredForm",
    targetsAside: "asideFirstWins",
    helper: "preferHelper",
    bannerPrefer: true,
  },
};

interface GlossaryEntryModalProps {
  open: boolean;
  onClose: () => void;
  mode: GlossaryEntryModalMode;
  context: GlossaryEntryModalContext;
  /** `mode='from-dictionary'`: the dictionary entry the composer was launched from. */
  sourceEntry?: DictEntry | null;
  /** `mode='from-dictionary'`: post-correction English gloss → prefills `source`. */
  effectiveEnglish?: string;
  /** `mode='from-dictionary'`: post-correction headword → prefills first target chip. */
  effectiveHeadword?: string;
  /** `mode='from-dictionary'`: optional context prefill. */
  prefillContext?: string;
  /** `mode='from-dictionary'`: optional notes prefill. */
  prefillNotes?: string;
  /** `mode='add'`/`mode='edit'`: optional initial source value. */
  initialSource?: string;
  /** `mode='add'`/`mode='edit'`: optional initial targets array. */
  initialTargets?: string[];
  /** `mode='edit'`: the entry being edited. */
  editingEntry?: GlossaryEntry;
  /** When true (editor context), shows the `<ScopePillToggle>` for `global`/`bundle`. */
  showScopeToggle?: boolean;
  /** Initial scope when `showScopeToggle === true` (defaults to `'global'`). */
  initialScope?: GlossaryScope;
  /** Live glossary snapshot for the case-insensitive duplicate guard. */
  existingGlossary: GlossaryEntry[];
  /**
   * Optional custom submit handler. When provided, the modal does NOT call
   * `GlobalGlossaryService.create` itself — it just hands the new entry +
   * scope to the caller (used by the editor for `bundle` scope routing).
   *
   * Always receives a scope value: `'global'` when `showScopeToggle` is false.
   */
  onSubmit?: (
    entry: GlossaryEntry,
    scope: GlossaryScope
  ) => Promise<void> | void;
  /**
   * Called after a successful save. The modal calls `onClose` first, so
   * handlers shouldn't repeat it.
   */
  onCreated?: (created: GlossaryEntry) => void;
}

/**
 * Unified glossary entry modal — replaces `<CreateGlossaryPolicyModal>` and
 * `<GlossaryEntryForm>` per Spec 052 W2 (FR-002, FR-003, FR-008).
 *
 * Three modes:
 * - `mode='from-dictionary'`: launched from a dictionary entry (workbench).
 *   Renders eyebrow `From '{headword}' · {dialect}` and prefills the form.
 * - `mode='add'`: blank composer (glossary editor, editor add-new).
 * - `mode='edit'`: pre-fills from `editingEntry` for editing an existing entry.
 *
 * Three contexts drive the chrome:
 * - `context='editor'`: supports `showScopeToggle` for `global`/`bundle`.
 * - `context='dictionary'`: always global.
 * - `context='glossary'`: always global.
 *
 * Responsive: wraps in `<BottomSheet>` below 768px via `useResponsiveModalShell`.
 */
export function GlossaryEntryModal({
  open,
  onClose,
  mode,
  context,
  sourceEntry = null,
  effectiveEnglish = "",
  effectiveHeadword = "",
  prefillContext = "",
  prefillNotes = "",
  initialSource,
  initialTargets,
  editingEntry,
  showScopeToggle = false,
  initialScope = "global",
  existingGlossary,
  onSubmit,
  onCreated,
}: GlossaryEntryModalProps) {
  const t = useTranslations("glossaryEntry");
  const tUi = useTranslations("ui");
  const titleId = useId();
  const sourceInputId = useId();
  const targetsInputId = useId();
  const contextInputId = useId();
  const notesInputId = useId();

  const { Shell } = useResponsiveModalShell();

  const resolveInitialSource = useCallback(() => {
    if (editingEntry) return editingEntry.source;
    if (mode === "from-dictionary") return effectiveEnglish;
    return initialSource ?? "";
  }, [editingEntry, mode, effectiveEnglish, initialSource]);

  const resolveInitialTargets = useCallback(() => {
    if (editingEntry) return [...editingEntry.targets];
    if (mode === "from-dictionary")
      return effectiveHeadword ? [effectiveHeadword] : [];
    return initialTargets ?? [];
  }, [editingEntry, mode, effectiveHeadword, initialTargets]);

  const resolveInitialPolicy = useCallback((): GlossaryPolicy => {
    if (editingEntry) return editingEntry.policy;
    return "should";
  }, [editingEntry]);

  const resolveInitialContext = useCallback(() => {
    if (editingEntry) return editingEntry.context ?? "";
    if (mode === "from-dictionary") return prefillContext;
    return "";
  }, [editingEntry, mode, prefillContext]);

  const resolveInitialNotes = useCallback(() => {
    if (editingEntry) return editingEntry.notes ?? "";
    if (mode === "from-dictionary") return prefillNotes;
    return "";
  }, [editingEntry, mode, prefillNotes]);

  const [source, setSource] = useState(resolveInitialSource);
  const [targets, setTargets] = useState<string[]>(resolveInitialTargets);
  const [policy, setPolicy] = useState<GlossaryPolicy>(resolveInitialPolicy);
  const [context_, setContext] = useState(resolveInitialContext);
  const [notes, setNotes] = useState(resolveInitialNotes);
  const [scope, setScope] = useState<GlossaryScope>(initialScope);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset on (re)open so the same modal instance can host different entries.
  useEffect(() => {
    if (!open) return;
    setSource(resolveInitialSource());
    setTargets(resolveInitialTargets());
    setPolicy(resolveInitialPolicy());
    setContext(resolveInitialContext());
    setNotes(resolveInitialNotes());
    setScope(initialScope);
    setError(null);
    setSubmitting(false);
  }, [
    open,
    resolveInitialSource,
    resolveInitialTargets,
    resolveInitialPolicy,
    resolveInitialContext,
    resolveInitialNotes,
    initialScope,
  ]);

  const trimmedSource = source.trim();
  const fieldLabels = FIELD_LABELS[policy];

  // Case-insensitive duplicate guard. Memoize so the banner doesn't blink
  // while typing into unrelated fields.
  const duplicate = useMemo<GlossaryEntry | null>(() => {
    const key = trimmedSource.toLowerCase();
    if (key === "") return null;
    return (
      existingGlossary.find(
        (g) =>
          g.id !== editingEntry?.id && g.source.trim().toLowerCase() === key
      ) ?? null
    );
  }, [trimmedSource, existingGlossary, editingEntry?.id]);

  // Source is required for every policy except `avoid` (spec 056: `prefer`
  // requires the disfavored form). Driven by the per-policy FIELD_LABELS table.
  const sourceValid = !fieldLabels.sourceRequired
    ? true
    : trimmedSource.length > 0;
  const isValid = sourceValid && targets.length > 0 && Boolean(policy);
  const submitEnabled = isValid && !submitting;

  const handleSubmit = useCallback(
    async (event?: FormEvent) => {
      event?.preventDefault();
      if (!submitEnabled) return;
      setSubmitting(true);
      setError(null);
      try {
        const built: GlossaryEntry = {
          id: editingEntry?.id ?? nanoid(),
          source: trimmedSource,
          targets,
          policy,
          context: context_.trim() || undefined,
          notes: notes.trim() || undefined,
        };
        if (onSubmit) {
          // Caller handles persistence (editor's scope-aware handler).
          await onSubmit(built, scope);
        } else {
          // Default behavior: write directly to global glossary
          // (workbench / glossary editor paths).
          await GlobalGlossaryService.create(built);
        }
        onClose();
        onCreated?.(built);
      } catch (err) {
        setError(err instanceof Error ? err.message : tUi("saveFailed"));
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitEnabled,
      trimmedSource,
      targets,
      policy,
      context_,
      notes,
      scope,
      editingEntry,
      onSubmit,
      onClose,
      onCreated,
      tUi,
    ]
  );

  const handleFormKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLFormElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit]
  );

  // Eyebrow text derived from mode + context.
  const eyebrowLabel = useMemo(() => {
    if (mode === "from-dictionary") {
      const headword = effectiveHeadword || sourceEntry?.headword || "";
      // The dialect tag is lexicon data and renders as-is; only the fallback
      // for an untagged entry is a word the catalog owns.
      const dialect = sourceEntry?.dialects?.[0] ?? t("eyebrow.commonDialect");
      return t("eyebrow.fromDictionary", { headword, dialect });
    }
    if (mode === "edit") return t("eyebrow.editing");
    // mode === 'add'
    if (context === "glossary") return t("eyebrow.newGlobal");
    return t("eyebrow.new");
  }, [mode, context, effectiveHeadword, sourceEntry, t]);

  const titleLabel = mode === "edit" ? t("title.edit") : t("title.create");
  const primaryLabel =
    mode === "edit" ? t("primary.save") : t("primary.create");

  if (!open) return null;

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
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z" />
              <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20" />
            </svg>
          }
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-[22px] py-5">
          {showScopeToggle ? (
            <div className="mb-4">
              <ScopePillToggle<GlossaryScope>
                value={scope}
                onChange={setScope}
                ariaLabel={t("scope.label")}
                options={[
                  {
                    value: "global",
                    label: t("scope.global"),
                    icon: (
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
                    ),
                  },
                  {
                    value: "bundle",
                    label: t("scope.bundle"),
                    icon: (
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
                    ),
                  },
                ]}
              />
            </div>
          ) : null}

          {/* Source */}
          <label
            htmlFor={sourceInputId}
            className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
          >
            {t(`fields.${fieldLabels.source}`)}
            {fieldLabels.sourceAside ? (
              <span className="ml-1 text-foreground-faint normal-case">
                ({t(`fields.${fieldLabels.sourceAside}`)})
              </span>
            ) : null}
            {fieldLabels.sourceRequired ? (
              <span className="text-destructive"> *</span>
            ) : (
              <span className="ml-1 text-foreground-faint normal-case">
                {t("fields.optionalForAvoid")}
              </span>
            )}
          </label>
          <input
            id={sourceInputId}
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-required={fieldLabels.sourceRequired}
            autoFocus
            className={`w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none${
              fieldLabels.sourceMono ? "font-mono" : ""
            }`}
          />
          {duplicate ? (
            <div
              role="alert"
              className="mt-2 flex items-start gap-2.5 rounded-r-md border-l-[3px] border-warning bg-[oklch(from_var(--warning)_l_c_h/0.1)] px-3 py-2"
            >
              <svg
                className="mt-px h-3.5 w-3.5 shrink-0 text-warning"
                viewBox="0 0 14 14"
                fill="none"
                aria-hidden
              >
                <path
                  d="M7 1l6 11H1L7 1z"
                  stroke="currentColor"
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                />
                <path
                  d="M7 5.5v3"
                  stroke="currentColor"
                  strokeWidth={1.4}
                  strokeLinecap="round"
                />
                <circle cx="7" cy="10.25" r="0.7" fill="currentColor" />
              </svg>
              <p className="flex-1 text-[12.5px] leading-[1.5] text-foreground-muted">
                {t.rich("duplicate", {
                  source: duplicate.source,
                  strong: (chunks) => (
                    <strong className="font-semibold text-foreground">
                      {chunks}
                    </strong>
                  ),
                  // Locale-aware: a bare `<a href="/glossary…">` dropped the
                  // `/kea` prefix and sent a Kriolu reader to the English page.
                  link: (chunks) => (
                    <Link
                      href={{
                        pathname: "/glossary",
                        query: { selectedId: duplicate.id },
                      }}
                      className="font-semibold text-primary hover:text-primary-hover"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </div>
          ) : null}

          {/* Targets */}
          <div className="mt-4">
            <label
              htmlFor={targetsInputId}
              className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
            >
              {t(`fields.${fieldLabels.targets}`)}{" "}
              <span className="text-destructive">*</span>
              {fieldLabels.targetsAside ? (
                <span className="ml-1 text-foreground-faint normal-case">
                  ({t(`fields.${fieldLabels.targetsAside}`)})
                </span>
              ) : null}
            </label>
            <ChipInput
              value={targets}
              onChange={setTargets}
              placeholder={t("fields.targetsPlaceholder")}
              inputId={targetsInputId}
              ariaRequired
            />
            {fieldLabels.helper ? (
              <p className="mt-1.5 text-[11px] text-foreground-faint">
                {t(`fields.${fieldLabels.helper}`)}
              </p>
            ) : mode === "from-dictionary" ? (
              <p className="mt-1.5 text-[11px] text-foreground-faint">
                {t("fields.prefilledHint")}
              </p>
            ) : null}
          </div>

          {/* Policy */}
          <div className="mt-4">
            <label className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase">
              {t("fields.policy")} <span className="text-destructive">*</span>
            </label>
            <SegmentedPolicy value={policy} onChange={setPolicy} />
          </div>

          {/* Context + Notes */}
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div>
              <label
                htmlFor={contextInputId}
                className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
              >
                {t("fields.context")}
              </label>
              <input
                id={contextInputId}
                type="text"
                value={context_}
                onChange={(e) => setContext(e.target.value)}
                placeholder={t("fields.contextPlaceholder")}
                className="w-full rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor={notesInputId}
                className="mb-1.5 block text-[10.5px] font-semibold tracking-[0.05em] text-foreground-muted uppercase"
              >
                {t("fields.notes")}
              </label>
              <textarea
                id={notesInputId}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("fields.notesPlaceholder")}
                rows={2}
                className="w-full resize-none rounded-[5px] border border-border bg-background px-2.5 py-2 text-[13.5px] focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background focus:outline-none"
              />
            </div>
          </div>

          {/* Info card */}
          {!showScopeToggle ? (
            <p className="mt-4 rounded-r-md border-l-[2px] border-primary bg-[oklch(from_var(--primary)_l_c_h/0.05)] px-3 py-2 text-[12.5px] leading-[1.5] text-foreground-muted">
              {t.rich(
                fieldLabels.bannerPrefer
                  ? "savesToGlobalPrefer"
                  : "savesToGlobal",
                {
                  strong: (chunks) => (
                    <strong className="font-semibold text-foreground">
                      {chunks}
                    </strong>
                  ),
                }
              )}
            </p>
          ) : null}

          {error ? (
            <p className="mt-3 text-[12.5px] text-destructive" role="alert">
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
}
