import type EnMessages from "../../messages/en.json";

/**
 * A top-level namespace in the message catalog.
 *
 * Derived from `en.json` rather than hand-listed, so a namespace that is
 * declared below but does not exist in the catalog is a **compile** error. The
 * previous arrangement — a bare `string[]` allowlist in the locale layout —
 * could only fail at render time, and its own comment said so: "a missing
 * namespace throws on render, so the failure is loud and immediate." Loud, but
 * late, and only on a route someone happened to open.
 *
 * This is a type-only import: `en.json` never reaches the bundle through it.
 */
export type Namespace = keyof typeof EnMessages & string;

/**
 * Namespaces read by client components in **both** route trees.
 *
 * `localeSwitcher` is here because `LocaleSwitcher` renders in the marketing
 * header (`marketing/MarketingHeader.tsx`) *and* in the app shell, from both
 * `AppHeader.tsx` and `Sidebar.tsx`.
 *
 * This list is the reason the two group sets below are unions rather than
 * plain lists. `use-intl`'s `IntlProvider` **replaces** messages, it does not
 * merge them:
 *
 *     messages: messages === undefined ? prevContext?.messages : messages
 *     — use-intl@4.13.7 dist/esm/development/react.js:44
 *
 * so a group provider that passed only its own namespaces would silently drop
 * everything shared and throw the moment the switcher rendered.
 */
export const SHARED_NAMESPACES = [
  "localeSwitcher", // components/LocaleSwitcher.tsx — both trees
  // `ThemeToggle` renders in marketing/MarketingHeader.tsx *and* in the app
  // shell (Sidebar.tsx, Settings/AppearanceSection.tsx). `IntlProvider`
  // replaces rather than merges, so an app-only namespace would throw the
  // moment the marketing header rendered.
  "theme", // components/ThemeToggle.tsx — both trees
] as const satisfies readonly Namespace[];

/** Namespaces read by client components in the `(marketing)` tree only. */
export const MARKETING_NAMESPACES = [
  "nav", // components/marketing/MobileNavMenu.tsx
] as const satisfies readonly Namespace[];

/**
 * Namespaces read by client components in the `(app)` tree only.
 *
 * Wave 0 left this empty by design — the provider moved without a single string
 * moving with it. Wave 2a is where it starts carrying weight, and where the
 * union with `SHARED_NAMESPACES` above stops being theoretical.
 */
export const APP_NAMESPACES = [
  "common", // cross-cutting: untitled document, import, delete, settings
  "appNav", // NavLinks, Sidebar, UserMenu, MobileTabBar (nav-items + sidebar-nav-items)
  "sidebar", // Sidebar
  "header", // Header (editor chrome)
  "home", // Home (dashboard)
  "startChooser", // StartChooser, Home empty-state hero
  "skrebe", // SkrebeApp (toasts, persisted default title)
  "splitView", // SplitView
  "editorView", // EditorView (AI Draft)
  "modeConvert", // ModeConvertMenu
  "reviewLog", // ReviewLogPanel
  "versionHistory", // VersionHistoryPanel, VersionRow
  "reviewEvent", // ReviewEventRow
  "translationMemory", // TranslationMemoryPanel
  "editor", // editor/[id]/page.tsx
  "userMenu", // UserMenu
  "panels", // PanelIconStrip, MobileTabBar, OpenBesideChooser, PanelDock, PanelSplitButton
  "issues", // IssuesPanel, IssueRow
  "glossaryPanel", // GlossaryPanel
  "glossaryPolicy", // GlossaryPanel policy chips (Wave 2b composers reuse it)
  "wordListPanel", // WordListPanel
  // Wave 2b — proofread surface and composers.
  "proofread", // proofread/*, proofread/mobile/*, editor page (overlay + chips)
  "wordEntry", // Dictionary/WordEntryModal
  "glossaryEntry", // Dictionary/GlossaryEntryModal
  "ui", // ui/ primitives: ModalHeader, ChipInput, ConfirmDialog, InlineDiff
  "alternatives", // AlternativesPopover
  "dictionaryLabels", // POS / dialect / flag labels (useDictionaryLabels)
  // Wave 2c — storage, migration, sidebar and dialogs.
  "storage", // storage/StorageBar, lib/storage/* user-facing failures
  "migration", // storage/MigrationPrompt
  "importScope", // ImportScopeDialog
  "restoreDialog", // RestoreDialog, lib/storage/versions.ts default label
] as const satisfies readonly Namespace[];

/**
 * What `(marketing)/layout.tsx` serializes across the RSC boundary.
 *
 * Shared first, deliberately: the allowlist this replaces read
 * `["localeSwitcher", "nav"]`, and `pickNamespaces` builds the object in list
 * order, so preserving it keeps the marketing payload **byte-identical** across
 * this refactor rather than merely equivalent.
 */
export const MARKETING_CLIENT_NAMESPACES = [
  ...SHARED_NAMESPACES,
  ...MARKETING_NAMESPACES,
] as const satisfies readonly Namespace[];

/** What `(app)/layout.tsx` serializes across the RSC boundary. */
export const APP_CLIENT_NAMESPACES = [
  ...SHARED_NAMESPACES,
  ...APP_NAMESPACES,
] as const satisfies readonly Namespace[];

/**
 * Narrow a full catalog to the namespaces a subtree actually renders.
 *
 * Passing `messages` explicitly is what overrides
 * `NextIntlClientProviderServer`'s default of shipping the whole catalog —
 * that default is the behaviour this function exists to prevent, on a route
 * where `force-dynamic` (ADR-0033, `src/app/layout.tsx`) means the payload is
 * re-sent uncached on every request.
 */
export function pickNamespaces<T extends Record<string, unknown>>(
  messages: T,
  namespaces: readonly Namespace[]
): Partial<T> {
  return Object.fromEntries(
    namespaces.map((ns) => [ns, messages[ns]])
  ) as Partial<T>;
}
