import { expect, test, type Page } from "@playwright/test";
import { emit, openApp } from "./helpers";

const filler = Array(30).fill("A paragraph of the note.").join("\n\n");

const DOC = `# Alpha

First note.

## Part one

${filler}

## Part two

${filler}`;

const title = ".window-bar-title-text";
const panelName = "Outline";
const editor = '[data-active-tab="true"] .ProseMirror';

async function open(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript(
    (files) => {
      (window as unknown as { __devFs: unknown }).__devFs = files;
    },
    { "/work/notes/a.md": DOC },
  );
  await openApp(page, { settings: { language: "en", ...settings } });
  await emit(page, "menu-open-recent", "/work/notes/a.md");
  await expect(page.locator(`${editor} h1`)).toContainText("Alpha");
}

test("clicking the filename opens the outline under it", async ({ page }) => {
  await open(page);
  const button = page.locator(title);
  const panel = page.getByRole("dialog", { name: panelName });
  await expect(panel).toHaveCount(0);

  await button.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("treeitem", { name: "Alpha" })).toBeFocused();

  // Directly below the filename, centred on it.
  const anchor = (await button.boundingBox())!;
  const box = (await panel.boundingBox())!;
  expect(box.y - (anchor.y + anchor.height)).toBeGreaterThanOrEqual(0);
  expect(box.y - (anchor.y + anchor.height)).toBeLessThan(10);
  expect(
    Math.abs(box.x + box.width / 2 - (anchor.x + anchor.width / 2)),
  ).toBeLessThan(1.5);

  // Clicking it again closes it; Escape does the same and gives the focus back.
  await button.click();
  await expect(panel).toHaveCount(0);
  await button.click();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(button).toBeFocused();

  // From the keyboard it opens the same way, with the tree ready to walk,
  // and its ring showing because the keyboard is what opened it.
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  const first = panel.getByRole("treeitem", { name: "Alpha" });
  await expect(first).toBeFocused();
  await expect(first).not.toHaveAttribute("data-quiet-focus");
  await page.keyboard.press("ArrowDown");
  await expect(panel.getByRole("treeitem", { name: "Part one" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("a clicked-open outline holds its ring until a key arrives", async ({
  page,
}) => {
  await open(page);
  await page.locator(title).click();
  const panel = page.getByRole("dialog", { name: panelName });
  const first = panel.getByRole("treeitem", { name: "Alpha" });
  await expect(first).toBeFocused();
  // WebKit would draw the ring on this script focus; it stays quiet, and the
  // first arrow brings keyboard focus with its ring to the tree.
  await expect(first).toHaveAttribute("data-quiet-focus", "");
  await expect(first).toHaveCSS("outline-style", "none");
  await page.keyboard.press("ArrowDown");
  const second = panel.getByRole("treeitem", { name: "Part one" });
  await expect(second).toBeFocused();
  await expect(first).not.toHaveAttribute("data-quiet-focus");
});

test("hovering the filename keeps it whole and in place", async ({ page }) => {
  await open(page);
  const button = page.locator(title);
  const layout = () =>
    button.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      return {
        x: box.x,
        width: box.width,
        clipped: el.scrollWidth > el.clientWidth,
        // The hover fill is the button: it must centre on the name.
        offset: text.x + text.width / 2 - (box.x + box.width / 2),
      };
    });
  const rest = await layout();
  expect(rest.clipped).toBe(false);
  expect(Math.abs(rest.offset)).toBeLessThan(1);
  // A down chevron leads the name, the hint that it opens the outline.
  const chevron = (await page
    .locator(".window-bar-title-chevron")
    .boundingBox())!;
  const label = (await page.locator(".window-bar-title-label").boundingBox())!;
  expect(chevron.x + chevron.width).toBeLessThanOrEqual(label.x);
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  const hovered = await layout();
  expect(hovered.x).toBeCloseTo(rest.x, 1);
  expect(hovered.width).toBeCloseTo(rest.width, 1);
  expect(Math.abs(hovered.offset)).toBeLessThan(1);
});

test("the title keeps its place on hover with the menu bar", async ({
  page,
}) => {
  await open(page, { menuBarShown: true });
  await expect(page.locator(".window-menu-bar")).toBeVisible();
  const button = page.locator(title);
  const rest = (await button.boundingBox())!;
  await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2);
  await page.waitForTimeout(300);
  expect(await button.evaluate((el) => el.matches(":hover"))).toBe(true);
  const hovered = (await button.boundingBox())!;
  expect(hovered.x).toBeCloseTo(rest.x, 1);
  expect(hovered.y).toBeCloseTo(rest.y, 1);
  await page.mouse.move(10, 300);
  await page.waitForTimeout(300);
  const after = (await button.boundingBox())!;
  expect(after.x).toBeCloseTo(rest.x, 1);
});

test("a heading in the filename's outline scrolls there and closes it", async ({
  page,
}) => {
  await open(page);
  const button = page.locator(title);
  await button.click();
  const panel = page.getByRole("dialog", { name: panelName });
  await panel.getByRole("treeitem", { name: "Part two" }).click();
  await expect(panel).toHaveCount(0);
  await expect(button).toBeFocused();
  await expect(
    page.locator(`${editor} h2`, { hasText: "Part two" }),
  ).toBeInViewport();
});

test("an outside click closes the filename's outline", async ({ page }) => {
  await open(page);
  await page.locator(title).click();
  const panel = page.getByRole("dialog", { name: panelName });
  await expect(panel).toBeVisible();
  await page.locator(editor).click({ position: { x: 20, y: 40 } });
  await expect(panel).toHaveCount(0);
});
