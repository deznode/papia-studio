# Suggestions Interface API Contract

**Spec:** 010-suggestions-interface
**Version:** 1.0.0
**Base Path:** /api/suggest

---

## Overview

Server-side API route for generating alternative translation suggestions using Google Gemini. Called on-demand when user requests AI alternatives for a specific annotation.

---

## Endpoints

### POST /api/suggest

**Description:** Generate 2-3 ALUPEC-compliant alternative translations for a flagged text span.

**Request Body:**

```json
{
  "text": "string - The flagged text span",
  "context": "string - ~200 chars of surrounding target text for context",
  "sourceText": "string - The original English source text",
  "message": "string - The annotation message explaining the issue",
  "ruleId": "string - The rule ID (e.g., ALUPEC_DIGRAPH_TX)",
  "variant": "string - Sotavento | Barlavento"
}
```

| Parameter    | Location | Type   | Required | Description                                       |
| ------------ | -------- | ------ | -------- | ------------------------------------------------- |
| `text`       | body     | string | Yes      | The flagged text span to suggest alternatives for |
| `context`    | body     | string | Yes      | Surrounding target text (~100 chars before/after) |
| `sourceText` | body     | string | Yes      | Original English source for reference             |
| `message`    | body     | string | Yes      | Annotation message explaining the quality issue   |
| `ruleId`     | body     | string | Yes      | Rule identifier (e.g., ALUPEC_DIGRAPH_TX)         |
| `variant`    | body     | string | Yes      | Dialect variant: "Sotavento" or "Barlavento"      |

**Response:**

| Status | Description                                            |
| ------ | ------------------------------------------------------ |
| 200    | Success - candidates generated                         |
| 400    | Bad Request - missing required fields                  |
| 500    | Internal Server Error - API key missing or LLM failure |

**Success Response (200):**

```json
{
  "candidates": [
    { "text": "txeu", "confidence": 0.95 },
    { "text": "txeiu", "confidence": 0.7 }
  ]
}
```

**Error Response (400/500):**

```json
{
  "error": "string - Error description"
}
```

---

## Authentication

Server-side only. Uses `GOOGLE_GENERATIVE_AI_API_KEY` environment variable. No client-side authentication required (Next.js API route).

---

## Data Types

### SuggestRequest

| Field        | Type   | Required | Description             |
| ------------ | ------ | -------- | ----------------------- |
| `text`       | string | Yes      | Flagged text span       |
| `context`    | string | Yes      | Surrounding target text |
| `sourceText` | string | Yes      | English source text     |
| `message`    | string | Yes      | Annotation message      |
| `ruleId`     | string | Yes      | Rule identifier         |
| `variant`    | string | Yes      | Dialect variant         |

### SuggestResponse

| Field        | Type        | Required | Description                        |
| ------------ | ----------- | -------- | ---------------------------------- |
| `candidates` | Candidate[] | Yes      | Array of 2-3 suggestion candidates |

### Candidate

| Field        | Type   | Required | Description                |
| ------------ | ------ | -------- | -------------------------- |
| `text`       | string | Yes      | Suggested replacement text |
| `confidence` | number | No       | Confidence score 0.0-1.0   |
