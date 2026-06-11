import { describe, expect, it, vi } from "vitest";
import {
  PAPIA_CONFIG_VERSION,
  PAPIA_GLOSSARY_VERSION,
  PAPIA_TM_VERSION,
} from "@papia/text-core";
import { loadProjectConfig } from "./project-config";
import type { StorageAdapter } from "./adapter";

/**
 * Build a stub adapter whose `readFile()` returns whatever the lookup map says.
 * `null` → throw a NotFoundError DOMException (mirrors the real fs-adapter).
 * String → return verbatim.
 */
function makeAdapter(
  files: Record<string, string | null>
): Pick<StorageAdapter, "readFile"> {
  return {
    readFile: vi.fn(async (path: string) => {
      const v = files[path];
      if (v === undefined || v === null) {
        const err = new DOMException(
          `File not found: ${path}`,
          "NotFoundError"
        );
        throw err;
      }
      return v;
    }),
  };
}

describe("loadProjectConfig", () => {
  it("returns three null fields when no project files exist", async () => {
    const adapter = makeAdapter({});
    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );

    expect(result.config).toBeNull();
    expect(result.glossary).toBeNull();
    expect(result.tm).toBeNull();
  });

  it("loads all three files when present", async () => {
    const adapter = makeAdapter({
      "papia.config.json": JSON.stringify({
        version: PAPIA_CONFIG_VERSION,
        aiProvider: "google",
      }),
      "papia.glossary.json": JSON.stringify({
        version: PAPIA_GLOSSARY_VERSION,
        entries: [
          {
            id: "school",
            source: "school",
            targets: ["skola"],
            policy: "must",
          },
        ],
      }),
      "papia.tm.json": JSON.stringify({
        version: PAPIA_TM_VERSION,
        entries: [{ source: "Hello", target: "Olá" }],
      }),
    });

    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );

    expect(result.config?.version).toBe(PAPIA_CONFIG_VERSION);
    expect(result.glossary?.entries).toHaveLength(1);
    expect(result.tm?.entries).toHaveLength(1);
  });

  it("loads mixed presence — only glossary present", async () => {
    const adapter = makeAdapter({
      "papia.glossary.json": JSON.stringify({
        version: PAPIA_GLOSSARY_VERSION,
        entries: [],
      }),
    });

    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );

    expect(result.config).toBeNull();
    expect(result.glossary).not.toBeNull();
    expect(result.tm).toBeNull();
  });

  it("loads mixed presence — only TM present", async () => {
    const adapter = makeAdapter({
      "papia.tm.json": JSON.stringify({
        version: PAPIA_TM_VERSION,
        entries: [{ source: "x", target: "y" }],
      }),
    });

    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );

    expect(result.config).toBeNull();
    expect(result.glossary).toBeNull();
    expect(result.tm?.entries).toHaveLength(1);
  });

  it("throws on invalid JSON in glossary file", async () => {
    const adapter = makeAdapter({
      "papia.glossary.json": "{ broken json",
    });

    await expect(
      loadProjectConfig(adapter as unknown as StorageAdapter)
    ).rejects.toThrow(/papia\.glossary\.json/);
  });

  it("throws on schema-invalid TM file", async () => {
    const adapter = makeAdapter({
      "papia.tm.json": JSON.stringify({
        version: PAPIA_TM_VERSION,
        entries: [{ source: "", target: "y" }], // empty source rejected
      }),
    });

    await expect(
      loadProjectConfig(adapter as unknown as StorageAdapter)
    ).rejects.toThrow(/papia\.tm\.json/);
  });

  it("throws on schema-invalid glossary (mentions filename)", async () => {
    const adapter = makeAdapter({
      "papia.glossary.json": JSON.stringify({
        version: PAPIA_GLOSSARY_VERSION,
        entries: [
          {
            id: "x",
            source: "x",
            targets: ["x"],
            policy: "preferred", // unknown policy
          },
        ],
      }),
    });

    await expect(
      loadProjectConfig(adapter as unknown as StorageAdapter)
    ).rejects.toThrow(/papia\.glossary\.json/);
  });

  it("throws on schema-invalid config (mentions filename)", async () => {
    const adapter = makeAdapter({
      "papia.config.json": JSON.stringify({ version: 99 }),
    });

    await expect(
      loadProjectConfig(adapter as unknown as StorageAdapter)
    ).rejects.toThrow(/papia\.config\.json/);
  });

  it("re-throws non-NotFound errors", async () => {
    const adapter: Pick<StorageAdapter, "readFile"> = {
      readFile: vi.fn(async () => {
        throw new DOMException("denied", "NotAllowedError");
      }),
    };

    await expect(
      loadProjectConfig(adapter as unknown as StorageAdapter)
    ).rejects.toThrow(/denied/);
  });

  it("calls readFile exactly once per project file", async () => {
    const adapter = makeAdapter({});
    await loadProjectConfig(adapter as unknown as StorageAdapter);

    // 4 reads: config + glossary + tm + vocabulary (ADR-0025).
    expect(adapter.readFile).toHaveBeenCalledTimes(4);
    expect(adapter.readFile).toHaveBeenCalledWith("papia.config.json");
    expect(adapter.readFile).toHaveBeenCalledWith("papia.glossary.json");
    expect(adapter.readFile).toHaveBeenCalledWith("papia.tm.json");
    expect(adapter.readFile).toHaveBeenCalledWith("papia.vocabulary.txt");
  });

  it("parses papia.vocabulary.txt into UserWordEntry[] when present", async () => {
    const adapter = makeAdapter({
      "papia.vocabulary.txt": "# header\nMicroPython\nVSCode\n",
    });

    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );

    expect(result.userWords).not.toBeNull();
    expect(result.userWords?.map((e) => e.word)).toEqual([
      "MicroPython",
      "VSCode",
    ]);
    expect(result.userWords?.every((e) => e.source === "imported")).toBe(true);
  });

  it("returns userWords: null when the vocabulary file is absent", async () => {
    const adapter = makeAdapter({});
    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );
    expect(result.userWords).toBeNull();
  });

  it("strips inline trailing # comments from vocabulary word lines", async () => {
    const adapter = makeAdapter({
      "papia.vocabulary.txt":
        "MicroPython  # Python on microcontrollers\nVSCode\n",
    });
    const result = await loadProjectConfig(
      adapter as unknown as StorageAdapter
    );
    expect(result.userWords?.map((e) => e.word)).toEqual([
      "MicroPython",
      "VSCode",
    ]);
  });
});
