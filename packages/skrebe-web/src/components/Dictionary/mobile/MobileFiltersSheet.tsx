"use client";

import { useCallback, useState } from "react";
import type { DictMeta, PartOfSpeech } from "@papia/text-core";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { MiniToggle } from "@/components/ui/MiniToggle";
import { DEFAULT_COLLECTION_ID } from "@/lib/storage/db";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";

export interface MobileFiltersSheetProps {
  open: boolean;
  onClose: () => void;
  /** Read-only bundled datasets (rendered in Dataset section). */
  bundledProviders: DictMeta[];
  /** User-owned collections (rendered in "My Collections" section). */
  collectionProviders: DictMeta[];
  activeProvider: string;
  setActiveProvider: (id: string) => void;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  flagFilter: FlagFilter;
  setFlagFilter: (filter: FlagFilter) => void;
  facets: DictionaryFacets;
  /**
   * Total entries currently matching the LIVE working state in the parent.
   * The sticky CTA shows this count.
   */
  liveCount: number;
  /** Optional — opens the create-collection modal (mirrors desktop sidebar "+"). */
  onCreateCollection?: () => void;
  /** Optional — opens the import-collection dialog (mirrors desktop sidebar Import). */
  onImportCollection?: () => void;
  /**
   * IDs of writable collections currently enabled as translation context
   * (spec-049 FR-005). Drives the per-collection MiniToggle state. Empty
   * array (or omitted) when no collections are enabled.
   */
  enabledTranslationContextIds?: string[];
  /**
   * Fired when the user taps the translation-context MiniToggle on a writable
   * collection (spec-049 FR-005). Mirrors the desktop sidebar handler — the
   * parent persists via `translationContextService.add/remove(id)` so mobile
   * and desktop share the same single source of truth.
   */
  onToggleTranslationContext?: (collectionId: string) => void;
}

const DATASET_DOT_COLORS: Record<string, string> = {
  "peace-corps": "var(--primary)",
};

const COLLECTION_DOT_PALETTE = [
  "var(--accent)",
  "var(--primary)",
  "var(--warning)",
];

function collectionDotColor(id: string, isDefault: boolean): string {
  if (isDefault) return "var(--success)";
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % COLLECTION_DOT_PALETTE.length;
  return COLLECTION_DOT_PALETTE[idx] as string;
}

const POS_OPTIONS: { value: PartOfSpeech; label: string }[] = [
  { value: "noun", label: "Noun" },
  { value: "verb", label: "Verb" },
  { value: "adj", label: "Adj" },
  { value: "adv", label: "Adv" },
  { value: "prep", label: "Prep" },
];

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export function MobileFiltersSheet(props: MobileFiltersSheetProps) {
  // Body is split off so its `useState` initializers re-snapshot props on
  // every open (component mounts fresh each open transition). Avoids the
  // `setState`-in-`useEffect` anti-pattern for draft-state seeding.
  if (!props.open) return null;
  return <MobileFiltersSheetBody {...props} />;
}

function MobileFiltersSheetBody(props: MobileFiltersSheetProps) {
  const {
    onClose,
    bundledProviders,
    collectionProviders,
    activeProvider,
    setActiveProvider,
    filters,
    setFilters,
    flagFilter,
    setFlagFilter,
    facets,
    liveCount,
    onCreateCollection,
    onImportCollection,
    enabledTranslationContextIds,
    onToggleTranslationContext,
  } = props;
  const enabledSet = new Set(enabledTranslationContextIds ?? []);

  // Working copy — committed on "Show N results". Keeps sheet feeling like a
  // staged form rather than mutating the list as the user toys with chips.
  const [draftProvider, setDraftProvider] = useState(activeProvider);
  const [draftFilters, setDraftFilters] = useState<DictionaryFilters>(filters);
  const [draftFlags, setDraftFlags] = useState<FlagFilter>(flagFilter);

  const handleReset = useCallback(() => {
    setDraftFilters({
      search: filters.search,
      pos: "",
      dialect: "",
      letter: "",
    });
    setDraftFlags({ review: false, ocr: false, nonalupec: false });
  }, [filters.search]);

  const handleApply = useCallback(() => {
    if (draftProvider !== activeProvider) {
      setActiveProvider(draftProvider);
    }
    setFilters(draftFilters);
    setFlagFilter(draftFlags);
    onClose();
  }, [
    draftProvider,
    activeProvider,
    setActiveProvider,
    draftFilters,
    setFilters,
    draftFlags,
    setFlagFilter,
    onClose,
  ]);

  const togglePos = (pos: PartOfSpeech) => {
    setDraftFilters((prev) => ({
      ...prev,
      pos: prev.pos === pos ? "" : pos,
    }));
  };

  const toggleLetter = (letter: string) => {
    setDraftFilters((prev) => ({
      ...prev,
      letter: prev.letter === letter ? "" : letter,
    }));
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      title="Filters"
      actions={
        <button
          type="button"
          onClick={handleReset}
          className="text-[14px] font-semibold text-[var(--primary)]"
        >
          Reset
        </button>
      }
    >
      <div className="flex-1 overflow-y-auto px-4 pt-2 pb-28">
        {/* Dataset (read-only bundled) */}
        <FilterSection title="Dataset">
          <div className="flex flex-wrap gap-2">
            {bundledProviders.map((p) => {
              const active = p.id === draftProvider;
              return (
                <ChipButton
                  key={p.id}
                  active={active}
                  onClick={() => setDraftProvider(p.id)}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        DATASET_DOT_COLORS[p.id] ?? "var(--primary)",
                    }}
                    aria-hidden="true"
                  />
                  {p.name}
                  <svg
                    width="9"
                    height="9"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    aria-label="Read-only — bundled"
                  >
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </ChipButton>
              );
            })}
          </div>
        </FilterSection>

        {/* My Collections (user-owned) */}
        <FilterSection title="My Collections">
          {onToggleTranslationContext && collectionProviders.length > 0 ? (
            <p
              className="mb-2 flex items-center gap-1.5 text-[12px] leading-snug text-[#3C3C43]/70"
              role="note"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <span>Toggle a collection to use as translation context</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {collectionProviders.map((p) => {
              const active = p.id === draftProvider;
              const isDefault = p.id === DEFAULT_COLLECTION_ID;
              const chip = (
                <ChipButton
                  active={active}
                  onClick={() => setDraftProvider(p.id)}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: collectionDotColor(p.id, isDefault),
                    }}
                    aria-hidden="true"
                  />
                  {p.name}
                </ChipButton>
              );
              if (!onToggleTranslationContext) {
                return <span key={p.id}>{chip}</span>;
              }
              const checked = enabledSet.has(p.id);
              return (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5EA] bg-white pr-2"
                >
                  {chip}
                  <MiniToggle
                    checked={checked}
                    onChange={() => onToggleTranslationContext(p.id)}
                    title={
                      checked
                        ? `Disable ${p.name} as translation context`
                        : `Enable ${p.name} as translation context`
                    }
                  />
                </span>
              );
            })}
            {onCreateCollection ? (
              <button
                type="button"
                onClick={() => {
                  onCreateCollection();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-[#A1A1A6] bg-transparent px-2.5 py-2 text-[13px] font-semibold text-[#1C1C1E]"
                aria-label="New collection"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
                New collection
              </button>
            ) : null}
            {onImportCollection ? (
              <button
                type="button"
                onClick={() => {
                  onImportCollection();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-[#A1A1A6] bg-transparent px-2.5 py-2 text-[13px] font-semibold text-[#1C1C1E]"
                aria-label="Import file"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v12" />
                  <path d="M7 8l5-5 5 5" />
                  <path d="M5 21h14" />
                </svg>
                Import file
              </button>
            ) : null}
          </div>
        </FilterSection>

        {/* Flags */}
        <FilterSection title="Flags">
          <div className="flex flex-wrap gap-2">
            <ChipButton
              active={draftFlags.review}
              onClick={() =>
                setDraftFlags((f) => ({ ...f, review: !f.review }))
              }
            >
              <span
                className="inline-block h-2 w-2 rounded-full bg-[var(--warning)]"
                aria-hidden="true"
              />
              Needs review · {facets.flagCounts.needsReview}
            </ChipButton>
            <ChipButton
              active={draftFlags.ocr}
              onClick={() => setDraftFlags((f) => ({ ...f, ocr: !f.ocr }))}
            >
              <span
                className="inline-block h-2 w-2 rounded-full bg-[var(--destructive)]"
                aria-hidden="true"
              />
              OCR artifact · {facets.flagCounts.ocrArtifact}
            </ChipButton>
            <ChipButton
              active={draftFlags.nonalupec}
              onClick={() =>
                setDraftFlags((f) => ({ ...f, nonalupec: !f.nonalupec }))
              }
            >
              <span
                className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]"
                aria-hidden="true"
              />
              Non-ALUPEC · {facets.flagCounts.nonAlupec}
            </ChipButton>
          </div>
        </FilterSection>

        {/* POS */}
        <FilterSection title="Part of speech">
          <div className="flex flex-wrap gap-2">
            {POS_OPTIONS.map((opt) => (
              <ChipButton
                key={opt.value}
                active={draftFilters.pos === opt.value}
                onClick={() => togglePos(opt.value)}
              >
                {opt.label}
                {facets.posCounts[opt.value]
                  ? ` · ${facets.posCounts[opt.value]}`
                  : ""}
              </ChipButton>
            ))}
          </div>
        </FilterSection>

        {/* Jump to letter */}
        <FilterSection title="Jump to letter">
          <div className="grid grid-cols-7 gap-2">
            {ALPHABET.map((letter) => {
              const hasEntries = facets.letters.has(letter);
              const active = draftFilters.letter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!hasEntries}
                  onClick={() => toggleLetter(letter)}
                  aria-pressed={active}
                  className={
                    active
                      ? "flex aspect-square items-center justify-center rounded-[8px] bg-[var(--primary)] text-[15px] font-semibold text-white uppercase"
                      : hasEntries
                        ? "flex aspect-square items-center justify-center rounded-[8px] border border-[#E5E5EA] bg-white text-[15px] font-semibold text-[#1C1C1E] uppercase"
                        : "flex aspect-square items-center justify-center rounded-[8px] border border-[#E5E5EA] bg-[#F5F5F7] text-[15px] font-semibold text-[#A1A1A6] uppercase opacity-50"
                  }
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </FilterSection>
      </div>

      {/* Sticky CTA */}
      <div className="absolute right-0 bottom-0 left-0 border-t border-[#E5E5EA] bg-white px-4 py-3">
        <button
          type="button"
          onClick={handleApply}
          className="inline-flex h-12 w-full items-center justify-center rounded-[12px] bg-[var(--primary)] text-[15px] font-semibold text-white"
        >
          Show {liveCount.toLocaleString("en-US")} results
        </button>
      </div>
    </BottomSheet>
  );
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-5 first:mt-3">
      <p className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[#A1A1A6] uppercase">
        {title}
      </p>
      {children}
    </section>
  );
}

function ChipButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--primary)] bg-[oklch(0.55_0.2_260_/_0.08)] px-2.5 py-2 text-[13px] font-semibold text-[var(--primary)]"
          : "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#E5E5EA] bg-white px-2.5 py-2 text-[13px] font-semibold text-[#1C1C1E]"
      }
    >
      {children}
    </button>
  );
}
