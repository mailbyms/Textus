import { expect, test, type Page } from "@playwright/test";
import { emit, mockInvoke, openApp, sourceOf } from "./helpers";

// Files dropped from a file manager arrive as a `tauri://drag-drop` event
// with their paths, fired by the dev shim as Rust would; reading is canned.

const editor = '[data-active-tab="true"] .ProseMirror';

// A 1x1 PNG.
const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function drop(page: Page, paths: string[], position = { x: 0, y: 0 }) {
  return emit(page, "tauri://drag-drop", { paths, position });
}

test.beforeEach(async ({ page }) => {
  await openApp(page, { settings: { language: "en" } });
});

test("a dropped Markdown file opens like File > Open", async ({ page }) => {
  await mockInvoke(page, { read_text_file: "# Dropped\n\nFrom Explorer." });
  await drop(page, ["C:\\Users\\me\\notes.md"]);
  await expect(page.locator(`${editor} h1`)).toContainText("Dropped");
  await expect(page.locator(editor)).toContainText("From Explorer.");
});

test("several dropped files open in turn, the last in front", async ({
  page,
}) => {
  await mockInvoke(page, { read_text_file: "Some text." });
  // One document to a window: each drop takes the place of the last.
  await expect(page.locator(".ProseMirror")).toHaveCount(1);
  await drop(page, ["/home/me/a.md", "/home/me/b.txt"]);
  await expect(page.locator(".window-bar-title-text")).toHaveText("b.txt");
  await expect(page.locator(editor)).toContainText("Some text.");
});

test("a dropped document takes the place of the one being read", async ({
  page,
}) => {
  await page.evaluate(() => {
    (window as unknown as { __devFiles: Record<string, string> }).__devFiles = {
      "/home/me/first.md": "# First\n\nThe first file.",
      "/home/me/second.md": "# Second\n\nThe second file.",
    };
  });
  await drop(page, ["/home/me/first.md"]);
  await expect(page.locator(editor)).toContainText("The first file.");
  await drop(page, ["/home/me/second.md"]);
  await expect(page.locator(editor)).toContainText("The second file.");
  await expect(page.locator(".window-bar-title-text")).toHaveText("second.md");
});

test("a dropped image lands where it was dropped, not at the caret", async ({
  page,
}) => {
  await page.locator(editor).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  await page.keyboard.type("First");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second");
  await mockInvoke(page, {
    read_binary_file_base64: PNG,
    save_pasted_image: { src: "assets/dropped.png" },
  });
  const first = (await page.locator(`${editor} p`).first().boundingBox())!;
  await drop(page, ["/home/me/shot.png"], {
    x: first.x + 2,
    y: first.y + first.height / 2,
  });
  await expect(page.locator(`${editor} .image-view img`)).toHaveCount(1);
  const source = await sourceOf(page);
  expect(source.indexOf("![](assets/dropped.png)")).toBeLessThan(
    source.indexOf("Second"),
  );
});

test("the sidebar opens beside a document dropped in with no folder open", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openApp(page, { settings: { language: "en" } });
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>).__devFiles = {
      "/notes/dropped.md": "# Dropped\n\nIt opens.",
    };
  });
  await drop(page, ["/notes/dropped.md"]);
  await expect(page.locator(editor)).toContainText("It opens.");
  await emit(page, "menu-toggle-sidebar");
  await expect(page.locator(".sidebar-tab").first()).toBeVisible();
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
  expect(errors).toEqual([]);
});
