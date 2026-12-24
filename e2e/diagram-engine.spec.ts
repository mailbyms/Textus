import { expect, test, type Page } from "@playwright/test";
import { emit, openApp, pasteMarkdown } from "./helpers";

// Mermaid draws every ```mermaid block, loaded only when a diagram comes.

const FLOW = "```mermaid\nflowchart LR\n  A[Start] --> B[Finish]\n```\n\nEnd.";
const drawn = '[data-active-tab="true"] .ProseMirror .mermaid-preview > svg';

/** Whether the page fetched Mermaid's own module (the dev server serves it
 *  pre-bundled under node_modules/.vite/deps). */
function mermaidRequests(page: Page) {
  const seen = { mermaid: false };
  page.on("request", (request) => {
    if (!request.url().includes("/node_modules/")) return;
    if (/\/mermaid[._]/.test(request.url())) seen.mermaid = true;
  });
  return seen;
}

test("Mermaid is fetched only when a diagram comes, and draws it", async ({
  page,
}) => {
  const seen = mermaidRequests(page);
  await openApp(page, { settings: { language: "en" } });
  await pasteMarkdown(page, "# Notes\n\n```js\nconst a = 1;\n```\n");
  await expect(page.locator(".milkdown pre code")).toContainText("const a");
  expect(seen).toEqual({ mermaid: false });

  // A new document, with a diagram.
  await emit(page, "menu-new-file");
  await expect(page.locator('[data-active-tab="true"] h1')).toHaveCount(0);
  await pasteMarkdown(page, FLOW);
  await expect(page.locator(drawn)).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator(`${drawn} .node`)).toHaveCount(2);
  expect(seen).toEqual({ mermaid: true });
});

test("split view draws a diagram with Mermaid", async ({ page }) => {
  await openApp(page, { settings: { language: "en" } });
  await pasteMarkdown(page, FLOW);
  await emit(page, "menu-toggle-split-view");
  await expect(
    page.locator(
      '[data-active-tab="true"] .split-preview .mermaid-preview > svg',
    ),
  ).toHaveCount(1, { timeout: 10_000 });
});
