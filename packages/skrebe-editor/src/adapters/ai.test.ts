/**
 * AI adapter tests (spec 051, T-05 / FR-006).
 *
 * Covers: glossary normalization to `GlossaryContext`, translation unwrapping,
 * suggestion mapping to `SuggestionCandidate[]` (source "ai"), confidence
 * passthrough, and abort-signal forwarding.
 */

import { describe, it, expect, vi } from "vitest";
import type { GlossaryEntry } from "@papia/text-core";
import {
  createTranslateAdapter,
  createSuggestAdapter,
  type TranslateTransport,
  type SuggestTransport,
} from "./ai";

const glossary: GlossaryEntry[] = [
  {
    id: "g1",
    source: "hello",
    targets: ["olá"],
    policy: "must",
    context: "greeting",
  },
];

describe("createTranslateAdapter", () => {
  it("unwraps the transport's translation string", async () => {
    const transport: TranslateTransport = async () => ({ translation: "olá" });
    const adapter = createTranslateAdapter(transport);
    await expect(adapter("hello", { variant: "Sotavento" })).resolves.toBe(
      "olá"
    );
  });

  it("normalizes GlossaryEntry[] to lightweight GlossaryContext[]", async () => {
    const transport = vi.fn<TranslateTransport>(async () => ({
      translation: "x",
    }));
    const adapter = createTranslateAdapter(transport);
    await adapter("hello", { variant: "Sotavento", glossary });

    expect(transport).toHaveBeenCalledTimes(1);
    const req = transport.mock.calls[0]![0];
    expect(req.text).toBe("hello");
    expect(req.variant).toBe("Sotavento");
    // toGlossaryContext strips id/notes, keeps source/targets/policy/context.
    expect(req.glossary).toEqual([
      {
        source: "hello",
        targets: ["olá"],
        policy: "must",
        context: "greeting",
      },
    ]);
  });

  it("passes an empty glossary array when none provided", async () => {
    const transport = vi.fn<TranslateTransport>(async () => ({
      translation: "x",
    }));
    await createTranslateAdapter(transport)("hi", { variant: "Barlavento" });
    expect(transport.mock.calls[0]![0].glossary).toEqual([]);
  });

  it("forwards the abort signal to the transport", async () => {
    const controller = new AbortController();
    const transport = vi.fn<TranslateTransport>(async () => ({
      translation: "x",
    }));
    await createTranslateAdapter(transport)("hi", {
      variant: "Sotavento",
      signal: controller.signal,
    });
    expect(transport.mock.calls[0]![0].signal).toBe(controller.signal);
  });

  it("propagates a transport rejection (e.g. aborted request)", async () => {
    const transport: TranslateTransport = async () => {
      throw new DOMException("Aborted", "AbortError");
    };
    await expect(
      createTranslateAdapter(transport)("hi", { variant: "Sotavento" })
    ).rejects.toThrow("Aborted");
  });
});

describe("createSuggestAdapter", () => {
  it("maps raw candidates to SuggestionCandidate[] tagged source 'ai'", async () => {
    const transport: SuggestTransport = async () => [
      { text: "olá", confidence: 0.9, rationale: "common greeting" },
      { text: "oi" },
    ];
    const adapter = createSuggestAdapter(transport);
    const result = await adapter("hello", { variant: "Sotavento" });

    expect(result).toEqual([
      { text: "olá", source: "ai", confidence: 0.9 },
      { text: "oi", source: "ai" },
    ]);
  });

  it("omits confidence when the raw candidate has none", async () => {
    const transport: SuggestTransport = async () => [{ text: "oi" }];
    const [candidate] = await createSuggestAdapter(transport)("hello", {
      variant: "Sotavento",
    });
    expect(candidate).not.toHaveProperty("confidence");
  });

  it("normalizes the glossary and forwards the signal", async () => {
    const controller = new AbortController();
    const transport = vi.fn<SuggestTransport>(async () => []);
    await createSuggestAdapter(transport)("hello", {
      variant: "Sotavento",
      glossary,
      signal: controller.signal,
    });

    const req = transport.mock.calls[0]![0];
    expect(req.glossary).toEqual([
      {
        source: "hello",
        targets: ["olá"],
        policy: "must",
        context: "greeting",
      },
    ]);
    expect(req.signal).toBe(controller.signal);
  });

  it("returns an empty array when the transport yields none", async () => {
    const transport: SuggestTransport = async () => [];
    await expect(
      createSuggestAdapter(transport)("hello", { variant: "Sotavento" })
    ).resolves.toEqual([]);
  });
});
