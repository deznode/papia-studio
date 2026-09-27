// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearActiveFile, getActiveFile, setActiveFile } from "./active-file";

describe("active-file", () => {
  beforeEach(() => {
    // Use a non-empty basename so non-getActiveFile tests (which mutate the
    // URL via setActiveFile/clearActiveFile, leaving the pathname intact)
    // continue to pass through parseSkrebeEditorUrl without throwing.
    window.history.replaceState(null, "", "/editor/scratch");
  });

  describe("getActiveFile", () => {
    it("returns null when no ?file= param", () => {
      expect(getActiveFile()).toBeNull();
    });

    it("returns the file path when ?file= is present", () => {
      window.history.replaceState(
        null,
        "",
        "/editor/lesson-01?file=drafts/lesson-01.md"
      );
      expect(getActiveFile()).toBe("drafts/lesson-01.md");
    });

    it("returns null when ?file= is empty", () => {
      window.history.replaceState(null, "", "/editor/cheatsheet?file=");
      expect(getActiveFile()).toBeNull();
    });

    it("trims whitespace", () => {
      window.history.replaceState(null, "", "/editor/a?file=%20%20a.md%20");
      expect(getActiveFile()).toBe("a.md");
    });

    it("decodes special characters", () => {
      window.history.replaceState(
        null,
        "",
        "/editor/My%20File?file=drafts%2FMy%20File.md"
      );
      expect(getActiveFile()).toBe("drafts/My File.md");
    });

    it("returns null when on a non-editor route (e.g. /settings)", () => {
      window.history.replaceState(null, "", "/settings?file=stuck.md");
      expect(getActiveFile()).toBeNull();
    });

    // Spec 070: the locale-aware router keeps `/kea` on every editor push, so
    // a Kriolu reader's editor URL is always prefixed.
    describe("under a locale prefix", () => {
      it("reads ?file= from a /kea editor URL", () => {
        window.history.replaceState(
          null,
          "",
          "/kea/editor/lesson-01?file=drafts%2Flesson-01.md"
        );
        expect(getActiveFile()).toBe("drafts/lesson-01.md");
      });

      it("returns null on a /kea editor URL with no ?file=", () => {
        window.history.replaceState(null, "", "/kea/editor/scratch");
        expect(getActiveFile()).toBeNull();
      });

      it("returns null on a /kea non-editor route", () => {
        window.history.replaceState(null, "", "/kea/settings?file=stuck.md");
        expect(getActiveFile()).toBeNull();
      });

      it("does not strip a segment that is not a locale", () => {
        window.history.replaceState(null, "", "/xx/editor/a?file=a.md");
        expect(getActiveFile()).toBeNull();
      });

      it("round-trips setActiveFile and keeps the prefix", () => {
        window.history.replaceState(null, "", "/kea/editor/scratch");
        setActiveFile("drafts/a.md");

        expect(window.location.pathname).toBe("/kea/editor/scratch");
        expect(getActiveFile()).toBe("drafts/a.md");
      });
    });
  });

  describe("setActiveFile", () => {
    it("adds ?file= when none was set", () => {
      setActiveFile("drafts/lesson-01.md");

      expect(window.location.search).toContain("file=drafts");
      expect(getActiveFile()).toBe("drafts/lesson-01.md");
    });

    it("overwrites an existing ?file=", () => {
      setActiveFile("first.md");
      setActiveFile("second.md");

      expect(getActiveFile()).toBe("second.md");
    });

    it("preserves other query params", () => {
      window.history.replaceState(null, "", "/editor/scratch?keep=1");
      setActiveFile("a.md");

      expect(window.location.search).toContain("keep=1");
      expect(getActiveFile()).toBe("a.md");
    });

    it("uses replaceState (no history entry pushed)", () => {
      const initialLength = window.history.length;
      setActiveFile("a.md");
      setActiveFile("b.md");
      setActiveFile("c.md");

      expect(window.history.length).toBe(initialLength);
    });

    it("encodes paths with spaces and slashes", () => {
      setActiveFile("drafts/My File.md");

      expect(window.location.search).toContain("My+File.md");
      expect(getActiveFile()).toBe("drafts/My File.md");
    });
  });

  describe("clearActiveFile", () => {
    it("removes the ?file= param", () => {
      setActiveFile("a.md");
      clearActiveFile();

      expect(getActiveFile()).toBeNull();
      expect(window.location.search).not.toContain("file=");
    });

    it("preserves other query params", () => {
      window.history.replaceState(null, "", "/editor/scratch?keep=1&file=a.md");
      clearActiveFile();

      expect(window.location.search).toContain("keep=1");
      expect(getActiveFile()).toBeNull();
    });

    it("is a no-op when ?file= is absent", () => {
      const initialUrl = window.location.href;
      clearActiveFile();

      expect(window.location.href).toBe(initialUrl);
    });
  });
});
