import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { translateToKriolu } from "./translationService";
import * as apiKeyStore from "@/lib/api-key-store";

const mockFetch = vi.fn();

describe("translateToKriolu", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
    vi.spyOn(apiKeyStore, "buildRequestHeaders").mockReturnValue({
      "Content-Type": "application/json",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns empty translation for empty text without fetching", async () => {
    const result = await translateToKriolu("");
    expect(result).toEqual({ translation: "", provider: "none" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns empty translation for whitespace-only text without fetching", async () => {
    const result = await translateToKriolu("   ");
    expect(result).toEqual({ translation: "", provider: "none" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns parsed translation on success", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    const result = await translateToKriolu("Hello", "Sotavento");
    expect(result.translation).toBe("Ola");
    expect(result.provider).toBe("google");
  });

  it("sends correct request body", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello", "Barlavento");

    expect(mockFetch).toHaveBeenCalledWith("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Hello", variant: "Barlavento" }),
    });
  });

  it("includes glossary in request body when provided", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    const glossary = [
      { source: "hello", targets: ["ola"], policy: "must" as const },
    ];
    await translateToKriolu("Hello", "Sotavento", { glossary });

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    expect(body.glossary).toEqual(glossary);
  });

  it("includes userWords in request body when provided", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    const userWords = [{ word: "txuba" }];
    await translateToKriolu("Hello", "Sotavento", { userWords });

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    expect(body.userWords).toEqual(userWords);
  });

  it("omits glossary/userWords from body when empty", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello", "Sotavento", {
      glossary: [],
      userWords: [],
    });

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    expect(body.glossary).toBeUndefined();
    expect(body.userWords).toBeUndefined();
  });

  // ---- spec-049 T-15: dictionary translation-context field ----

  it("includes dictionary in request body when non-empty (FR-005/006)", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    const dictionary = [
      {
        collection: "Fogo fieldwork",
        entries: [{ headword: "txuba", pos: "noun" as const, english: "rain" }],
      },
      {
        collection: "Brava fieldwork",
        entries: [{ headword: "djuda", pos: "verb" as const, english: "help" }],
      },
    ];
    await translateToKriolu("Hello", "Sotavento", { dictionary });

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    expect(body.dictionary).toEqual(dictionary);
  });

  it("omits dictionary from body when empty array (prompt-cache invariance)", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello", "Sotavento", { dictionary: [] });

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    // Must NOT appear at all — sending `dictionary: []` would still be a
    // serialized JSON key change vs. the no-dictionary baseline.
    expect("dictionary" in body).toBe(false);
  });

  it("omits dictionary from body when omitted from options", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello", "Sotavento", {});

    const call = mockFetch.mock.calls[0]!;
    const body = JSON.parse(call[1]!.body);
    expect("dictionary" in body).toBe(false);
  });

  it("extracts rate-limit headers when present", async () => {
    const headers = new Headers({
      "X-RateLimit-Remaining": "42",
      "X-RateLimit-Limit": "50",
      "X-RateLimit-Reset": "1700000000",
    });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers,
    });

    const result = await translateToKriolu("Hello");
    expect(result.rateLimit).toEqual({
      remaining: 42,
      limit: 50,
      resetAt: 1700000000,
    });
  });

  it("returns undefined rateLimit when headers are absent", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    const result = await translateToKriolu("Hello");
    expect(result.rateLimit).toBeUndefined();
  });

  it("throws error with server message on non-200 response", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: "Rate limited" }),
    });

    await expect(translateToKriolu("Hello")).rejects.toThrow("Rate limited");
  });

  it("throws error with fallback message when server provides no error", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({}),
    });

    await expect(translateToKriolu("Hello")).rejects.toThrow(
      "Translation failed"
    );
  });

  it("throws on network error", async () => {
    mockFetch.mockRejectedValue(new Error("Network error"));

    await expect(translateToKriolu("Hello")).rejects.toThrow("Network error");
  });

  it("sends x-user-api-key header when BYOK key is present", async () => {
    vi.mocked(apiKeyStore.buildRequestHeaders).mockReturnValue({
      "Content-Type": "application/json",
      "x-user-api-key": "AIza-user-key",
    });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello");

    expect(mockFetch).toHaveBeenCalledWith("/api/translate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-api-key": "AIza-user-key",
      },
      body: JSON.stringify({ text: "Hello", variant: "Sotavento" }),
    });
  });

  it("does not send x-user-api-key header when no BYOK key", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: "Ola", provider: "google" }),
      headers: new Headers(),
    });

    await translateToKriolu("Hello");

    expect(mockFetch).toHaveBeenCalledWith("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Hello", variant: "Sotavento" }),
    });
  });
});
