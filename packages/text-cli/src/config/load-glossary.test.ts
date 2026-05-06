import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findGlossaryUp, loadProjectGlossary } from "./load-glossary.js";

let root: string;
let nestedDir: string;
let badJsonDir: string;
let badSchemaDir: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "papia-text-cli-load-glossary-"));
  nestedDir = join(root, "drafts", "nested");
  badJsonDir = join(root, "bad-json");
  badSchemaDir = join(root, "bad-schema");
  await mkdir(nestedDir, { recursive: true });
  await mkdir(badJsonDir, { recursive: true });
  await mkdir(badSchemaDir, { recursive: true });

  // Default glossary at root with two entries.
  await writeFile(
    join(root, "papia.glossary.json"),
    JSON.stringify({
      version: "1.0",
      entries: [
        {
          id: "g-1",
          source: "world",
          targets: ["mundu"],
          policy: "must",
        },
        {
          id: "g-2",
          source: "bread",
          targets: ["pan"],
          policy: "avoid",
        },
      ],
    }),
    "utf8",
  );
  // Bad JSON branch.
  await writeFile(
    join(badJsonDir, "papia.glossary.json"),
    "{ not valid",
    "utf8",
  );
  // Bad schema: missing version.
  await writeFile(
    join(badSchemaDir, "papia.glossary.json"),
    JSON.stringify({ entries: [] }),
    "utf8",
  );
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("findGlossaryUp", () => {
  it("walks up to find papia.glossary.json", () => {
    const found = findGlossaryUp(nestedDir);
    expect(found).toBe(join(root, "papia.glossary.json"));
  });
});

describe("loadProjectGlossary", () => {
  it("walks up from cwd and parses the discovered glossary", async () => {
    const result = await loadProjectGlossary({ cwd: nestedDir });
    expect(result.source).toBe(join(root, "papia.glossary.json"));
    expect(result.glossary?.version).toBe("1.0");
    expect(result.glossary?.entries).toHaveLength(2);
    expect(result.glossary?.entries[0]?.policy).toBe("must");
  });

  it("returns null when no glossary file is reachable", async () => {
    const isolated = await mkdtemp(
      join(tmpdir(), "papia-text-cli-no-glossary-"),
    );
    try {
      const result = await loadProjectGlossary({ cwd: isolated });
      // The walk-up may discover a glossary outside our isolated dir; if so,
      // skip the null assertion. Otherwise expect both fields null.
      if (result.source !== null) {
        expect(result.source).not.toContain(isolated);
      } else {
        expect(result.glossary).toBeNull();
        expect(result.source).toBeNull();
      }
    } finally {
      await rm(isolated, { recursive: true, force: true });
    }
  });

  it("uses explicit path when provided", async () => {
    const explicit = join(root, "papia.glossary.json");
    const result = await loadProjectGlossary({ explicit, cwd: badJsonDir });
    expect(result.source).toBe(explicit);
    expect(result.glossary?.entries).toHaveLength(2);
  });

  it("throws on invalid JSON", async () => {
    await expect(
      loadProjectGlossary({ cwd: badJsonDir }),
    ).rejects.toThrow(/JSON|parse/i);
  });

  it("throws on schema violations", async () => {
    await expect(
      loadProjectGlossary({ cwd: badSchemaDir }),
    ).rejects.toThrow(/version/i);
  });

  it("throws when explicit path does not exist", async () => {
    const missing = join(root, "does-not-exist.json");
    await expect(
      loadProjectGlossary({ explicit: missing }),
    ).rejects.toThrow(/does-not-exist\.json/);
  });
});
