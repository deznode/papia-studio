# Skrebe Polish Sprint - Implementation Plan

## Execution Order

### Phase 1: Foundation & Safety (Wave 1)

1. **FR-006: Safe Autofix** - CRITICAL: Fix latent bug in autofix that could corrupt text
2. **FR-005: Documentation** - Low risk, update research docs

### Phase 2: Data Infrastructure (Wave 2-3)

3. **FR-002: Extraction Audit** - Validate base data before building on it
4. **FR-003: User Word List** - Core feature with IndexedDB v2 migration

### Phase 3: Intelligence Layer (Wave 3-4)

5. **FR-004: Dialect Integration** - Requires MergedWordList from FR-003

### Phase 4: Quality Assurance (Wave 5)

6. **FR-001: Testing Session** - End-to-end validation of all features

---

## FR-006: Safe Autofix (CRITICAL)

**Problem Found:** Current autofix in `linter.ts:127-132` uses regex replacement on matched text:

```typescript
// UNSAFE - replaces ALL occurrences of search pattern
ruleMatch.expected = matchedWord.replace(
  rule.autofix.search,
  rule.autofix.replace
);
```

**Critical Bug Example (ALUPEC_DIGRAPH_TX):**

- Pattern: `/\bch(?=[aeiouáéíóú])/gi` (word-boundary aware)
- Autofix: `{search: /ch/gi, replace: 'tx'}` (global - replaces ALL "ch")
- Input: "chachado" → Produces "txatxado" (should be "txachado")

**Solution:** Remove `autofix` field from rule definitions, compute `expected` in linter using rule-specific logic.

**Files to Modify:**

1. `packages/text-core/src/alupec/types.ts` - Remove `autofix` field (lines 31-34)
2. `packages/text-core/src/alupec/linter.ts` - Add `computeExpected()` helper
3. `packages/text-core/src/alupec/rules/forbidden-chars.ts` - Remove autofix from 2 rules
4. `packages/text-core/src/alupec/rules/digraphs.ts` - Remove autofix from 1 rule
5. `packages/text-core/src/alupec/rules/calques.ts` - Remove autofix from 3 rules
6. `packages/text-core/src/alupec/rules/function-words.ts` - Remove autofix from 5 rules

---

## FR-003: User Word List Architecture

**IndexedDB v2 Migration** (`packages/skrebe-web/src/lib/storage/db.ts`):

```typescript
export interface UserWord {
  id: string; // nanoid
  word: string; // Kriolu word (normalized)
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  createdAt: string;
  source: "user" | "imported";
  notes?: string;
}

this.version(2).stores({
  bundles: "meta.id, meta.updatedAt",
  userWords: "id, word, pos, dialect, createdAt",
});
```

**New Files:**

1. `packages/text-core/src/alupec/wordlist-merged.ts` - MergedWordList class
2. `packages/skrebe-web/src/lib/storage/user-words.ts` - UserWordService CRUD
3. `packages/skrebe-web/src/components/WordListPanel.tsx` - UI (pattern: GlossaryPanel)
4. `packages/skrebe-web/src/components/UserWordForm.tsx` - Form dialog

---

## FR-004: Dialect Integration

**Type Mismatch (3 type systems):**

- UI: `Variant = 'Sotavento' | 'Barlavento'`
- Linter: `DialectPreference = 'sotavento' | 'barlavento' | 'general'`
- Wordlist: `Dialect = 'badiu' | 'sanpajudu' | 'common'`

**New Mapping Utility** (`packages/text-core/src/dialect/mapping.ts`):

```typescript
export function variantToPreference(variant: DialectVariant): DialectPreference;
export function preferenceToWordlistDialects(
  pref: DialectPreference
): Dialect[];
export function filterByDialect(
  entries: WordEntry[],
  pref: DialectPreference
): WordEntry[];
```

**TMA Markers Update** (research-corrected):

```typescript
sotavento: ['sta ta', 'sta na', 'sa ta', 'sata', 'sta', 'ata', 'sa', 'ta'],
barlavento: ['sata', 'tita', 'ta'],
```

---

## File Change Summary

### New Files (6)

| File                                                   | Purpose                   |
| ------------------------------------------------------ | ------------------------- |
| `packages/text-core/src/alupec/wordlist-merged.ts`     | MergedWordList class      |
| `packages/text-core/src/dialect/mapping.ts`            | Dialect mapping utilities |
| `packages/skrebe-web/src/lib/storage/user-words.ts`    | UserWordService CRUD      |
| `packages/skrebe-web/src/components/WordListPanel.tsx` | Word list UI              |
| `packages/skrebe-web/src/components/UserWordForm.tsx`  | Word form dialog          |
| `docs/skrebe/30-research/extraction-quality-audit.md`  | Audit results             |

### Modified Files (12)

| File                                                     | Changes                                   |
| -------------------------------------------------------- | ----------------------------------------- |
| `packages/text-core/src/alupec/types.ts`                 | Remove `autofix` field                    |
| `packages/text-core/src/alupec/linter.ts`                | Add `computeExpected()`, `preserveCase()` |
| `packages/text-core/src/alupec/rules/forbidden-chars.ts` | Remove autofix (2 rules)                  |
| `packages/text-core/src/alupec/rules/digraphs.ts`        | Remove autofix (1 rule)                   |
| `packages/text-core/src/alupec/rules/calques.ts`         | Remove autofix (3 rules)                  |
| `packages/text-core/src/alupec/rules/function-words.ts`  | Remove autofix (5 rules)                  |
| `packages/text-core/src/alupec/rules/tma-consistency.ts` | Update marker sets                        |
| `packages/text-core/src/alupec/wordlist.ts`              | Add dialect filtering                     |
| `packages/skrebe-web/src/lib/storage/db.ts`              | v2 migration, userWords table             |
| `packages/skrebe-web/src/hooks/useAnnotations.ts`        | Pass userWords to linter                  |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`       | Integrate WordListPanel                   |
| `docs/skrebe/30-research/kriolu-orthography-sources.md`  | Add TMA markers section                   |

---

## Verification

### Automated

```bash
pnpm test                    # Run all tests
pnpm lint                    # ESLint + Ruff
pnpm build:core              # Ensure text-core compiles
```

### Manual Testing

1. **Safe Autofix**: Type "chachado", apply fix → verify "txachado" (not "txatxado")
2. **User Words**: Add word → type in editor → verify no ALUPEC violation
3. **Dialect**: Switch Sotavento/Barlavento → verify TMA markers flagged correctly
4. **Persistence**: Reload page → verify user words and dialect preference persist
