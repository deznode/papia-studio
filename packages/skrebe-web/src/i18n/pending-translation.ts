/**
 * Namespaces that exist in `en.json` but have not been drafted into the
 * translated catalogs yet.
 *
 * ## Why this exists
 *
 * Spec 070 splits each copy wave into an **extraction** half (move the English
 * literals into `en.json`) and a **drafting** half (author the Kriolu). The
 * dependency graph forces that order — T-11/T-16/T-18 all depend on T-05, the
 * term glossary, which is gated on a native speaker's ruling. So English keys
 * necessarily land before Kriolu values exist.
 *
 * Three tests enforce en↔kea parity as a hard gate (`messages-parity.test.ts`
 * and two cases in `client-namespaces.test.ts`). Without a register of what is
 * legitimately mid-flight, the repository simply cannot be green between the
 * two halves of a wave, and the only ways out are both bad: drafting Kriolu
 * ahead of the glossary ruling that is supposed to govern it, or turning the
 * parity gate off while 649 strings land behind it.
 *
 * ## What this costs, measured
 *
 * An exemption here is not free, and it is not invisible. While a namespace is
 * listed, the `/kea` app surface renders **raw dotted key paths** where the
 * copy belongs, and logs a `MISSING_MESSAGE` error for each one. Measured, not
 * assumed — rendering `PanelIconStrip` under `kea` with `panels` unlisted in
 * `kea.json` produces:
 *
 *     aria-labels: ["panels.toggleProofread", "panels.toggle", "panels.toggle", …]
 *     IntlError: MISSING_MESSAGE: Could not resolve `panels` in messages for locale `kea`.
 *
 * So it degrades rather than crashing — but a Kriolu reader sees `panels.toggle`
 * where a word belongs. **This branch must not ship to users while this list is
 * non-empty.** That is the whole reason the list exists rather than the parity
 * gate simply being relaxed: the damage is bounded, named, and enumerable.
 *
 * ## The contract
 *
 * A namespace listed here is **exempt from parity, and nothing else.** It must
 * still exist in `en.json`, it is still type-checked, and it still ships to
 * whichever route group declares it.
 *
 * This list must be **empty before a wave merges.** It is the drafting task's
 * definition of done, not a place to park work: T-11's "a value for every 2a
 * key; parity test green" is exactly the criterion that empties it.
 *
 * The list cannot rot, either. `messages-parity.test.ts` asserts that every
 * entry here is *actually* still missing from a translated catalog — so an
 * exemption left behind after its namespace is drafted fails the build rather
 * than quietly widening the gate.
 */
export const PENDING_TRANSLATION_NAMESPACES = [
  // Wave 2a (T-08). Five of its seven panel names — Issues, Proofread,
  // History, Review Log, Translation Memory — are among the terms
  // `term-glossary.md` is still waiting on a ruling for. Drafting them now
  // would pre-empt that gate. Cleared by T-11.
  "panels",
  // Wave 2a (T-08). "Issue" itself is the term `term-glossary.md` calls the
  // weakest of the twelve — no precedent, and every attested wordlist form
  // means *trouble* rather than *finding*. Cleared by T-11.
  "issues",
  // Wave 2a (T-07). App chrome: nav labels, sidebar, user menu, and the
  // cross-cutting `common` set. Cleared by T-11.
  "common",
  "appNav",
  "sidebar",
  "userMenu",
  "header",
  "home",
  "startChooser",
  "skrebe",
  // Wave 2a (T-09). Editor writing surface.
  "splitView",
  "editorView",
  "modeConvert",
  "reviewLog",
  "versionHistory",
  "reviewEvent",
  "translationMemory",
  "editor",
  // Server-rendered page metadata — never crosses the RSC boundary, so it is
  // absent from APP_NAMESPACES, but it still needs a Kriolu value.
  "skrebeMeta",
] as const satisfies readonly string[];

export type PendingNamespace = (typeof PENDING_TRANSLATION_NAMESPACES)[number];

/** Whether `namespace` is exempt from en↔translated-catalog parity for now. */
export function isPendingTranslation(namespace: string): boolean {
  return (PENDING_TRANSLATION_NAMESPACES as readonly string[]).includes(
    namespace
  );
}
