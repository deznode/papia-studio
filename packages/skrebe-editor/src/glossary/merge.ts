/**
 * Pure glossary merge — relocated from skrebe-web's `useEffectiveGlossary.ts`
 * (spec 051, FR-005 / Q3). These functions carry the *logic* of the four-layer
 * merge; the live `useEffectiveGlossary` hook (Dexie-bound via `useLiveQuery`)
 * stays in skrebe-web and feeds the resolved array to the editor as a prop.
 *
 * This module pulls in NO IndexedDB bindings, no reactive-query hook, and no
 * host settings service — only types from `@papia/text-core`. That
 * is what lets it travel into a backend-agnostic package and lets v0.2
 * self-contained mode resolve glossary layers through an injected resolver and
 * call the same merge.
 *
 * Merges, in increasing precedence:
 *   1. Installed marketplace presets (ordered by `presetPriorityOrder` if set,
 *      otherwise by `installedAt` asc so the newest install wins on conflict).
 *   2. Global glossary (device-wide user-curated entries).
 *   3. Per-bundle glossary (document-local overrides).
 *
 * Precedence works via `Map.set` overwrite: the layer iterated LAST wins, so
 * `orderPresets` arranges presets such that the highest-priority preset is
 * iterated last among presets, then global beats any preset, then bundle beats
 * global.
 */

import type { GlossaryEntry, InstalledPreset } from "@papia/text-core";

/**
 * Discriminated union describing where a merged entry came from. The `_origin`
 * field is namespaced with an underscore to signal "not part of the wire
 * format" — exporters MUST strip it before writing `.papia.json`.
 *
 * For preset entries we carry `installedVersion` + `installedAt` so the
 * GlossaryPanel tooltip can show full attribution without a second lookup.
 */
export type EntryOrigin =
  | {
      kind: "preset";
      presetId: string;
      presetName: string;
      installedVersion: string;
      installedAt: number;
    }
  | { kind: "global" }
  | { kind: "bundle" }
  // Spec 049: consumed by cross-ref selectors only (CollectionHit ↔ EntryOrigin).
  // Not produced by mergeGlossaries — the dictionary side is NEVER merged into
  // the effective glossary (ADR-0014 normative-vs-descriptive boundary).
  | {
      kind: "collection";
      collectionId: string;
      collectionName: string;
      entryUid: string;
    };

export type EffectiveGlossaryEntry = GlossaryEntry & {
  _origin: EntryOrigin;
};

/**
 * Returns installed presets in iteration order for the merge:
 *
 * - With no priority set: oldest-installed first → newest install wins on
 *   conflict (last-installed-wins default).
 *
 * - With priority set: presets NOT in the list iterate first (oldest install
 *   first among unlisted), then listed presets in REVERSED priority order
 *   (priorityOrder[0] is iterated last → its entries overwrite all others →
 *   it wins, matching "explicit override takes precedence").
 *
 * Unlisted-before-listed guarantees any explicit-priority preset beats any
 * unlisted one.
 *
 * Exported for unit testing.
 */
export function orderPresets(
  installed: InstalledPreset[],
  priorityOrder: string[]
): InstalledPreset[] {
  if (priorityOrder.length === 0) {
    return [...installed].sort((a, b) => a.installedAt - b.installedAt);
  }

  const listedSet = new Set(priorityOrder);
  const listed: InstalledPreset[] = [];
  const unlisted: InstalledPreset[] = [];
  for (const p of installed) {
    (listedSet.has(p.id) ? listed : unlisted).push(p);
  }

  unlisted.sort((a, b) => a.installedAt - b.installedAt);
  listed.sort(
    (a, b) => priorityOrder.indexOf(b.id) - priorityOrder.indexOf(a.id)
  );

  return [...unlisted, ...listed];
}

/**
 * Pure 3-layer merge (presets → global → bundle). Exported for unit testing
 * and for v0.2 self-contained glossary resolution.
 */
export function mergeGlossaries(
  installedPresets: InstalledPreset[],
  priorityOrder: string[],
  globalEntries: GlossaryEntry[],
  bundleEntries: GlossaryEntry[]
): EffectiveGlossaryEntry[] {
  const merged = new Map<string, EffectiveGlossaryEntry>();

  for (const preset of orderPresets(installedPresets, priorityOrder)) {
    const origin: EntryOrigin = {
      kind: "preset",
      presetId: preset.id,
      presetName: preset.manifest.name,
      installedVersion: preset.installedVersion,
      installedAt: preset.installedAt,
    };
    for (const entry of preset.entries) {
      merged.set(entry.source.toLowerCase(), { ...entry, _origin: origin });
    }
  }

  for (const entry of globalEntries) {
    merged.set(entry.source.toLowerCase(), {
      ...entry,
      _origin: { kind: "global" },
    });
  }

  for (const entry of bundleEntries) {
    merged.set(entry.source.toLowerCase(), {
      ...entry,
      _origin: { kind: "bundle" },
    });
  }

  return Array.from(merged.values());
}
