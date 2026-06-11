import { test, expect } from "@playwright/test";

/**
 * Embeddable-contract gate for `@papia/skrebe-editor`, driven through the
 * developer-guide playground controls. Covers what jsdom unit tests cannot:
 * real CodeMirror behaviour, real CSS from styles.css, and the package exports
 * map resolving in a browser.
 */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("FR-009: a bare consumer renders a styled editor from styles.css alone", async ({
  page,
}) => {
  await expect(page.locator(".skrebe-editor")).toBeVisible();
  const hasScopedRule = await page.evaluate(() =>
    [...document.styleSheets].some((sheet) => {
      try {
        return [...(sheet.cssRules ?? [])].some((r) =>
          r.cssText.includes(".skrebe-editor")
        );
      } catch {
        return false;
      }
    })
  );
  expect(hasScopedRule).toBe(true);
});

test("FR-002: typing in the target pane flows through onBundleChange", async ({
  page,
}) => {
  await expect(page.getByTestId("change-count")).toHaveText("0");
  await page.locator(".cm-content").last().click();
  await page.keyboard.type(" XYZ");
  await expect(page.getByTestId("change-count")).not.toHaveText("0");
  await expect(page.getByTestId("target-readout")).toContainText("XYZ");
});

test("FR-004: unchecking panel flags narrows the surface", async ({ page }) => {
  // The aside element holds all the side panels; scope text checks to it.
  const aside = page.locator("aside");
  await expect(
    aside.getByText("Glossary", { exact: false }).first()
  ).toBeVisible();
  await page.getByTestId("ctl-flag-glossary").uncheck();
  await page.getByTestId("ctl-flag-reviewLog").uncheck();
  await page.getByTestId("ctl-flag-versionHistory").uncheck();
  // After unchecking, the aside is still present (lint flag still on) but the
  // removed panels' headings must be gone from the sidebar.
  await expect(aside.getByText("Glossary", { exact: false })).toHaveCount(0);
  await expect(aside.getByText("Review Log", { exact: false })).toHaveCount(0);
  await expect(aside.getByText("History", { exact: false })).toHaveCount(0);
  // lint stays → Issues panel remains
  await expect(
    aside.getByText("Issues", { exact: false }).first()
  ).toBeVisible();
});

test("sidebar: turning every feature flag off removes the side panel entirely", async ({
  page,
}) => {
  for (const key of [
    "lint",
    "glossary",
    "segments",
    "reviewLog",
    "versionHistory",
    "ai",
  ]) {
    await page.getByTestId(`ctl-flag-${key}`).uncheck();
  }
  await expect(page.locator("aside")).toHaveCount(0);
});

test("FR-006: the AI affordance is presence-driven by the translate adapter", async ({
  page,
}) => {
  await expect(page.getByLabel("AI Draft")).toBeVisible();
  await page.getByTestId("ctl-ai-adapter").uncheck();
  await expect(page.getByLabel("AI Draft")).toHaveCount(0);
});

test("mode: monolingual renders a single pane with no divider", async ({
  page,
}) => {
  await expect(page.locator(".cm-content")).toHaveCount(2); // bilingual default
  await page.getByTestId("ctl-mode").selectOption("monolingual");
  await expect(page.locator(".cm-content")).toHaveCount(1);
  await expect(page.locator('[role="separator"]')).toHaveCount(0);
});

test("theme: dark wraps the editor in a .dark scope", async ({ page }) => {
  await page.getByTestId("ctl-theme").selectOption("dark");
  await expect(page.getByTestId("editor-host")).toHaveClass(/dark/);
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("FR-003: the imperative ref captures and restores view state", async ({
  page,
}) => {
  await page.locator(".cm-content").last().click();
  await page.getByTestId("capture-viewstate").click();
  await expect(page.getByTestId("viewstate-readout")).toContainText("target");
  await page.getByTestId("restore-viewstate").click();
  await expect(page.locator(".cm-editor").first()).toBeVisible();
});

test("snippet: the live code block tracks the controls", async ({ page }) => {
  // Full surface → no explicit features prop.
  await expect(page.getByTestId("code-snippet")).not.toContainText(
    "features={{"
  );
  await page.getByTestId("ctl-flag-glossary").uncheck();
  await expect(page.getByTestId("code-snippet")).toContainText("features={{");
  await expect(page.getByTestId("code-snippet")).toContainText(
    "glossary: false"
  );
  await expect(page.getByTestId("copy-snippet")).toBeVisible();
});

test("lint: the real text-core linter flags the forbidden ALUPEC diacritics", async ({
  page,
}) => {
  await expect(
    page.locator(".cm-lint-error, .cm-lint-warning, .cm-lint-info").first()
  ).toBeVisible();
});
