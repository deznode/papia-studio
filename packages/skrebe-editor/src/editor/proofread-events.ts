/**
 * Centralized `Transaction.userEvent` annotation strings for every
 * proofread-system CM6 dispatch. (Spec 050 / PR #123 fix #4.)
 *
 * The stale-detector (`stale-detector.ts`) early-bails when a transaction
 * carries a userEvent whose value starts with `PROOFREAD_USER_EVENT_PREFIX`.
 * Without that bail, the detector would fire `MARK_OUTDATED` on the very
 * paragraphs we just self-edited (per-hunk accept, popover accept-all,
 * rail accept) because the paragraph hash flips when we apply our own
 * change. The symptom would be a silent post-accept disappearance of
 * surviving hunks — load-bearing for true per-hunk accept.
 *
 * Reference each constant by import; never inline the string. The
 * detector imports {@link PROOFREAD_USER_EVENT_PREFIX} so any
 * typo-mismatch between a dispatch site and the detector breaks the
 * tests instead of silently shipping.
 */

export const PROOFREAD_USER_EVENT_PREFIX = "proofread.";

export const PROOFREAD_ACCEPT_HUNK_EVENT = "proofread.accept.hunk";
export const PROOFREAD_ACCEPT_ALL_EVENT = "proofread.accept.all";
export const PROOFREAD_ACCEPT_CARD_EVENT = "proofread.accept.card";
export const PROOFREAD_REJECT_HUNK_EVENT = "proofread.reject.hunk";
