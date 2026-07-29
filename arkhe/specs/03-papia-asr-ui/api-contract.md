# Papia ASR API Contract

**Spec:** 03-papia-asr-ui
**Version:** 1.0.0
**Base Path:** /api

---

## Overview

FastAPI server for speech-to-text transcription using mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU). Runs locally on port 8000.

---

## Authentication

None (local server only). CORS configured for localhost:3001.

---

## Endpoints

### POST /api/transcribe

**Description:** Transcribe audio file to text using Whisper model.

**Request:**

| Parameter | Location         | Type | Required | Description                       |
| --------- | ---------------- | ---- | -------- | --------------------------------- |
| `audio`   | body (multipart) | file | Yes      | Audio file (webm, wav, mp3, etc.) |

**Request Body:** `multipart/form-data`

```
audio: <binary file>
```

**Response:**

| Status | Description                                  |
| ------ | -------------------------------------------- |
| 200    | Success - transcript returned                |
| 400    | Bad Request - invalid audio format           |
| 500    | Internal Server Error - transcription failed |

**Success Response (200):**

```json
{
  "text": "Oi, nha nomi e Joao e N sta papia na Kriolu di Brava.",
  "language": "pt",
  "duration": 3.45
}
```

**Error Response (400/500):**

```json
{
  "error": "invalid_format",
  "message": "Unsupported audio format: video/mp4"
}
```

---

### GET /api/health

**Description:** Check server status and model information.

**Request:** None

**Response:**

| Status | Description       |
| ------ | ----------------- |
| 200    | Server is healthy |

**Success Response (200):**

```json
{
  "status": "ok",
  "model": "mlx-community/whisper-large-v3-mlx",
  "device": "mps",
  "version": "1.0.0"
}
```

---

## Data Types

### TranscribeResponse

| Field      | Type   | Required | Description               |
| ---------- | ------ | -------- | ------------------------- |
| `text`     | string | Yes      | Transcribed text          |
| `language` | string | Yes      | Detected language code    |
| `duration` | number | No       | Audio duration in seconds |

### HealthResponse

| Field     | Type   | Required | Description                     |
| --------- | ------ | -------- | ------------------------------- |
| `status`  | string | Yes      | "ok" if healthy                 |
| `model`   | string | Yes      | Loaded model identifier         |
| `device`  | string | Yes      | Compute device (mps, cuda, cpu) |
| `version` | string | Yes      | Server version                  |

### ErrorResponse

| Field     | Type   | Required | Description            |
| --------- | ------ | -------- | ---------------------- |
| `error`   | string | Yes      | Error code             |
| `message` | string | Yes      | Human-readable message |

---

## CORS Configuration

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3001"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
```

---

## Changelog

| Version | Date       | Changes         |
| ------- | ---------- | --------------- |
| 1.0.0   | 2026-02-01 | Initial version |
