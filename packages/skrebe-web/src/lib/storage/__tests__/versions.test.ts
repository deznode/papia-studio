import { describe, it, expect } from "vitest";
import type { DocumentBundle } from "@papia/text-core";
import { createVersion, restoreVersion } from "../versions";

function bilingualBundle(): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: "b-bilingual",
      title: "Bilingual",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
    },
    source: { text: "Hello world" },
    target: { text: "Ola mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
  };
}

function targetOnlyBundle(): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: "b-target-only",
      title: "Target only",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      targetLanguage: "kea",
    },
    target: { text: "Bom dia" },
    reviewLog: [],
    versions: [],
    glossary: [],
  };
}

function sourceOnlyBundle(): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: "b-source-only",
      title: "Source only",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      sourceLanguage: "en",
    },
    source: { text: "Good morning" },
    reviewLog: [],
    versions: [],
    glossary: [],
  };
}

describe("restoreVersion (single-pane preservation)", () => {
  it("preserves target-only mode through createVersion → restoreVersion", () => {
    const initial = targetOnlyBundle();
    const withSnapshot = createVersion(initial, "snap-1");
    const versionId = withSnapshot.versions[0]!.id;

    const restored = restoreVersion(withSnapshot, versionId);

    expect(restored).not.toBeNull();
    expect(restored!.source).toBeUndefined();
    expect(restored!.target?.text).toBe("Bom dia");
  });

  it("preserves source-only mode through createVersion → restoreVersion", () => {
    const initial = sourceOnlyBundle();
    const withSnapshot = createVersion(initial, "snap-1");
    const versionId = withSnapshot.versions[0]!.id;

    const restored = restoreVersion(withSnapshot, versionId);

    expect(restored).not.toBeNull();
    expect(restored!.target).toBeUndefined();
    expect(restored!.source?.text).toBe("Good morning");
  });

  it("preserves bilingual mode through createVersion → restoreVersion", () => {
    const initial = bilingualBundle();
    const withSnapshot = createVersion(initial, "snap-1");
    const versionId = withSnapshot.versions[0]!.id;

    const restored = restoreVersion(withSnapshot, versionId);

    expect(restored).not.toBeNull();
    expect(restored!.source?.text).toBe("Hello world");
    expect(restored!.target?.text).toBe("Ola mundu");
  });

  it("restores actual content for a bilingual bundle whose live state has diverged from the snapshot", () => {
    const initial = bilingualBundle();
    const withSnapshot = createVersion(initial, "snap-1");
    const versionId = withSnapshot.versions[0]!.id;

    const edited: DocumentBundle = {
      ...withSnapshot,
      source: { text: "Edited source" },
      target: { text: "Edited target" },
    };

    const restored = restoreVersion(edited, versionId);

    expect(restored).not.toBeNull();
    expect(restored!.source?.text).toBe("Hello world");
    expect(restored!.target?.text).toBe("Ola mundu");
  });

  it("returns null when versionId is unknown", () => {
    const bundle = bilingualBundle();
    expect(restoreVersion(bundle, "does-not-exist")).toBeNull();
  });
});
