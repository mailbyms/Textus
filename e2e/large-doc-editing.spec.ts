import { expect, test } from "@playwright/test";
import { openApp, END } from "./helpers";

// Editing across a large document, where off-screen formulas draw as they
// come near: select and copy all, find at its end, an outline jump that
// stays, typing and Enter mid-way, and a note dropped in taking its place.

const editor = '[data-active-tab="true"] .ProseMirror';
const scroller = '[data-active-tab="true"] > .editor-scroll';
const COUNT = 1400;

const DOC = [
  "# Start",
  "$$\n\\begin{equation} a = b \\end{equation}\n$$",
  ...Array.from({ length: COUNT }, (_, i) =>
    i % 100 === 99
      ? `## Section ${(i + 1) / 100}`
      : `Paragraph ${i} keeps going with words enough to fill most of a line here.`,
  ),
  "$$\n\\begin{equation} c = d \\end{equation}\n$$",
  "The zebracorn end.",
].join("\n\n");

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  await openApp(page, { settings: { language: "en" } });
  await page.evaluate((markdown) => {
    const w = window as unknown as Record<string, unknown> & {
      __devEmitTauriEvent: (name: string, payload: unknown) => void;
    };
    w.__devFiles = { "/notes/large.md": markdown };
    w.__devEmitTauriEvent("tauri://drag-drop", {
      paths: ["/notes/large.md"],
      position: { x: 0, y: 0 },
    });
  }, DOC);
  await expect(page.locator(editor)).toContainText("zebracorn");
});

test("shift-click from the start to the end selects everything between", async ({
  page,
}) => {
  await page.locator(`${editor} p`).first().click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page
    .locator(scroller)
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  const end = page.locator(`${editor} p`, { hasText: "zebracorn" });
  await end.click({ modifiers: ["Shift"] });
  const selected = await page.evaluate(
    () => window.getSelection()?.toString() ?? "",
  );
  expect(selected).toContain("Paragraph 700 keeps");
  expect(selected).toContain("zebracorn");
});

test("typing and Enter in the middle work as anywhere", async ({ page }) => {
  const p = page.locator(`${editor} p`, { hasText: "Paragraph 700 keeps" });
  await p.scrollIntoViewIfNeeded();
  // Drawn once it is in view: the click waits for that frame, as a reader's
  // does.
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  // The first click only focuses the editor here; the second places the
  // caret.
  await p.click();
  await p.click();
  await page.keyboard.press(END);
  await page.keyboard.press("Enter");
  await page.keyboard.type("A new line.");
  await expect(
    page.locator(`${editor} p`, { hasText: "A new line." }),
  ).toBeInViewport();
});

test("a note dropped in takes the big document's place, with no tab behind it", async ({
  page,
}) => {
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown> & {
      __devEmitTauriEvent: (name: string, payload: unknown) => void;
    };
    (w.__devFiles as Record<string, string>)["/notes/small.md"] = "A note.";
    w.__devEmitTauriEvent("tauri://drag-drop", {
      paths: ["/notes/small.md"],
      position: { x: 0, y: 0 },
    });
  });
  await expect(page.locator(editor)).toContainText("A note.");
  // One window, one document: the large one is gone, not waiting behind.
  await expect(page.locator("[data-active-tab]")).toHaveCount(1);
  await expect(page.locator(editor)).not.toContainText("zebracorn");
});
