# Data Models — Spec 050 Proofread Mode

**Spec:** 050-proofread-mode
**Created:** 2026-06-01
**Persistence impact:** None. No new Dexie store, no schema bump. One additive optional field on an existing in-memory bundle type. All proposal state is ephemeral (React reducer).

---

## 1. `DocumentBundle.mode` (additive, optional)

**Location:** `packages/text-core/src/bundle/types.ts`

```ts
interface DocumentBundle {
  // …existing fields…
  source?: BundlePane;
  target?: BundlePane;

  // NEW (spec 050) — optional, no migration required.
  mode?: "monolingual" | "bilingual";
}
```

### Derivation when `mode` is absent

```ts
function isMonolingual(bundle: DocumentBundle): boolean {
  if (bundle.mode) return bundle.mode === "monolingual";
  return !bundle.source?.text?.trim();
}
```

### Migration

None. Existing bundles without `mode` derive correctly:

- Bundles with non-empty `source` continue to render SplitView (bilingual).
- Bundles with empty/absent `source` (rare today; common going forward) render single-pane (monolingual).

Explicit opt-in to monolingual mode requires writing `mode: "monolingual"` to the bundle. The editor's "Switch to monolingual" affordance (post-v1 candidate) would set this flag.

---

## 2. Paragraph segmentation & stable IDs

**Location:** `packages/text-core/src/tokenizer/segment-paragraphs.ts` + `paragraph-hash.ts`

```ts
interface Paragraph {
  id: string; // {hashPrefix}:{startOffset}, e.g. "a3f9c1d2:142"
  hash: string; // full hex SHA-1(normalize(text))
  text: string; // raw paragraph text, Markdown preserved
  startOffset: number; // 0-based char offset in the source document
  endOffset: number; // exclusive
  kind: "paragraph" | "list-item" | "blockquote";
}

function segmentParagraphs(doc: string): Paragraph[];
function paragraphHash(text: string): string;
function paragraphId(hash: string, startOffset: number): string;
```

### Normalization (for hashing)

```ts
function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}
```

- Trims leading/trailing whitespace.
- Collapses runs of internal whitespace to a single space.
- **Does NOT** normalize Unicode (ALUPEC is Unicode-sensitive — `é` ≠ `e`).
- **Does NOT** lowercase (case is semantic in Kriolu proper nouns).

### What's a "paragraph"?

- A Markdown block that produces prose: paragraphs, list items, blockquote contents.
- **Excluded** (never segmented as paragraphs, never proofread):
  - YAML frontmatter (`---` fenced at top of file)
  - Fenced code blocks (` ``` ... ``` `, `~~~ ... ~~~`)
  - Inline code (`` `…` `` — preserved within the paragraph, not split)
  - MDX expressions (`{ … }`)
  - HTML blocks
  - Headings (titles are descriptive, not prose for proofreading)
  - Empty lines

The implementation pattern is lifted from `packages/vscode-papia/src/alupec/adapters/markdown-parser.ts`, which extracts lintable prose regions with original document offsets.

### Stability properties

| Action                                | Effect on `paragraphId`                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| Edit a character inside paragraph A   | Hash changes → ID changes                                                     |
| Insert a new paragraph before A       | A's offset changes → A's ID changes (the offset-suffix is part of identity)   |
| Add a paragraph after A               | A's ID unchanged                                                              |
| Trim trailing whitespace on A         | Normalized text unchanged → hash unchanged → ID unchanged                     |
| Convert A from paragraph to list item | `kind` changes; text+offset may shift; ID may change. Card flips to Outdated. |

The combination of content hash + offset gives a "soft stable" ID: deterministic from the document state, but cheap to invalidate when anything semantic about A or its neighborhood changes. This is the contract the stale-detector relies on.

### Why not Markdown AST node IDs?

The editor uses CodeMirror's `@codemirror/lang-markdown` for syntax highlighting, but does not expose an mdast tree to consumers. Adding a remark/mdast pass solely for stable IDs would double-parse the document and add a dependency without enabling new features. The hash+offset scheme is sufficient.

---

## 3. `ProofreadProposal` (in-flight, ephemeral)

**Location:** `packages/skrebe-web/src/lib/proofread/types.ts` _(new file)_

```ts
interface ProofreadProposal {
  paragraphId: string; // matches Paragraph.id from the request
  before: string;
  after: string;
  rationale: string;
  categories: Array<"orthography" | "glossary" | "style" | "register">;
  ruleIds: string[];

  // Client-derived view state (not over the wire):
  state?: "pending" | "applied" | "ignored" | "outdated";
  diffSegments?: DiffSegment[]; // memoized fast-diff output
}
```

### Lifecycle

```
pending ──[accept]──> applied
pending ──[ignore]──> ignored
pending ──[edit ¶ → hash mismatch]──> outdated
outdated ──[re-run]──> new ProofreadProposal (replaces in cache, state: pending)
ignored ──[next proofread run]──> dropped (session-scoped only, FR-010)
applied ──[end-of-session]──> dropped
```

State is held entirely in the `useProofread` reducer. Nothing persists across page reload.

---

## 4. `useProofread` reducer state

**Location:** `packages/skrebe-web/src/hooks/useProofread.ts` _(new)_

```ts
type ProofreadState = {
  phase: "idle" | "fetching" | "review" | "applying";
  proposals: Record<ParagraphId, ProofreadProposal>; // by paragraphId
  applied: Set<ParagraphId>;
  ignored: Set<ParagraphId>;
  outdated: Set<ParagraphId>;
  activeId: ParagraphId | null; // focused card
  errors: Record<ParagraphId, ProofreadError>;
  lastRunAt?: ISO8601;
};

type ProofreadError =
  | { kind: "stale-range" }
  | { kind: "network"; message: string }
  | { kind: "validation"; details: string[] };
```

### Actions

```ts
type ProofreadAction =
  | { type: "RUN_STARTED"; paragraphIds: ParagraphId[] }
  | { type: "RUN_SUCCEEDED"; proposals: ProofreadProposal[] }
  | { type: "RUN_FAILED"; error: ProofreadError }
  | { type: "ACCEPT_PROPOSAL"; id: ParagraphId }
  | { type: "IGNORE_PROPOSAL"; id: ParagraphId }
  | { type: "MARK_OUTDATED"; id: ParagraphId }
  | { type: "FOCUS_PROPOSAL"; id: ParagraphId | null }
  | { type: "RERUN_PROPOSAL"; id: ParagraphId; proposal: ProofreadProposal }
  | { type: "CLEAR_ALL" };
```

Pattern is lifted from `ImportBundlePreviewModal`'s `idle → parsing → preview → writing` reducer (per reuse-matrix).

---

## 5. Request body shape

See [api-contract.md](./api-contract.md) for the wire schema. Mirrored in `packages/llm-core/src/prompts/proofread-schema.ts` as Zod for both server-side validation and client-side response parsing.

---

## 6. Storage impact summary

| Area                                      | Change                                                   | Migration                             |
| ----------------------------------------- | -------------------------------------------------------- | ------------------------------------- |
| `DocumentBundle` type                     | Optional `mode` field added                              | None — additive, no Dexie schema bump |
| `db.userPreferences`                      | None — reuses spec 049's `translationContextCollections` | None                                  |
| `db.documents`                            | None                                                     | None                                  |
| `db.collections` / `db.collectionEntries` | None                                                     | None                                  |
| `db.globalGlossary`                       | None — read-only consumer                                | None                                  |

No Dexie version bump in this spec.

---

## See also

- [spec.md](./spec.md) — FR-001 (monolingual mode), FR-004 (stale ranges)
- [plan.md](./plan.md) — Wave 1 task list
- [api-contract.md](./api-contract.md) — wire schema
- `packages/vscode-papia/src/alupec/adapters/markdown-parser.ts` — region-extractor pattern reused for `segment-paragraphs.ts`
- `packages/text-core/src/tokenizer/segment-sentences.ts` — sibling tokenizer (sentence-level)
