/**
 * useEffectiveGlossary — four-layer merged glossary view (spec-043 T-16).
 *
 * Merges, in increasing precedence:
 *
 *   1. Installed marketplace presets (ordered by `presetPriorityOrder` if set,
 *      otherwise by `installedAt` asc so the newest install wins on conflict).
 *   2. Global glossary (device-wide user-curated entries).
 *   3. Per-bundle glossary (document-local overrides).
 *
 * A single `useLiveQuery` watches all three Dexie tables plus the priority-order
 * key/value row, so any change to any layer triggers exactly one re-run. Each
 * returned entry carries `_origin` metadata for UI attribution; the field is
 * transient and stripped before `.papia.json` export.
 *
 * Note on precedence: `Map.set` overwrites previous values for the same key,
 * so iteration order is reversed relative to "priority" — the layer iterated
 * LAST wins. The merge function below orders presets so the user's highest-
 * priority preset is iterated last among presets, then global wins over any
 * preset, then bundle wins over global.
 */

"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db";
import { settingsService } from "@/services/settingsService";
import type { GlossaryEntry, InstalledPreset } from "@papia/text-core";

/**
 * Discriminated union describing where a merged entry came from. The
 * `_origin` field is namespaced with an underscore to signal "not part of
 * the wire format" — exporters MUST strip it before writing `.papia.json`.
 *
 * For preset entries we carry `installedVersion` + `installedAt` so the
 * GlossaryPanel tooltip (T-17) can show full attribution without a second
 * lookup via `useInstalledPresets`.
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
 *   conflict (last-installed-wins, FR-008 default).
 *
 * - With priority set: presets NOT in the list iterate first (oldest install
 *   first among unlisted), then listed presets in REVERSED priority order
 *   (priorityOrder[0] is iterated last → its entries overwrite all others →
 *   it wins, matching FR-008b "explicit override takes precedence").
 *
 * Unlisted-before-listed guarantees any explicit-priority preset beats any
 * unlisted one, which matches the T-18 acceptance criterion "a preset not in
 * `presetPriorityOrder` ends up lower priority than any preset in the list".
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
 * Pure 4-layer merge. Exported for unit testing — the hook below is just a
 * `useLiveQuery` over this plus the relevant Dexie tables.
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

/**
 * Hook returning the four-layer merged glossary.
 *
 * @param bundleGlossary - Per-bundle glossary entries from the loaded DocumentBundle
 * @returns Merged entries with `_origin` metadata, or empty array while loading
 */
export function useEffectiveGlossary(
  bundleGlossary: GlossaryEntry[] | undefined
): EffectiveGlossaryEntry[] {
  const result = useLiveQuery(async () => {
    const [installedPresets, globalEntries, priorityOrder] = await Promise.all([
      db.installedPresets.toArray(),
      db.globalGlossary.toArray(),
      settingsService.getPresetPriorityOrder(),
    ]);
    return mergeGlossaries(
      installedPresets,
      priorityOrder,
      globalEntries,
      bundleGlossary ?? []
    );
  }, [bundleGlossary]);

  return result ?? [];
}
