# ADR-0008: English UI Labels for MVP

## Status

**Superseded** by [ADR-0033](0033-kriolu-ui-locale-strategy.md) (2026-08-11).

This ADR deferred localization "post-MVP when user feedback indicates localization priority".
That condition arrived with the Skrebe launch plan, whose audience is Kriolu-speaking diaspora
groups. ADR-0033 introduces the i18n infrastructure this one deliberately avoided, and translates
the marketing surface first; the app chrome ADR-0008 describes is still English pending Waves 2–3,
so its reasoning remains live for those surfaces until then.

## Context

The Papia ASR UI specification (arkhe/specs/03-papia-asr-ui/spec.md) originally called for Cape Verdean Kriolu labels throughout the interface to reinforce cultural identity:

- Timer labels: ORA (hours), MINUTU (minutes), SEGUNDU (seconds)
- Transcript header: TRASNKRISON
- Status messages: "Microfone sta pronto pa grava", "Kumesa papia pa odja trasnkrison..."

During implementation, we faced a decision: should the ASR interface use Kriolu labels (matching the spec) or English labels (matching the rest of Skrebe)?

Key considerations:

- **Skrebe web app uses English**: The main Skrebe translation editor uses English UI labels
- **Consistency matters**: Mixed language UI (some Kriolu, some English) creates cognitive friction
- **MVP velocity**: Full localization requires i18n infrastructure not yet in place
- **Target users**: Early adopters are likely bilingual and comfortable with English UI

## Decision

Use **English UI labels** for the Papia ASR interface in the MVP, consistent with Skrebe web app.

Kriolu language will be reserved for:

- Domain-specific terminology (e.g., "Kriolu" itself, ALUPEC references)
- Content being transcribed (the actual speech-to-text output)
- Marketing and branding contexts

The implementation uses:

- Timer labels: HR, MIN, SEC
- Transcript header: TRANSCRIPT
- Empty state: "Start speaking to see transcript..."

## Consequences

### Positive

- **Consistency**: Unified English UI across Skrebe and Papia ASR
- **Simpler codebase**: No i18n library or locale switching needed for MVP
- **Faster shipping**: Avoids scope creep from localization infrastructure
- **Clear user model**: UI in English, content in Kriolu

### Negative

- **Reduced cultural identity**: The UI doesn't showcase Kriolu language itself
- **Spec deviation**: Implementation differs from original FR-012 requirements
- **Future migration**: Adding localization later requires touching many components

### Neutral

- The decision can be revisited post-MVP when user feedback indicates localization priority
- The spec (arkhe/specs/03-papia-asr-ui/spec.md) remains as documentation of the original vision
- Kriolu terminology in error messages referencing "Kriolu speech" is preserved

## References

- Original spec: arkhe/specs/03-papia-asr-ui/spec.md (FR-012: Kriolu UI Labels)
- Verification report: Confirmed 97% implementation completeness with this scope adjustment
- Related: Skrebe design system uses English labels throughout
