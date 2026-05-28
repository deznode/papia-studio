"use client";

import { useCallback, useState } from "react";
import type { DictMeta, PartOfSpeech } from "@papia/text-core";
import { BottomSheet } from "@/components/ui/BottomSheet";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";

export interface MobileFiltersSheetProps {
  open: boolean;
  onClose: () => void;
  providers: DictMeta[];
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
}

const DATASET_DOT_COLORS: Record<string, string> = {
  "peace-corps": "var(--primary)",
  "lopes-da-silva": "var(--accent)",
  community: "var(--success)",
};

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
    providers,
    activeProvider,
    setActiveProvider,
    filters,
    setFilters,
    flagFilter,
    setFlagFilter,
    facets,
    liveCount,
  } = props;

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
        {/* Dataset */}
        <FilterSection title="Dataset">
          <div className="flex flex-wrap gap-2">
            {providers.map((p) => {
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
                </ChipButton>
              );
            })}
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
