/**
 * Demo fixture data for ?seed=demo profile.
 *
 * Pure data — no side effects, no storage imports.
 * Dynamically imported by seed-demo.ts to keep main bundle clean.
 */

import type {
  DocumentBundle,
  ReviewEvent,
  Segment,
  Version,
  GlossaryEntry,
  TMEntry,
} from "@papia/text-core";
import type { UserWord, WordCorrection } from "@/lib/storage/db";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const DEMO_BUNDLE_ID_1 = "demo-001-welcome-guide";
export const DEMO_BUNDLE_ID_2 = "demo-002-mismatched-doc";
export const DEMO_BUNDLE_ID_3 = "demo-003-empty-draft";
export const DEMO_BUNDLE_ID_4 = "demo-004-greenfield-kriolu";
export const DEMO_SENTINEL_ID = DEMO_BUNDLE_ID_1;

const T0 = "2026-03-01T10:00:00.000Z";
const T1 = "2026-03-01T10:05:00.000Z";
const T2 = "2026-03-01T10:10:00.000Z";
const T3 = "2026-03-01T10:15:00.000Z";
const T4 = "2026-03-01T10:20:00.000Z";
const T5 = "2026-03-01T10:25:00.000Z";
const T6 = "2026-03-01T10:30:00.000Z";
const T7 = "2026-03-01T10:35:00.000Z";
const T8 = "2026-03-01T10:40:00.000Z";

// ---------------------------------------------------------------------------
// Source paragraphs (shared between Bundle 1 & 3)
// ---------------------------------------------------------------------------

const SOURCE_P1 =
  "Welcome to Cape Verde! This island nation in the Atlantic Ocean has a rich cultural heritage and a unique language called Kriolu.";
const SOURCE_P2 =
  "The Cape Verdean language, also known as Kabuverdianu, is spoken by over 1,000,000 people worldwide. Learn more at https://alupec.cv.";
const SOURCE_P3 =
  "Language preservation is essential for maintaining cultural connections across generations. Many communities are working to document and teach Kriolu since 2010-01-15.";
const SOURCE_P4 =
  "Music and storytelling have always been important traditions in Cape Verde. Artists like Cesaria Evora brought the morna genre to international audiences.";
const SOURCE_P5 =
  "Thank you for your interest in Cape Verdean culture. Together we can ensure that Kriolu thrives for future generations.";

// ---------------------------------------------------------------------------
// Target paragraphs — designed to trigger ALUPEC linter issues
// ---------------------------------------------------------------------------

// P1-P3: use "sta ta" (dominant TMA marker — 3 occurrences)
const TARGET_P1 =
  "Benvidu pa Kabu Verdi! Es nason di ilha na Osean Atlantiku ten un eransia kultural riku i un lingua unika xomadu Kriolu.";
const TARGET_P2 =
  "Lingua kabuverdianu, konxedu tanbê komu Kriolu, sta ta ser faladu pa mas di un minhon di pesoa na mundu interu. El e korasaon di identidadi kabuverdianu.";
const TARGET_P3 =
  "Prizervason di lingua e inportanti pa mantê ligason kultural entri jerason. Muitu komunidadi kabuverdianu sta ta trabadja pa dokumenta i insina Kriolu.";
// P4: uses "sa ta" (non-dominant — triggers TMA_INCONSISTENT)
// Also uses "mas" (Portuguese calque — triggers ALUPEC_CALQUE_MAS)
const TARGET_P4 =
  "Muzika i kontason di storia sempri sa ta ser tradison inportanti na Kabu Verdi, mas artista sima Cesaria Evora sta ta leva jeneru morna pa audiensia internasional.";
// P5: draft paragraph — uses correct form
const TARGET_P5 =
  "Obrigadu pa bo interesi na kultura kabuverdianu. Djuntu nu podi garantí ki Kriolu ta prosperâ pa jerason futuru.";

const BUNDLE_1_SOURCE = [
  SOURCE_P1,
  SOURCE_P2,
  SOURCE_P3,
  SOURCE_P4,
  SOURCE_P5,
].join("\n\n");
const BUNDLE_1_TARGET = [
  TARGET_P1,
  TARGET_P2,
  TARGET_P3,
  TARGET_P4,
  TARGET_P5,
].join("\n\n");

// ---------------------------------------------------------------------------
// Bundle 1: "Welcome Guide" — exercises most features
// ---------------------------------------------------------------------------

const bundle1Segments: Segment[] = [
  { id: "demo-seg-001", text: TARGET_P1, status: "approved" },
  { id: "demo-seg-002", text: TARGET_P2, status: "approved" },
  { id: "demo-seg-003", text: TARGET_P3, status: "approved" },
  { id: "demo-seg-004", text: TARGET_P4, status: "edited" },
  { id: "demo-seg-005", text: TARGET_P5, status: "draft" },
];

const bundle1ReviewLog: ReviewEvent[] = [
  { id: "demo-rev-001", type: "created", timestamp: T0 },
  {
    id: "demo-rev-002",
    type: "generated",
    timestamp: T1,
    data: { model: "gemini-2.0-flash", provider: "google", variant: "badiu" },
  },
  {
    id: "demo-rev-003",
    type: "approved",
    timestamp: T2,
    segmentId: "demo-seg-001",
  },
  {
    id: "demo-rev-004",
    type: "approved",
    timestamp: T3,
    segmentId: "demo-seg-002",
  },
  {
    id: "demo-rev-005",
    type: "approved",
    timestamp: T4,
    segmentId: "demo-seg-003",
  },
  {
    id: "demo-rev-006",
    type: "edited",
    timestamp: T5,
    segmentId: "demo-seg-004",
    data: { before: "Muzika i kontason...", after: TARGET_P4 },
  },
  {
    id: "demo-rev-007",
    type: "accepted",
    timestamp: T6,
    data: {
      ruleId: "ALUPEC_CALQUE_PORQUE",
      original: "purke",
      replacement: "pamodi",
      source: "alupec",
    },
  },
  {
    id: "demo-rev-008",
    type: "rejected",
    timestamp: T7,
    data: {
      ruleId: "ALUPEC_TMA_INCONSISTENT",
      message: "Dismissed TMA warning",
    },
  },
];

const bundle1Versions: Version[] = [
  {
    id: "demo-ver-001",
    timestamp: T1,
    snapshot: { source: BUNDLE_1_SOURCE, target: BUNDLE_1_TARGET },
    message: "Initial translation",
  },
  {
    id: "demo-ver-002",
    timestamp: T6,
    snapshot: { source: BUNDLE_1_SOURCE, target: BUNDLE_1_TARGET },
    message: "After review",
  },
];

const bundle1Glossary: GlossaryEntry[] = [
  {
    id: "demo-bg-001",
    source: "Welcome",
    targets: ["Benvidu"],
    policy: "must",
  },
  {
    id: "demo-bg-002",
    source: "Language",
    targets: ["Lingua"],
    policy: "must",
  },
  {
    id: "demo-bg-003",
    source: "Cape Verde",
    targets: ["Kabu Verdi"],
    policy: "should",
  },
  {
    id: "demo-bg-004",
    source: "Culture",
    targets: ["Kultura"],
    policy: "should",
  },
];

export const DEMO_BUNDLE_1: DocumentBundle = {
  version: "0.3",
  meta: {
    id: DEMO_BUNDLE_ID_1,
    title: "Welcome Guide",
    createdAt: T0,
    updatedAt: T8,
    sourceLanguage: "en",
    targetLanguage: "kea",
    dialect_preference: "sotavento",
  },
  source: { text: BUNDLE_1_SOURCE },
  target: { text: BUNDLE_1_TARGET, segments: bundle1Segments },
  reviewLog: bundle1ReviewLog,
  versions: bundle1Versions,
  glossary: bundle1Glossary,
};

// ---------------------------------------------------------------------------
// Bundle 2: "Mismatched Document" — paragraph count mismatch → "TM paused"
// ---------------------------------------------------------------------------

const BUNDLE_2_SOURCE = [
  "Cape Verde consists of ten volcanic islands in the central Atlantic Ocean.",
  "The islands are divided into two groups: the Barlavento (windward) islands and the Sotavento (leeward) islands.",
  "Each island has its own character and dialect variations of Kriolu.",
  "Tourism is an important part of the Cape Verdean economy.",
].join("\n\n");

const BUNDLE_2_TARGET = [
  "Kabu Verdi e formadu pa dex ilha vulkaniku na meiu di Osean Atlantiku.",
  "Ilhas e divididu na dos grupu: ilhas di Barlaventu i ilhas di Sotaventu.",
  "Kada ilha ten si propriu karakter i variason di dialetu di Kriolu.",
].join("\n\n");

export const DEMO_BUNDLE_2: DocumentBundle = {
  version: "0.3",
  meta: {
    id: DEMO_BUNDLE_ID_2,
    title: "Mismatched Document",
    createdAt: T0,
    updatedAt: T2,
    sourceLanguage: "en",
    targetLanguage: "kea",
    dialect_preference: "sotavento",
  },
  source: { text: BUNDLE_2_SOURCE },
  target: { text: BUNDLE_2_TARGET },
  reviewLog: [{ id: "demo-rev-b2-001", type: "created", timestamp: T0 }],
  versions: [],
};

// ---------------------------------------------------------------------------
// Bundle 3: "Empty Draft" — source only, for TM pre-translate demo
// ---------------------------------------------------------------------------

const BUNDLE_3_SOURCE = [SOURCE_P1, SOURCE_P2, SOURCE_P3].join("\n\n");

export const DEMO_BUNDLE_3: DocumentBundle = {
  version: "0.3",
  meta: {
    id: DEMO_BUNDLE_ID_3,
    title: "Empty Draft (TM Demo)",
    createdAt: T0,
    updatedAt: T0,
    sourceLanguage: "en",
    targetLanguage: "kea",
    dialect_preference: "sotavento",
  },
  source: { text: BUNDLE_3_SOURCE },
  target: { text: "" },
  reviewLog: [{ id: "demo-rev-b3-001", type: "created", timestamp: T0 }],
  versions: [],
};

// ---------------------------------------------------------------------------
// Bundle 4: "Kel manhã na Brava" — greenfield Kriolu, target-only (no source)
// ---------------------------------------------------------------------------

const BUNDLE_4_TARGET = [
  "Kel manhã na Brava staba friu, vento sa ta supra fórti pa la di mar.",
  "Mininus sta ta brinka na rua, ta korê pa la di igreja sima ta ten un fésta.",
  "Bisáu staba sintadu na bankinhu di pedra, ta konta storia di tenpu antigu pa nha netu.",
  "Sol komesa ta bai poku-poku, i nha vizinhu Tcheka ta sai ku si lata di leti pa kasa.",
  "Brava sa ta bira midjor kada dia ki pasa, mas mariza di mar ta sigi sénpri igual.",
].join("\n\n");

export const DEMO_BUNDLE_4: DocumentBundle = {
  version: "0.3",
  meta: {
    id: DEMO_BUNDLE_ID_4,
    title: "Kel manhã na Brava",
    createdAt: T0,
    updatedAt: T0,
    targetLanguage: "kea",
    dialect_preference: "sotavento",
  },
  target: { text: BUNDLE_4_TARGET },
  reviewLog: [{ id: "demo-rev-b4-001", type: "created", timestamp: T0 }],
  versions: [],
};

// ---------------------------------------------------------------------------
// Translation Memory — from Bundle 1's 3 approved segments
// sourceNormalized computed by applying normalizeText() rules manually:
//   - straight quotes, collapse spaces, trim, NFC
// ---------------------------------------------------------------------------

export const DEMO_TM_ENTRIES: TMEntry[] = [
  {
    id: "demo-tm-001",
    sourceText: SOURCE_P1,
    targetText: TARGET_P1,
    sourceNormalized: SOURCE_P1.normalize("NFC"),
    confidence: 1.0,
    approved: true,
    bundleId: DEMO_BUNDLE_ID_1,
    segmentId: "demo-seg-001",
    sourceLanguage: "en",
    targetLanguage: "kea",
    createdAt: T2,
    updatedAt: T2,
  },
  {
    id: "demo-tm-002",
    sourceText: SOURCE_P2,
    targetText: TARGET_P2,
    sourceNormalized: SOURCE_P2.normalize("NFC"),
    confidence: 1.0,
    approved: true,
    bundleId: DEMO_BUNDLE_ID_1,
    segmentId: "demo-seg-002",
    sourceLanguage: "en",
    targetLanguage: "kea",
    createdAt: T3,
    updatedAt: T3,
  },
  {
    id: "demo-tm-003",
    sourceText: SOURCE_P3,
    targetText: TARGET_P3,
    sourceNormalized: SOURCE_P3.normalize("NFC"),
    confidence: 1.0,
    approved: true,
    bundleId: DEMO_BUNDLE_ID_1,
    segmentId: "demo-seg-003",
    sourceLanguage: "en",
    targetLanguage: "kea",
    createdAt: T4,
    updatedAt: T4,
  },
];

// ---------------------------------------------------------------------------
// User Words — 6 entries covering different POS and dialects
// ---------------------------------------------------------------------------

export const DEMO_USER_WORDS: UserWord[] = [
  {
    id: "demo-uw-001",
    word: "morabeza",
    english: "hospitality, warmth",
    pos: "noun",
    dialect: "common",
    source: "user",
    createdAt: T0,
  },
  {
    id: "demo-uw-002",
    word: "sabi",
    english: "to know",
    pos: "verb",
    dialect: "badiu",
    source: "user",
    createdAt: T0,
  },
  {
    id: "demo-uw-003",
    word: "dret",
    english: "straight, correct",
    pos: "adj",
    dialect: "badiu",
    source: "user",
    createdAt: T0,
  },
  {
    id: "demo-uw-004",
    word: "mantenha",
    english: "greeting",
    pos: "noun",
    dialect: "sanpajudu",
    source: "user",
    createdAt: T0,
  },
  {
    id: "demo-uw-005",
    word: "grogue",
    english: "sugar cane liquor",
    pos: "noun",
    dialect: "common",
    source: "user",
    createdAt: T0,
  },
  {
    id: "demo-uw-006",
    word: "txuba",
    english: "rain",
    pos: "noun",
    dialect: "common",
    source: "user",
    createdAt: T0,
    notes: 'Also used figuratively: "txuba di grasa" (rain of grace/blessing)',
  },
];

// ---------------------------------------------------------------------------
// Global Glossary — 4 entries covering all 3 policy levels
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
// Word Corrections — 2 entries demonstrating dictionary correction feature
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
