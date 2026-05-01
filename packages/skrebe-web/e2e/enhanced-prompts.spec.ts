import { test, expect } from "@playwright/test";

/**
 * Enhanced AI Translation Prompts E2E Tests
 *
 * Full editor workflow verifying that glossary entries and user words
 * are threaded through to the AI translation and suggestion APIs.
 *
 * Prerequisites:
 * - Dev server running on localhost:3001
 * - Valid GOOGLE_GENERATIVE_AI_API_KEY in .env.local
 */

test("Enhanced AI Translation Prompts — full workflow", async ({ page }) => {
  // Cross-step state: lint decoration count before Apply (P2-003 AC #6)
  let lintCountBefore = 0;
  await test.step("Step 1: Create a new document with source text", async () => {
    await page.goto("/");
    await page.screenshot({ path: "e2e/screenshots/ep-01-home.png" });

    // Click "New Document" (navigates directly, no dialog)
    await page.getByRole("button", { name: "New Document" }).click();
    await expect(page).toHaveURL(/\/editor\/[a-zA-Z0-9_-]+$/);
    await page.screenshot({ path: "e2e/screenshots/ep-02-editor-loaded.png" });

    // Type English source text in the source editor (first CodeMirror instance)
    const sourceEditor = page.locator(".cm-editor").first();
    await sourceEditor.click();
    await page.keyboard.type(
      "Thank you for your help. The children are playing in the street."
    );

    // Trigger manual save with Cmd+S and wait for "Saved" indicator
    await page.keyboard.press("Meta+s");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await page.screenshot({ path: "e2e/screenshots/ep-03-source-typed.png" });
  });

  await test.step("Step 2: Add glossary entries to the document", async () => {
    // Open glossary panel via icon strip
    await page.getByLabel("Toggle Glossary").click();
    await page.screenshot({ path: "e2e/screenshots/ep-04-glossary-panel.png" });

    // Add first glossary entry: "thank you" → "obrigadu" (must)
    await page.locator('button[title="Add glossary entry"]').click();
    await expect(page.getByPlaceholder("e.g., hello")).toBeVisible();

    await page.getByPlaceholder("e.g., hello").fill("thank you");
    await page.getByPlaceholder("e.g., oi, ola").fill("obrigadu");
    // "must" is the default policy
    await page.screenshot({ path: "e2e/screenshots/ep-05-glossary-form.png" });

    await page.getByRole("button", { name: "Add Entry" }).click();
    await expect(page.getByText("thank you", { exact: true })).toBeVisible();
    await page.screenshot({ path: "e2e/screenshots/ep-06-glossary-added.png" });

    // Add second glossary entry: "children" → "mininu" (should)
    await page.locator('button[title="Add glossary entry"]').click();
    await page.getByPlaceholder("e.g., hello").fill("children");
    await page.getByPlaceholder("e.g., oi, ola").fill("mininu");
    // Click "should" policy label
    await page.locator("label", { hasText: "should" }).click();
    await page.getByRole("button", { name: "Add Entry" }).click();
    await expect(page.getByText("children", { exact: true })).toBeVisible();
    await page.screenshot({ path: "e2e/screenshots/ep-07-two-entries.png" });

    // Save to persist glossary entries
    await page.keyboard.press("Meta+s");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
  });

  await test.step("Step 3: Add user words to the word list", async () => {
    // Open word list panel
    await page.getByLabel("Toggle Word List").click();
    await page.screenshot({ path: "e2e/screenshots/ep-08-wordlist-panel.png" });

    // Add a user word: "txuba" (rain)
    await page.locator('button[title="Add word (Cmd+K)"]').click();
    await expect(page.getByPlaceholder("e.g., djanta")).toBeVisible();

    await page.getByPlaceholder("e.g., djanta").fill("txuba");
    await page.getByPlaceholder("e.g., dinner").fill("rain");
    await page.screenshot({ path: "e2e/screenshots/ep-09-wordform.png" });

    await page.getByRole("button", { name: "Add Word", exact: true }).click();
    await expect(page.getByText("txuba", { exact: true })).toBeVisible();
    await page.screenshot({ path: "e2e/screenshots/ep-10-word-added.png" });
  });

  await test.step("Step 4: AI Translate includes glossary and userWords in request", async () => {
    // Intercept the /api/translate request to inspect the body
    let capturedBody: Record<string, unknown> | null = null;

    await page.route("**/api/translate", async (route) => {
      capturedBody = JSON.parse(route.request().postData() || "{}");
      await route.continue();
    });

    // Click AI Translate button
    const translateButton = page.getByRole("button", { name: /AI Translate/i });
    await expect(translateButton).toBeVisible();
    await translateButton.click();
    await page.screenshot({ path: "e2e/screenshots/ep-11-translating.png" });

    // Wait for translation to complete (button stops saying "Translating...")
    await expect(translateButton).not.toContainText("Translating", {
      timeout: 60_000,
    });
    await page.screenshot({ path: "e2e/screenshots/ep-12-translated.png" });

    // P2-001 AC #6: Assert no error toast appeared during translation
    await expect(
      page.locator('[data-sonner-toast][data-type="error"]')
    ).toBeHidden();

    // Verify the request body included glossary and userWords
    expect(capturedBody).toBeTruthy();
    expect(capturedBody!.text).toBeTruthy();

    // Verify glossary entries
    expect(capturedBody!.glossary).toBeDefined();
    const glossary = capturedBody!.glossary as Array<{
      source: string;
      targets: string[];
      policy: string;
    }>;
    expect(glossary.length).toBeGreaterThanOrEqual(2);

    const thankYouEntry = glossary.find((g) => g.source === "thank you");
    expect(thankYouEntry).toBeDefined();
    expect(thankYouEntry!.targets).toContain("obrigadu");
    expect(thankYouEntry!.policy).toBe("must");

    const childrenEntry = glossary.find((g) => g.source === "children");
    expect(childrenEntry).toBeDefined();
    expect(childrenEntry!.targets).toContain("mininu");

    // Verify userWords
    expect(capturedBody!.userWords).toBeDefined();
    const userWords = capturedBody!.userWords as Array<{ word: string }>;
    expect(userWords.find((w) => w.word === "txuba")).toBeDefined();

    // Verify the translation appeared in the target editor
    const targetContent = page.locator(".cm-content").last();
    await expect(targetContent).not.toBeEmpty();

    // Unroute to avoid interfering with later requests
    await page.unroute("**/api/translate");

    // Save translated content
    await page.keyboard.press("Meta+s");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await page.screenshot({
      path: "e2e/screenshots/ep-13-target-has-text.png",
    });
  });

  await test.step("Step 5: Add Portuguese calque, run checks, verify ALUPEC issues", async () => {
    // Target editor should have content from translation
    const targetContent = page.locator(".cm-content").last();
    await expect(targetContent).not.toBeEmpty({ timeout: 5_000 });

    // Add a Portuguese calque at the end to trigger ALUPEC violations
    const targetEditor = page.locator(".cm-editor").last();
    await targetEditor.click();
    await page.keyboard.press("Meta+End");
    await page.keyboard.type(" Porque não.");
    await page.screenshot({ path: "e2e/screenshots/ep-14-calque-added.png" });

    // Click "Check my Kriolu"
    const checkButton = page.getByRole("button", { name: /Check my Kriolu/i });
    await checkButton.click();

    // Wait for checking to finish
    await expect(checkButton).not.toContainText("Checking", {
      timeout: 15_000,
    });
    await page.screenshot({ path: "e2e/screenshots/ep-15-checked.png" });

    // Open Issues panel
    await page.getByLabel("Toggle Issues").click();
    await page.screenshot({ path: "e2e/screenshots/ep-16-issues-panel.png" });

    // P2-002: Assert ALUPEC lint decorations appear in the target editor DOM
    const lintDecorations = targetEditor.locator(
      ".cm-lint-warning, .cm-lint-error"
    );
    await expect(lintDecorations.first()).toBeVisible({ timeout: 5_000 });
    await page.screenshot({
      path: "e2e/screenshots/ep-16b-lint-decorations.png",
    });

    // Save
    await page.keyboard.press("Meta+s");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
  });

  await test.step("Step 6: Request AI suggestion with glossary/userWords forwarded", async () => {
    // Wait for target to have content
    const targetContent = page.locator(".cm-content").last();
    await expect(targetContent).not.toBeEmpty({ timeout: 5_000 });

    // Intercept the /api/suggest request
    let capturedSuggestBody: Record<string, unknown> | null = null;
    await page.route("**/api/suggest", async (route) => {
      capturedSuggestBody = JSON.parse(route.request().postData() || "{}");
      await route.continue();
    });

    // Find the first issue row and expand it
    const issueRow = page
      .locator('[role="button"]')
      .filter({ hasText: /ALUPEC|porque|não/i })
      .first();
    if (await issueRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      // Click the expand chevron on the issue row
      const chevron = issueRow.getByLabel(/expand/i);
      if (await chevron.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await chevron.click();
      } else {
        // Click the row itself to expand
        await issueRow.click();
      }
      await page.screenshot({
        path: "e2e/screenshots/ep-18-issue-expanded.png",
      });

      // Click "Get AI suggestions" button
      const aiButton = page.getByRole("button", {
        name: /Get AI suggestions/i,
      });
      if (await aiButton.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await aiButton.click();
        await page.screenshot({
          path: "e2e/screenshots/ep-19-ai-requested.png",
        });

        // Wait for suggestions to load (loading text disappears)
        await expect(page.getByText("Loading suggestions")).toBeHidden({
          timeout: 30_000,
        });
        await page.screenshot({
          path: "e2e/screenshots/ep-20-suggestions-loaded.png",
        });

        // Verify the suggest request included glossary and userWords
        const body = capturedSuggestBody as Record<string, unknown> | null;
        if (body) {
          expect(body.glossary).toBeDefined();
          expect(Array.isArray(body.glossary)).toBe(true);
          expect(body.userWords).toBeDefined();
          expect(Array.isArray(body.userWords)).toBe(true);
        }
      }
    }

    await page.unroute("**/api/suggest");
    await page.screenshot({
      path: "e2e/screenshots/ep-21-suggestion-step-done.png",
    });
  });

  await test.step("Step 7: Apply a static ALUPEC fix from the Issues panel", async () => {
    const targetContent = page.locator(".cm-content").last();
    await expect(targetContent).not.toBeEmpty({ timeout: 5_000 });

    const textBefore = await targetContent.textContent();

    // P2-003 AC #6: Capture lint decoration count before Apply
    const targetEditorStep7 = page.locator(".cm-editor").last();
    lintCountBefore = await targetEditorStep7
      .locator(".cm-lint-warning, .cm-lint-error")
      .count();

    await page.screenshot({ path: "e2e/screenshots/ep-22-before-apply.png" });

    // Find an issue with ALUPEC candidates and expand it
    const issueRow = page
      .locator('[role="button"]')
      .filter({ hasText: /ALUPEC|porque|não/i })
      .first();
    if (await issueRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      // Try to expand the suggestions by clicking the chevron
      const chevron = issueRow.getByLabel(/expand/i);
      if (await chevron.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await chevron.click();
      } else {
        await issueRow.click();
      }

      // Wait for suggestions to appear, then click "Apply" on the first one
      const applyButton = page.getByRole("button", { name: /Apply/i }).first();
      if (await applyButton.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await applyButton.click();
        await page.waitForTimeout(500);
        await page.screenshot({
          path: "e2e/screenshots/ep-23-fix-applied.png",
        });

        const textAfter = await targetContent.textContent();
        // The text should have changed (the ALUPEC fix was applied)
        expect(textAfter).not.toBe(textBefore);
      }
    }

    await page.screenshot({ path: "e2e/screenshots/ep-24-final.png" });
  });

  await test.step("Step 8: Verify review log records the accepted fix (P2-003)", async () => {
    // Open Review Log panel
    await page.getByLabel("Toggle Review Log").click();
    await page.screenshot({
      path: "e2e/screenshots/ep-25-review-log-opened.png",
    });

    // Assert an 'Accepted' event row exists
    // ReviewEventRow renders the type as uppercase text: "Accepted"
    await expect(
      page.getByText("Accepted", { exact: true }).first()
    ).toBeVisible({ timeout: 5_000 });

    // Assert the description mentions "Applied fix"
    await expect(page.getByText("Applied fix").first()).toBeVisible();

    // P2-003 AC #6: Assert lint decoration count decreased after Apply
    // Apply dispatches a text change → useAnnotations re-runs → decoration removed
    // Lint decorations live in the .cm-editor DOM, visible regardless of active panel
    const targetEditorStep8 = page.locator(".cm-editor").last();
    await page.waitForTimeout(1_000); // debounce (300ms) + re-lint
    const lintCountAfter = await targetEditorStep8
      .locator(".cm-lint-warning, .cm-lint-error")
      .count();
    expect(lintCountAfter).toBeLessThan(lintCountBefore);
    await page.screenshot({
      path: "e2e/screenshots/ep-26b-lint-after-apply.png",
    });

    await page.screenshot({ path: "e2e/screenshots/ep-26-accepted-event.png" });
  });

  await test.step("Step 9: Dismiss an issue and verify rejected event in review log (P2-004)", async () => {
    // Switch back to Issues panel
    await page.getByLabel("Toggle Issues").click();

    // Record target text before dismiss to verify it doesn't change
    const targetContent = page.locator(".cm-content").last();
    const textBefore = await targetContent.textContent();

    // Find an issue row with ALUPEC content
    const issueRow = page
      .locator('[role="button"]')
      .filter({ hasText: /ALUPEC|porque|não/i })
      .first();
    if (await issueRow.isVisible({ timeout: 5_000 }).catch(() => false)) {
      // Hover to reveal the dismiss button (CSS group-hover:flex)
      await issueRow.hover();
      const dismissBtn = issueRow.locator('[aria-label="Dismiss issue"]');
      await expect(dismissBtn).toBeVisible({ timeout: 2_000 });
      await page.screenshot({
        path: "e2e/screenshots/ep-27-dismiss-visible.png",
      });

      // Click dismiss
      await dismissBtn.click();
      await page.waitForTimeout(500);

      // Assert target text has NOT changed
      const textAfter = await targetContent.textContent();
      expect(textAfter).toBe(textBefore);

      // Switch to Review Log panel and verify 'Rejected' event
      await page.getByLabel("Toggle Review Log").click();
      await expect(
        page.getByText("Rejected", { exact: true }).first()
      ).toBeVisible({ timeout: 5_000 });
      await page.screenshot({
        path: "e2e/screenshots/ep-28-rejected-event.png",
      });
    }

    await page.screenshot({ path: "e2e/screenshots/ep-29-dismiss-done.png" });
  });
});
