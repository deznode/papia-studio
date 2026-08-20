/**
 * Demo fixture data for ?seed=demo profile.
 *
 * Pure data — no side effects. The only storage coupling is the shared
 * `DEFAULT_COLLECTION_ID` constant (db.ts is already in the parent chunk
 * via seed-demo.ts, so this adds no load cost).
 * Dynamically imported by seed-demo.ts to keep main bundle clean.
 */

import {
  normalizeTMKey,
  type DocumentBundle,
  type GlossaryEntry,
  type ReviewEvent,
  type Segment,
  type TMEntry,
} from "@papia/text-core";
import {
  DEFAULT_COLLECTION_ID,
  type CollectionEntry,
  type WordCorrection,
} from "@/lib/storage/db";
import { DEMO_SENTINEL_ID } from "./sentinel";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

// Bundle 1 is the sentinel seedDemo() probes for idempotency, so its ID is
// shared from ./sentinel rather than restated here.
const DEMO_BUNDLE_ID_1 = DEMO_SENTINEL_ID;
const DEMO_BUNDLE_ID_2 = "demo-002-flawed-draft";
const DEMO_BUNDLE_ID_3 = "demo-003-glossary-synergy";
const DEMO_BUNDLE_ID_4 = "demo-004-dialect-comparison";

const T0 = "2026-03-01T10:00:00.000Z";
const T1 = "2026-03-01T10:05:00.000Z";
const T2 = "2026-03-01T10:10:00.000Z";
const T0_MS = Date.parse(T0);

/**
 * Every demo bundle shares the same envelope — v0.3, en→kea, sotavento, no
 * saved versions, no per-document glossary. Only the fields below vary, so
 * the shared shape lives here once instead of being repeated four times.
 */
function demoBundle(fields: {
  id: string;
  title: string;
  updatedAt: string;
  source: string;
  target: string;
  segments: Segment[];
  reviewLog: ReviewEvent[];
}): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: fields.id,
      title: fields.title,
      createdAt: T0,
      updatedAt: fields.updatedAt,
      sourceLanguage: "en",
      targetLanguage: "kea",
      dialect_preference: "sotavento",
    },
    source: { text: fields.source },
    target: { text: fields.target, segments: fields.segments },
    reviewLog: fields.reviewLog,
    versions: [],
    glossary: [],
  };
}

// ---------------------------------------------------------------------------
// Bundle 1: Rich Markdown Support (Comprehensive)
// ---------------------------------------------------------------------------

const BUNDLE_1_SOURCE = `
# Comprehensive Guide to Markdown in Skrebe

Welcome to the **Skrebe Markdown Guide**. This document demonstrates how perfectly the AI Translator and the Proofreader preserve your document's structure, layout, and formatting.

## 1. Text Formatting

You can easily use *italic text* for emphasis, **bold text** for strong importance, and ***bold italic*** for both. If you need to strike something out, you can use ~~strikethrough~~.

### 1.1 Lists

Skrebe handles both ordered and unordered lists seamlessly:

*   First item in an unordered list.
*   Second item.
    *   A nested item.
    *   Another nested item.
*   Third item.

1.  First item in an ordered list.
2.  Second item.
3.  Third item with a [link to ALUPEC](https://alupec.cv).

## 2. Tables and Code

Our AI understands Markdown tables and ensures they never break during translation.

| Feature | Description | Support Level |
| :--- | :--- | :---: |
| **Proofreader** | ALUPEC Orthographic Linter | 100% |
| **Dictionary** | Bi-directional Definitions | 100% |
| **Translation** | English ↔ Kriolu | 100% |

If you are writing technical documents, you can include \`inline code\` or block code:

\`\`\`javascript
function greet(name) {
  console.log("Hello, " + name);
}
\`\`\`

> "A language is not just words. It's a culture, a tradition, a unification of a community."
> — *A Cape Verdean Proverb*
`.trim();

const BUNDLE_1_TARGET = `
# Gia Konpreensivu di Markdown na Skrebe

Benvindu na **Gia di Markdown di Skrebe**. Es dokumentu ta demonstra kantu perfetu ki Tradutor IA i Korretor ta prizerva strutura, layout i formatason di bu dokumentu.

## 1. Formatason di Testu

Bu podi uza fasilmenti *testu italiku* pa enfazi, **testu negritu** pa inportansia forti, i ***negritu italiku*** pa tudu dos. Si bu meste riska algun kusa, bu podi uza ~~riskadu~~.

### 1.1 Listas

Skrebe ta lida ku listas ordenadu i inordenadu sen prublema:

*   Primeru item na un lista inordenadu.
*   Sigundu item.
    *   Un item aninhadu.
    *   Otu item aninhadu.
*   Terseru item.

1.  Primeru item na un lista ordenadu.
2.  Sigundu item.
3.  Terseru item ku un [link pa ALUPEC](https://alupec.cv).

## 2. Tabelas i Kodigu

Nos IA ta intende tabelas di Markdown i el ta garanti ma es ka ta kebra nunka duranti traduson.

| Funsonalidadi | Diskrisaon | Nivel di Suporti |
| :--- | :--- | :---: |
| **Korretor** | Linter Ortografiku di ALUPEC | 100% |
| **Disionariu** | Definisois Bi-diresional | 100% |
| **Traduson** | Ingles ↔ Kriolu | 100% |

Si bu sta skrebe dokumentos tekniku, bu podi inklui \`kodigu in-linha\` o kodigu em bloku:

\`\`\`javascript
function greet(name) {
  console.log("Ola, " + name);
}
\`\`\`

> "Un lingua ka e so palavras. E un kultura, un tradison, un unifikason di un komunidadi."
> — *Un Proverbiu Kabuverdianu*
`.trim();

const DEMO_BUNDLE_1 = demoBundle({
  id: DEMO_BUNDLE_ID_1,
  title: "Rich Markdown Guide",
  updatedAt: T1,
  source: BUNDLE_1_SOURCE,
  target: BUNDLE_1_TARGET,
  segments: [
    { id: "demo-seg-1-001", text: BUNDLE_1_TARGET, status: "approved" },
  ],
  reviewLog: [
    { id: "demo-rev-b1-001", type: "created", timestamp: T0 },
    {
      id: "demo-rev-b1-002",
      type: "approved",
      timestamp: T1,
      segmentId: "demo-seg-1-001",
    },
  ],
});

// ---------------------------------------------------------------------------
// Bundle 2: Proofreader Experience (Comprehensive)
// ---------------------------------------------------------------------------

const BUNDLE_2_SOURCE = `
This morning, the baker brought warm bread with sugar. We sat on the floor, drank tea, and talked about the future.
The dog was barking outside, but it didn't bother us. My grandmother showed me an old piece of gold.
It is important to remember that these moments are special. We always have to be grateful for what we have.
`.trim();

// Flawed draft designed to heavily trigger ALUPEC linter
// Forbidden characters: ç (açúcar/maçã), õ (chão/coração), ã (pão/manhã)
// Portuguese digraphs: ch (cachorro/chá)
// Loanwords/Calques: ouro, porque, mas
// Inconsistent TMA markers: sa ta vs sta ta
const BUNDLE_2_TARGET = `
Kel manhã di oji, padero traze pão kenti ku açúcar. Nu xinta na chão, nu bebe chá, i nu papia sobri futuru.
Kachorro sa ta ladra la fora, mas ka inkomoda-nu. Nha avó mostra-m un pedasu bedju di ouro.
El e inportanti lembra ma es momentus e spesial, purke nu sa ta ten ki ser senpri gratu pa kel ki nu ten.
`.trim();

const DEMO_BUNDLE_2 = demoBundle({
  id: DEMO_BUNDLE_ID_2,
  title: "Needs Proofreading",
  updatedAt: T1,
  source: BUNDLE_2_SOURCE,
  target: BUNDLE_2_TARGET,
  segments: [{ id: "demo-seg-2-001", text: BUNDLE_2_TARGET, status: "draft" }],
  reviewLog: [{ id: "demo-rev-b2-001", type: "created", timestamp: T0 }],
});

// ---------------------------------------------------------------------------
// Bundle 3: Glossary & Dictionary Synergy (Comprehensive)
// ---------------------------------------------------------------------------

const BUNDLE_3_SOURCE = `
Hello, everyone. Thank you for welcoming me to your beautiful country.
Cape Verde is deeply known for its incredible hospitality and warmth towards visitors.
Whenever I walk down the street, my greeting is simple, but it carries a lot of meaning.
After a long day, I like to sit by the ocean and drink sugar cane liquor with the local fishermen.
Even when the rain comes down hard, the spirit of the islands remains unbroken. Goodbye, and see you soon!
`.trim();

const BUNDLE_3_TARGET = `
Ola, pesual. Obrigadu pa resebe-m na nhos pais bunitu.
Kabu Verdi e mutu konxedu pa si morabeza inkrivel i kalor umanu pa vizitantis.
Senpri ki N ta kaminha na rua, nha mantenha e sinplis, mas el ta karga txeu signifikadu.
Dipos di un dia longu, N gosta di xinta pertu di mar i bebi grogue ku piskadoris lokal.
Mesmu kantu txuba ta txobe forti, spiritu di ilhas ta kontinua intatu. Tchau, i te logu!
`.trim();

const DEMO_BUNDLE_3 = demoBundle({
  id: DEMO_BUNDLE_ID_3,
  title: "Glossary Synergy",
  updatedAt: T2,
  source: BUNDLE_3_SOURCE,
  target: BUNDLE_3_TARGET,
  segments: [
    { id: "demo-seg-3-001", text: BUNDLE_3_TARGET, status: "approved" },
  ],
  reviewLog: [
    { id: "demo-rev-b3-001", type: "created", timestamp: T0 },
    {
      id: "demo-rev-b3-002",
      type: "approved",
      timestamp: T2,
      segmentId: "demo-seg-3-001",
    },
  ],
});

// ---------------------------------------------------------------------------
// Bundle 4: Dialect Comparison (Comprehensive)
// ---------------------------------------------------------------------------

const BUNDLE_4_SOURCE = `
The child knows that the path is straight and true. He walks down to the harbor every morning.
When he arrives, the fishermen are already preparing their nets for the long day ahead.
He looks at the vast ocean and smiles, knowing that the islands will always be his home.
`.trim();

const SOTAVENTO_TARGET = `
Fidju sabi ma kaminhu e dretu i verdaderu. El ta kaminha pa portu tudu palmanhã.
Kantu el txiga, piskadoris dja sta preparaba ses redi pa dia longu ki sta na ses frenti.
El ta djobi pa osean imensu i el ta sorri, sabendu ma ilhas ta ser senpri si kaza.
`.trim();

const BARLAVENTO_TARGET = `
Fidje sab' ma kaminh' e dret' i verdader'. El ta kaminha pa port' tud' palmanhã.
Kand' el txiga, piskadoris dja staba prepará ses red' pa dia long' q' sta na ses frent'.
El ta djobi pa osean imens' i el ta sorri, sabend' ma ilhas ta ser senpr' si kaza.
`.trim();

const DEMO_BUNDLE_4 = demoBundle({
  id: DEMO_BUNDLE_ID_4,
  title: "Sotavento vs Barlavento",
  updatedAt: T1,
  // Source is repeated so each dialect rendering of it faces its own copy.
  source: [BUNDLE_4_SOURCE, BUNDLE_4_SOURCE].join("\n\n"),
  target: [SOTAVENTO_TARGET, BARLAVENTO_TARGET].join("\n\n"),
  segments: [
    { id: "demo-seg-4-001", text: SOTAVENTO_TARGET, status: "approved" },
    { id: "demo-seg-4-002", text: BARLAVENTO_TARGET, status: "approved" },
  ],
  reviewLog: [{ id: "demo-rev-b4-001", type: "created", timestamp: T0 }],
});

/** Every demo bundle, in sidebar order. Seeded as one `bulkPut`. */
export const DEMO_BUNDLES: DocumentBundle[] = [
  DEMO_BUNDLE_1,
  DEMO_BUNDLE_2,
  DEMO_BUNDLE_3,
  DEMO_BUNDLE_4,
];

// ---------------------------------------------------------------------------
// Translation Memory
// ---------------------------------------------------------------------------

export const DEMO_TM_ENTRIES: TMEntry[] = [
  {
    id: "demo-tm-001",
    sourceText: BUNDLE_1_SOURCE,
    targetText: BUNDLE_1_TARGET,
    sourceNormalized: normalizeTMKey(BUNDLE_1_SOURCE),
    confidence: 1.0,
    approved: true,
    bundleId: DEMO_BUNDLE_ID_1,
    segmentId: "demo-seg-1-001",
    sourceLanguage: "en",
    targetLanguage: "kea",
    createdAt: T1,
    updatedAt: T1,
  },
  {
    id: "demo-tm-002",
    sourceText: BUNDLE_3_SOURCE,
    targetText: BUNDLE_3_TARGET,
    sourceNormalized: normalizeTMKey(BUNDLE_3_SOURCE),
    confidence: 1.0,
    approved: true,
    bundleId: DEMO_BUNDLE_ID_3,
    segmentId: "demo-seg-3-001",
    sourceLanguage: "en",
    targetLanguage: "kea",
    createdAt: T2,
    updatedAt: T2,
  },
];

// ---------------------------------------------------------------------------
// Collection Entries (replaces legacy User Words)
// ---------------------------------------------------------------------------

export const DEMO_COLLECTION_ENTRIES: CollectionEntry[] = [
  {
    id: "demo-ce-001",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "morabeza",
    english: "hospitality, warmth",
    pos: "noun",
    dialect: "common",
    createdAt: T0_MS,
    notes: "A defining trait of Cape Verdean culture.",
  },
  {
    id: "demo-ce-002",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "sabi",
    english: "to know",
    pos: "verb",
    dialect: "badiu",
    createdAt: T0_MS,
  },
  {
    id: "demo-ce-003",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "dretu",
    english: "straight, correct",
    pos: "adj",
    dialect: "badiu",
    createdAt: T0_MS,
  },
  {
    id: "demo-ce-004",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "mantenha",
    english: "greeting, regards",
    pos: "noun",
    dialect: "sanpajudu",
    createdAt: T0_MS,
    notes: 'Often used in "manda mantenha" (send regards).',
  },
  {
    id: "demo-ce-005",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "grogue",
    english: "sugar cane liquor",
    pos: "noun",
    dialect: "common",
    createdAt: T0_MS,
  },
  {
    id: "demo-ce-006",
    collectionId: DEFAULT_COLLECTION_ID,
    word: "txuba",
    english: "rain",
    pos: "noun",
    dialect: "common",
    createdAt: T0_MS,
    notes: 'Also used figuratively: "txuba di grasa" (rain of grace/blessing).',
  },
];

// ---------------------------------------------------------------------------
// Global Glossary
// ---------------------------------------------------------------------------

export const DEMO_GLOBAL_GLOSSARY: GlossaryEntry[] = [
  {
    id: "demo-gg-001",
    source: "Hello",
    targets: ["Ola", "Oi"],
    policy: "should",
  },
  {
    id: "demo-gg-002",
    source: "Thank you",
    targets: ["Obrigadu"],
    policy: "must",
  },
  {
    id: "demo-gg-003",
    source: "Goodbye",
    targets: ["Tchau", "Adeus"],
    policy: "should",
  },
  {
    id: "demo-gg-004",
    source: "Problem",
    targets: ["Problema"],
    policy: "avoid",
    notes: 'Use "kestia" or "difikuldadi" instead',
  },
];

// ---------------------------------------------------------------------------
// Word Corrections
// ---------------------------------------------------------------------------

export const DEMO_WORD_CORRECTIONS: WordCorrection[] = [
  {
    id: "demo-wc-001",
    sourceId: "peace-corps",
    originalWord: "azagu",
    corrections: { word: "azagu", english: "donkey" },
    flags: ["ocr-artifact"],
    notes: 'OCR misread "azagu" — confirmed as correct headword',
    createdAt: T0,
    updatedAt: T0,
  },
  {
    id: "demo-wc-002",
    sourceId: "peace-corps",
    originalWord: "fidju",
    corrections: { word: "fidju", english: "child, son/daughter" },
    flags: ["needs-review"],
    notes: 'Variant spelling: also seen as "fiju" in Barlavento',
    createdAt: T0,
    updatedAt: T0,
  },
];
