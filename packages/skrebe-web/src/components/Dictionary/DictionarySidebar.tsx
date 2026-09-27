"use client";

import { useRef, useState } from "react";
import type { DictMeta, PartOfSpeech } from "@papia/text-core";
import {
  DATASET_DOT_TOKEN,
  SIDEBAR_FLAG_ROWS,
  SIDEBAR_LETTERS,
  SIDEBAR_POS_VALUES,
} from "@/lib/dictionary-constants";
import { useDictionaryLabels } from "@/hooks/useDictionaryLabels";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";
import { DEFAULT_COLLECTION_ID } from "@/lib/storage/db";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { MiniToggle } from "@/components/ui/MiniToggle";

interface DictionarySidebarProps {
  /** Read-only bundled providers (e.g. Peace Corps). Lock icon, no kebab. */
  bundledProviders: DictMeta[];
  /** User-owned collections rendered in the "My Collections" group. */
  collectionProviders: DictMeta[];
  activeProvider: string;
  onSelectProvider: (id: string) => void;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  flagFilter: FlagFilter;
  setFlagFilter: (filter: FlagFilter) => void;
  facets: DictionaryFacets;
  /** Open the New-collection modal (sidebar header "+" button). */
  onCreateCollection?: () => void;
  /**
   * Open the ImportCollectionDialog in create-new mode (sidebar header
   * "Import" button — T-25). When invoked the dialog parses the picked
   * file and creates a brand-new `db.collections` row.
   */
  onImportCollection?: () => void;
  /**
   * Open the ImportBundlePreviewModal (spec-049 T-22). When invoked the
   * modal accepts a `.papia-preset.json` file, validates the envelope,
   * and surfaces a preview-before-commit UI for the joint bundle.
   */
  onImportBundle?: () => void;
  /** Open the rename modal/inline editor for the given collection. */
  onRenameCollection?: (id: string) => void;
  /**
   * Trigger CSV / JSON / bundle export for the given collection (spec-048
   * T-26 + spec-049 T-21). Kebab menu surfaces the format choice as three
   * separate items so the parent receives an unambiguous `format`
   * argument. `"bundle"` produces a `.papia-preset.json` joint export
   * (collection + every device-local glossary entry) — disabled when
   * `glossaryEmpty` is true.
   */
  onExportCollection?: (id: string, format: "csv" | "json" | "bundle") => void;
  /**
   * True when `db.globalGlossary` is empty. Disables the "Bundle"
   * kebab item with a tooltip explaining the empty glossary blocks
   * joint export (spec-049 FR-007 AC). When omitted, defaults to false
   * (Bundle item enabled) — callers that don't render glossary policies
   * should pass `true`.
   */
  glossaryEmpty?: boolean;
  /** Open the delete-confirm dialog for the given collection. */
  onDeleteCollection?: (id: string) => void;
  /**
   * IDs of writable collections currently enabled as translation context
   * (spec-049 FR-005). Drives the per-row MiniToggle state. Empty array when
   * no collections are enabled.
   */
  enabledTranslationContextIds?: string[];
  /**
   * Fired when the user toggles the translation-context MiniToggle on a
   * writable collection row (spec-049 FR-005). The handler is expected to
   * persist via `translationContextService.add/remove(id)`.
   */
  onToggleTranslationContext?: (collectionId: string) => void;
}

// Static class maps so Tailwind's JIT can discover them statically.
const DOT_BG: Record<string, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

/**
 * Per-collection dot color cycle. Bundled providers use the static
 * `DATASET_DOT_TOKEN` map; user collections rotate through these tokens
 * keyed by stable id hash so each collection keeps a visually-distinct dot
 * without storing the color in Dexie. The default collection is pinned to
 * `success` to mirror the spec-047 community-bucket color.
 */
const COLLECTION_DOT_PALETTE = ["accent", "primary", "warning"] as const;

function collectionDotToken(id: string): string {
  if (id === DEFAULT_COLLECTION_ID) return "success";
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % COLLECTION_DOT_PALETTE.length;
  return COLLECTION_DOT_PALETTE[idx] as string;
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
      {children}
    </p>
  );
}

interface NavRowProps {
  active: boolean;
  onClick: () => void;
  dotClass?: string;
  label: string;
  count?: number;
  /**
   * Extra right padding to reserve room for absolutely-positioned overlays:
   * - `"kebab"` (28px): kebab only (bundled / unwired collection rows).
   * - `"kebab-toggle"` (68px): MiniToggle + kebab. Math: kebab (right-1, w-5) +
   *   gap + MiniToggle (right-[30px], w-[26px]) → toggle's left edge sits 56px
   *   from container right, so the count must end at ≥ 64px to clear it.
   */
  reservedRight?: "kebab" | "kebab-toggle";
  /** Inline lock affordance — read-only bundled rows. */
  locked?: boolean;
  /** Tag pill (e.g. "default") rendered between label and count. */
  tag?: string;
}

function NavRow({
  active,
  onClick,
  dotClass,
  label,
  count,
  reservedRight,
  locked,
  tag,
}: NavRowProps) {
  const reservedRightClass =
    reservedRight === "kebab-toggle"
      ? "pr-[68px] pl-2.5"
      : reservedRight === "kebab"
        ? "pr-7 pl-2.5"
        : "px-2.5";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-[5px] py-1.5 text-left text-[13px] transition-colors ${reservedRightClass} ${
        active
          ? "bg-background font-semibold text-foreground shadow-[0_0_0_1px_var(--border-muted)]"
          : "font-medium text-foreground-muted hover:bg-background"
      }`}
    >
      {dotClass ? (
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${dotClass}`}
          aria-hidden
        />
      ) : null}
      <span className="flex-1 truncate">{label}</span>
      {locked ? (
        <span
          className="inline-flex text-foreground-faint"
          aria-label="Read-only — bundled dataset"
          title="Read-only — bundled"
        >
          <svg
            width="9"
            height="9"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden
          >
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </span>
      ) : null}
      {tag ? (
        <span className="rounded-[3px] bg-background-tertiary px-[5px] py-px text-[9px] font-bold tracking-[0.05em] text-foreground-faint uppercase">
          {tag}
        </span>
      ) : null}
      {count !== undefined ? (
        <span className="font-mono text-[10.5px] text-foreground-faint">
          {count.toLocaleString()}
        </span>
      ) : null}
    </button>
  );
}

interface CollectionKebabMenuProps {
  /** When true, the Delete row is rendered as a disabled "default" badge. */
  isDefault: boolean;
  onRename: () => void;
  onExportCSV: () => void;
  onExportJSON: () => void;
  /** Trigger the joint preset-bundle export (spec-049 T-21). */
  onExportBundle: () => void;
  /**
   * When true, the Bundle item is rendered disabled with a tooltip
   * instructing the curator to add a glossary policy first. Toggles
   * with the live `db.globalGlossary` count.
   */
  bundleDisabled: boolean;
  onDelete: () => void;
  onClose: () => void;
  /** Anchor for click-outside detection (the kebab button itself). */
  anchorRef: React.RefObject<HTMLElement | null>;
}

function CollectionKebabMenu({
  isDefault,
  onRename,
  onExportCSV,
  onExportJSON,
  onExportBundle,
  bundleDisabled,
  onDelete,
  onClose,
  anchorRef,
}: CollectionKebabMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  useOnClickOutside(ref, () => {
    // Defer one tick so the kebab button's own click doesn't immediately
    // re-open — the parent treats click-outside as "close", but the same
    // click on the kebab also fires `onToggle`.
    onClose();
  });
  // Suppress click-outside when the click target IS the anchor (we want
  // the anchor's onClick to handle toggle instead).
  void anchorRef;
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Collection actions"
      className="absolute top-[30px] right-1 z-20 w-[224px] rounded-lg border border-border bg-popover p-1 shadow-lg"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onRename();
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5z" />
        </svg>
        Rename
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onExportCSV();
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        Export CSV
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onExportJSON();
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        Export JSON
      </button>
      {bundleDisabled ? (
        <div
          role="menuitem"
          aria-disabled
          title="Add at least one glossary entry first"
          className="flex w-full cursor-default items-start gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground-faint"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mt-[2px] shrink-0"
            aria-hidden
          >
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
          </svg>
          <span className="flex min-w-0 flex-col">
            <span className="truncate">Bundle (collection + glossary)</span>
            <span className="truncate text-[10px] tracking-wide text-foreground-faint">
              Add a glossary entry first
            </span>
          </span>
        </div>
      ) : (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onExportBundle();
            onClose();
          }}
          className="flex w-full items-start gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground hover:bg-background-secondary"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mt-[2px] shrink-0 text-primary"
            aria-hidden
          >
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
          </svg>
          <span className="flex min-w-0 flex-col">
            <span className="truncate">Bundle (collection + glossary)</span>
            <span className="truncate font-mono text-[10px] tracking-wide text-foreground-faint">
              .papia-preset.json
            </span>
          </span>
        </button>
      )}
      <div className="my-1 h-px bg-border" />
      {isDefault ? (
        <div
          role="menuitem"
          aria-disabled
          className="flex w-full cursor-default items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground-faint"
          title="The default collection cannot be deleted"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          </svg>
          <span className="flex-1">Delete</span>
          <span className="text-[10px] tracking-wide text-foreground-faint">
            default
          </span>
        </div>
      ) : (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDelete();
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] font-medium text-destructive hover:bg-[oklch(from_var(--destructive)_l_c_h/0.08)]"
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          </svg>
          Delete
        </button>
      )}
    </div>
  );
}

interface CollectionRowProps {
  meta: DictMeta;
  active: boolean;
  onSelect: () => void;
  onRename?: () => void;
  onExportCSV?: () => void;
  onExportJSON?: () => void;
  onExportBundle?: () => void;
  /** Live "glossary is empty" flag; disables the Bundle kebab item. */
  bundleDisabled: boolean;
  onDelete?: () => void;
  isDefault: boolean;
  /**
   * Whether this collection is currently enabled as translation context
   * (spec-049 FR-005). When `onToggleTranslationContext` is omitted, the
   * MiniToggle is not rendered (e.g. on bundled rows or when the workbench
   * hasn't wired the handler yet).
   */
  translationContextChecked?: boolean;
  /** Fired when the user toggles the per-collection translation-context switch. */
  onToggleTranslationContext?: () => void;
}

function CollectionRow({
  meta,
  active,
  onSelect,
  onRename,
  onExportCSV,
  onExportJSON,
  onExportBundle,
  bundleDisabled,
  onDelete,
  isDefault,
  translationContextChecked,
  onToggleTranslationContext,
}: CollectionRowProps) {
  const [open, setOpen] = useState(false);
  const kebabRef = useRef<HTMLButtonElement>(null);
  const dot = DOT_BG[collectionDotToken(meta.id)] ?? "bg-primary";
  const hasToggle = Boolean(onToggleTranslationContext);

  return (
    <div className="relative">
      <NavRow
        active={active}
        onClick={onSelect}
        dotClass={dot}
        label={meta.name}
        count={meta.entryCount}
        reservedRight={hasToggle ? "kebab-toggle" : "kebab"}
        tag={isDefault ? "default" : undefined}
      />
      {hasToggle ? (
        <span
          // Absolutely positioned so it sits inside the reserved right pad
          // between the count and the kebab without disturbing the existing
          // NavRow flex layout (and so it doesn't bubble row-select clicks).
          className="absolute top-1/2 right-[30px] -translate-y-1/2"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <MiniToggle
            checked={Boolean(translationContextChecked)}
            onChange={() => onToggleTranslationContext?.()}
            title={
              translationContextChecked
                ? `Disable ${meta.name} as translation context`
                : `Enable ${meta.name} as translation context`
            }
          />
        </span>
      ) : null}
      <button
        ref={kebabRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${meta.name} actions`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`absolute top-1/2 right-1 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-[4px] text-foreground-muted transition-opacity ${
          open
            ? "bg-background-tertiary opacity-100"
            : "opacity-55 hover:opacity-100"
        }`}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden
        >
          <circle cx="12" cy="5" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="12" cy="19" r="1.5" />
        </svg>
      </button>
      {open ? (
        <CollectionKebabMenu
          isDefault={isDefault}
          onRename={() => onRename?.()}
          onExportCSV={() => onExportCSV?.()}
          onExportJSON={() => onExportJSON?.()}
          onExportBundle={() => onExportBundle?.()}
          bundleDisabled={bundleDisabled}
          onDelete={() => onDelete?.()}
          onClose={() => setOpen(false)}
          anchorRef={kebabRef}
        />
      ) : null}
    </div>
  );
}

export function DictionarySidebar({
  bundledProviders,
  collectionProviders,
  activeProvider,
  onSelectProvider,
  filters,
  setFilters,
  flagFilter,
  setFlagFilter,
  facets,
  onCreateCollection,
  onImportCollection,
  onImportBundle,
  onRenameCollection,
  onExportCollection,
  glossaryEmpty,
  onDeleteCollection,
  enabledTranslationContextIds,
  onToggleTranslationContext,
}: DictionarySidebarProps) {
  const dictLabels = useDictionaryLabels();
  const enabledSet = new Set(enabledTranslationContextIds ?? []);
  const bundleDisabled = Boolean(glossaryEmpty);
  const togglePos = (value: PartOfSpeech) => {
    setFilters({ ...filters, pos: filters.pos === value ? "" : value });
  };

  const toggleLetter = (letter: string) => {
    const lower = letter.toLowerCase();
    setFilters({ ...filters, letter: filters.letter === lower ? "" : lower });
  };

  const toggleFlag = (key: keyof FlagFilter) => {
    setFlagFilter({ ...flagFilter, [key]: !flagFilter[key] });
  };

  const hasCollections = collectionProviders.length > 0;

  return (
    <div className="flex h-full flex-col gap-[22px] px-[14px] py-[18px]">
      {/* Datasets (bundled, read-only) */}
      <section>
        <Eyebrow>Datasets</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {bundledProviders.map((p) => {
            const dot =
              DOT_BG[DATASET_DOT_TOKEN[p.id] ?? "primary"] ?? "bg-primary";
            return (
              <NavRow
                key={p.id}
                active={p.id === activeProvider}
                onClick={() => onSelectProvider(p.id)}
                dotClass={dot}
                label={p.name}
                count={p.entryCount}
                locked
              />
            );
          })}
        </div>
      </section>

      {/* My Collections (user-owned) */}
      <section>
        <div className="mb-2 flex items-center gap-1">
          <p className="text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
            My Collections
          </p>
          <div className="ml-auto flex items-center gap-1">
            {onImportCollection ? (
              <button
                type="button"
                onClick={onImportCollection}
                aria-label="Import collection"
                title="Import collection from file"
                className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-border bg-background text-foreground-muted hover:text-foreground"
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
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                </svg>
              </button>
            ) : null}
            {onImportBundle ? (
              <button
                type="button"
                onClick={onImportBundle}
                aria-label="Import preset bundle"
                title="Import preset bundle (.papia-preset.json)"
                className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-border bg-background text-foreground-muted hover:text-foreground"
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
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
                </svg>
              </button>
            ) : null}
            {onCreateCollection ? (
              <button
                type="button"
                onClick={onCreateCollection}
                aria-label="New collection"
                title="New collection"
                className="inline-flex h-5 w-5 items-center justify-center rounded-[4px] border border-border bg-background text-foreground-muted hover:text-foreground"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
        {hasCollections ? (
          <div className="flex flex-col gap-0.5">
            {onToggleTranslationContext ? (
              <p
                className="mb-1 flex items-center gap-1.5 px-2.5 text-[11px] leading-snug text-foreground-muted"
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
            {collectionProviders.map((p) => (
              <CollectionRow
                key={p.id}
                meta={p}
                active={p.id === activeProvider}
                onSelect={() => onSelectProvider(p.id)}
                onRename={
                  onRenameCollection
                    ? () => onRenameCollection(p.id)
                    : undefined
                }
                onExportCSV={
                  onExportCollection
                    ? () => onExportCollection(p.id, "csv")
                    : undefined
                }
                onExportJSON={
                  onExportCollection
                    ? () => onExportCollection(p.id, "json")
                    : undefined
                }
                onExportBundle={
                  onExportCollection
                    ? () => onExportCollection(p.id, "bundle")
                    : undefined
                }
                bundleDisabled={bundleDisabled}
                onDelete={
                  onDeleteCollection
                    ? () => onDeleteCollection(p.id)
                    : undefined
                }
                isDefault={p.id === DEFAULT_COLLECTION_ID}
                translationContextChecked={enabledSet.has(p.id)}
                onToggleTranslationContext={
                  onToggleTranslationContext
                    ? () => onToggleTranslationContext(p.id)
                    : undefined
                }
              />
            ))}
          </div>
        ) : onCreateCollection ? (
          <button
            type="button"
            onClick={onCreateCollection}
            className="flex w-full items-center justify-center gap-1.5 rounded-[5px] border border-dashed border-border px-2.5 py-2 text-[12.5px] font-medium text-foreground-muted hover:bg-background hover:text-foreground"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            New collection
          </button>
        ) : null}
      </section>

      {/* Flags */}
      <section>
        <Eyebrow>Flags</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {SIDEBAR_FLAG_ROWS.map(({ key, dotToken }) => {
            const checked = flagFilter[key];
            const dot = DOT_BG[dotToken] ?? "bg-warning";
            const count =
              key === "review"
                ? facets.flagCounts.needsReview
                : key === "ocr"
                  ? facets.flagCounts.ocrArtifact
                  : facets.flagCounts.nonAlupec;
            return (
              <label
                key={key}
                className={`flex cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] transition-colors ${
                  checked
                    ? "bg-background font-semibold text-foreground shadow-[0_0_0_1px_var(--border-muted)]"
                    : "font-medium text-foreground-muted hover:bg-background"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFlag(key)}
                  className="h-3.5 w-3.5 rounded-[3px] border-border-muted accent-primary"
                />
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                  aria-hidden
                />
                <span className="flex-1 truncate">
                  {dictLabels.flagFilter(key)}
                </span>
                <span className="font-mono text-[11px] text-foreground-faint">
                  {count.toLocaleString()}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Part of speech */}
      <section>
        <Eyebrow>Part of speech</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {SIDEBAR_POS_VALUES.map((value) => (
            <NavRow
              key={value}
              active={filters.pos === value}
              onClick={() => togglePos(value)}
              label={dictLabels.posPlural(value)}
              count={facets.posCounts[value] ?? 0}
            />
          ))}
        </div>
      </section>

      {/* Jump to letter */}
      <section>
        <Eyebrow>Jump to letter</Eyebrow>
        <div className="grid grid-cols-7 gap-1">
          {SIDEBAR_LETTERS.map((letter) => {
            const lower = letter.toLowerCase();
            const available = facets.letters.has(lower);
            const isActive = filters.letter === lower;
            return (
              <button
                key={letter}
                type="button"
                disabled={!available}
                aria-disabled={!available}
                onClick={() => toggleLetter(letter)}
                className={`aspect-square rounded-[4px] text-[11px] font-bold transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : available
                      ? "text-foreground-muted hover:bg-background"
                      : "pointer-events-none text-foreground-faint opacity-40"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tip card */}
      <aside className="mt-auto rounded-md border border-border p-3 text-[11.5px] leading-snug text-foreground-muted">
        <p>
          Press <kbd className="font-mono">/</kbd> to search,{" "}
          <kbd className="font-mono">⌘S</kbd> to save, and{" "}
          <kbd className="font-mono">X</kbd> to multi-select.
        </p>
      </aside>
    </div>
  );
}
