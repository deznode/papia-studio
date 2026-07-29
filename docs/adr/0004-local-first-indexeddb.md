# ADR-0004: Local-First Architecture with IndexedDB

## Status

Accepted

## Context

Skrebe is a translation editor that may be used:

- Offline (in areas with unreliable internet)
- By users who want full control of their data
- On devices without guaranteed cloud connectivity

We needed a storage strategy that prioritizes offline capability while allowing future sync.

Options considered:

1. **Cloud-first** (PostgreSQL + REST API)
2. **Local-first with SQLite** (via sql.js or better-sqlite3)
3. **Local-first with IndexedDB** (browser-native)
4. **Hybrid with PouchDB/CouchDB**

## Decision

Use **IndexedDB** via **Dexie.js** as the primary storage layer.

Storage format:

- Documents stored as `.papia.json` bundles containing:
  - Source text (English Markdown)
  - Target text (Kriolu Markdown)
  - Segment alignments
  - Annotations and comments
  - Local glossary overrides

## Consequences

### Positive

- Works offline by default (no server required for MVP)
- Data stays on user's device (privacy)
- Dexie provides a clean Promise-based API
- Easy export/import via JSON files
- No backend infrastructure needed for MVP

### Negative

- No built-in sync (must implement manually or add later)
- Browser storage limits (generally 50-100MB, but sufficient for text)
- Data not automatically backed up

### Neutral

- Future sync could use CRDTs (Yjs, Automerge) or a sync service
- Export to `.papia.json` provides manual backup/sharing
- Later phases may add optional cloud sync
