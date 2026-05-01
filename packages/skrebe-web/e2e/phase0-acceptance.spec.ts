import { test, expect } from "@playwright/test";

/**
 * Phase 0 Acceptance Criteria Tests for Skrebe Web App
 *
 * These tests verify the core functionality of the Skrebe editor:
 * - F1: Create new document, land in editor with split view
 * - F2: Changes persist after browser refresh
 * - F3: Import .papia.json functionality exists
 * - F4: Export bundle functionality exists
 * - F10: Switch between 3+ bundles without data loss
 */

test.describe("Phase 0 Acceptance Criteria", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test.describe("F1: Create new document, land in editor", () => {
    test("should create a new document and navigate to editor with split view", async ({
      page,
    }) => {
      await page.goto("/");
      await page.screenshot({ path: "e2e/screenshots/f1-01-home.png" });

      // Verify we're on the home page
      await expect(page.locator("h1")).toContainText("Skrebe");

      // Click "New" button — navigates directly to /editor/[id]
      const newDocButton = page.getByRole("button", { name: /new/i }).first();
      await expect(newDocButton).toBeVisible();
      await newDocButton.click();

      // Verify we land on the editor page
      await expect(page).toHaveURL(/\/editor\/[a-zA-Z0-9_-]+$/);
      await page.screenshot({ path: "e2e/screenshots/f1-02-editor-page.png" });

      // Verify the default title is displayed in the header
      await expect(page.getByText("Untitled Document")).toBeVisible();

      // Verify the split view is visible with Source and Target panes
      await expect(page.getByText("SOURCE CONTENT")).toBeVisible();
      await expect(page.getByText("KRIOLU TRANSLATION")).toBeVisible();
      await page.screenshot({ path: "e2e/screenshots/f1-03-split-view.png" });

      console.log(
        "F1: PASS - Create new document, land in editor with split view"
      );
    });
  });

  test.describe("F2: Changes persist after browser refresh", () => {
    test("should persist typed text after page refresh", async ({ page }) => {
      // Create a document
      await page.goto("/");
      await page.getByRole("button", { name: /new/i }).first().click();
      await expect(page).toHaveURL(/\/editor\/[a-zA-Z0-9_-]+$/);

      // Type some text in the Target editor pane (last CodeMirror instance)
      const targetEditor = page.locator(".cm-editor").last();
      await targetEditor.click();

      const testText = "This is test content for persistence verification";
      await page.keyboard.type(testText);
      await page.screenshot({ path: "e2e/screenshots/f2-01-text-typed.png" });

      // Save with Cmd+S and wait for "Saved" indicator
      await page.keyboard.press("Meta+s");
      await expect(page.getByText("Saved", { exact: true })).toBeVisible({
        timeout: 10_000,
      });
      await page.screenshot({
        path: "e2e/screenshots/f2-02-saved-indicator.png",
      });

      // Refresh the page
      await page.reload();
      await page.screenshot({
        path: "e2e/screenshots/f2-03-after-refresh.png",
      });

      // Verify the typed text is still there
      await expect(page.locator(".cm-editor").last()).toBeVisible();
      const editorContent = page.locator(".cm-content").last();
      await expect(editorContent).toContainText(testText);
      await page.screenshot({
        path: "e2e/screenshots/f2-04-text-persisted.png",
      });

      console.log("F2: PASS - Changes persist after browser refresh");
    });
  });

  test.describe("F3: Import .papia.json functionality exists", () => {
    test("should have Import button and file input on home page", async ({
      page,
    }) => {
      await page.goto("/");
      await page.screenshot({ path: "e2e/screenshots/f3-01-home.png" });

      // Look for Import button (exact match to avoid matching "Import Bundle")
      const importButton = page.getByRole("button", {
        name: "Import",
        exact: true,
      });
      await expect(importButton).toBeVisible();

      // Verify hidden file input exists with correct accept attribute
      const fileInput = page.locator('input[type="file"]');
      await expect(fileInput).toHaveAttribute(
        "accept",
        ".papia.json,application/json"
      );

      await page.screenshot({
        path: "e2e/screenshots/f3-02-import-button.png",
      });

      console.log(
        "F3: PASS - Import functionality exists (.papia.json file input available)"
      );
    });
  });

  test.describe("F4: Export bundle functionality exists", () => {
    test("should have Export Markdown button in the editor", async ({
      page,
    }) => {
      // Create a document to access the editor
      await page.goto("/");
      await page.getByRole("button", { name: /new/i }).first().click();
      await expect(page).toHaveURL(/\/editor\/[a-zA-Z0-9_-]+$/);
      await page.screenshot({ path: "e2e/screenshots/f4-01-editor.png" });

      // Look for Export Markdown button (primary export action)
      const exportButton = page.getByRole("button", {
        name: "Export Markdown",
      });
      await expect(exportButton).toBeVisible();
      await page.screenshot({
        path: "e2e/screenshots/f4-02-export-button.png",
      });

      console.log("F4: PASS - Export Markdown functionality exists in editor");
    });
  });

  test.describe("F10: Switch between 3+ bundles without data loss", () => {
    test("should preserve content when switching between multiple bundles", async ({
      page,
    }) => {
      const bundles = [
        { content: "Content for bundle one - alpha test" },
        { content: "Content for bundle two - beta test" },
        { content: "Content for bundle three - gamma test" },
      ];

      const bundleUrls: string[] = [];

      // Step 1: Create 3 documents with different content
      for (let i = 0; i < bundles.length; i++) {
        const bundle = bundles[i]!;

        await page.goto("/");
        await page.getByRole("button", { name: /new/i }).first().click();
        await expect(page).toHaveURL(/\/editor\/[a-zA-Z0-9_-]+$/);
        bundleUrls.push(page.url());

        // Type content into the target editor
        const targetEditor = page.locator(".cm-editor").last();
        await targetEditor.click();
        await page.keyboard.type(bundle.content);

        // Save with Cmd+S
        await page.keyboard.press("Meta+s");
        await expect(page.getByText("Saved", { exact: true })).toBeVisible({
          timeout: 10_000,
        });
        await page.screenshot({
          path: `e2e/screenshots/f10-0${i + 1}-bundle-${i + 1}-created.png`,
        });
      }

      console.log("Created 3 documents with content");

      // Step 2: Navigate back to each URL and verify content is preserved
      for (let i = 0; i < bundles.length; i++) {
        const bundle = bundles[i]!;

        await page.goto(bundleUrls[i]!);

        // Wait for editor to load
        await expect(page.locator(".cm-editor").last()).toBeVisible();

        // Verify content is preserved
        const editorContent = page.locator(".cm-content").last();
        await expect(editorContent).toContainText(bundle.content);
        await page.screenshot({
          path: `e2e/screenshots/f10-0${i + 4}-bundle-${i + 1}-verified.png`,
        });

        console.log(`Bundle ${i + 1} content verified`);
      }

      // Step 3: Verify home page shows all 3 documents in the list
      await page.goto("/");
      await page.screenshot({
        path: "e2e/screenshots/f10-07-home-with-all-bundles.png",
      });

      // All documents have default title "Untitled Document" — verify at least 3 list items
      const listItems = page.locator("text=Untitled Document");
      await expect(listItems).toHaveCount(3, { timeout: 5_000 });

      console.log("F10: PASS - Switch between 3+ bundles without data loss");
    });
  });
});
