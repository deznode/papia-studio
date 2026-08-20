/**
 * The demo sentinel bundle ID, in its own module on purpose.
 *
 * `seedDemo()` needs this value *before* it dynamically imports
 * demo-fixtures.ts — the idempotency check short-circuits on it, so a repeat
 * visit never pays for the fixture chunk. Importing it from demo-fixtures.ts
 * would defeat that; keeping a second copy of the literal in seed-demo.ts
 * would make it a duplicated invariant with nothing enforcing the two stay
 * equal. A leaf module with no dependencies gives both files one source of
 * truth at negligible bundle cost.
 */
export const DEMO_SENTINEL_ID = "demo-001-welcome-guide";
