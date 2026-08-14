# Curated Demo Seed Content Specification

**Spec ID:** 069-curated-demo-seed
**Status:** Complete
**Created:** 2026-08-13

---

## Summary

Enhance the current demo data seeded when loading Skrebe with `?seed=demo` to highlight core editor capabilities, specifically:

- Rich Markdown support (lists, tables, bold/italic).
- ALUPEC linter / Proofreader satisfaction (forbidden characters, wrong digraphs, loanwords).
- Glossary & Dictionary synergy (enforcing global glossary policies and triggering hover lookups).
- Barlavento vs. Sotavento dialect comparison.

---

## Functional Requirements

### FR-001: Rich Markdown Support Bundle

**Description:** A demo bundle containing Markdown formatting to show how the translator and proofreader perfectly preserve document structure.
**Acceptance Criteria:**

- [ ] Add a bundle to `demo-fixtures.ts` that includes lists, bold/italic, and blockquotes.
- [ ] Ensure the translation targets correspond faithfully without breaking the Markdown.
- [ ] Include the bundle in the `seedDemo` bulk inserts.

### FR-002: Proofreader Experience Bundle

**Description:** A demo bundle containing a highly flawed Kriolu draft designed to trigger the ALUPEC linter and Proofreader constraints.
**Acceptance Criteria:**

- [ ] Add a bundle with forbidden characters (e.g., `ç`, `õ`), Portuguese digraphs (e.g., `ch`), and loanwords.
- [ ] The bundle must have draft/edited segments that trigger the proofreader's "Fix All" mechanism.
- [ ] Include the bundle in the `seedDemo` bulk inserts.

### FR-003: Glossary & Dictionary Synergy Bundle

**Description:** A demo bundle intentionally crafting sentences around words defined in the global glossary and user words.
**Acceptance Criteria:**

- [ ] Create content utilizing words like _morabeza_, _grogue_, _mantenha_, and other glossary terms present in `DEMO_GLOBAL_GLOSSARY` and `DEMO_USER_WORDS`.
- [ ] Include the bundle in the `seedDemo` bulk inserts.

### FR-004: Dialect Comparison Bundle

**Description:** A demo bundle that highlights the dialect-switching feature by comparing Barlavento vs Sotavento translations.
**Acceptance Criteria:**

- [ ] Add a bundle containing two parallel segments or drafts: one highlighting Sotavento vocabulary and the other Barlavento.
- [ ] Include the bundle in the `seedDemo` bulk inserts.

## Constraints & Assumptions

- Pure data modifications in `demo-fixtures.ts`.
- Must not negatively impact database migration logic or performance.
- Existing bundles (1-4) should either be replaced, expanded, or supplemented by these new bundles.
- No UI components will be changed (no `ui_work_detected`).
