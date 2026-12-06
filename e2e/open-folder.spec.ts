import { expect, test, type Page } from "@playwright/test";
import { emit, openApp } from "./helpers";

// File > Open Project…, File > Open Recent and File > Close Project. The
// folder is the window's - what links, note completion and Textus AI read
// in - with no file tree to browse.

const FILES: Record<string, string> = {
  "/work/notes/a.md": "# Alpha",
  "/work/notes/everything/novel/ch1.md": "# Chapter one",
  "/work/elsewhere/c.md": "See [[ch1]].",
};

const editor = '[data-active-tab="true"] .ProseMirror';

async function open(
  page: Page,
  options: { storage?: Record<string, string>; settings?: object } = {},
) {
  await page.addInitScript((files) => {
    (window as unknown as { __devFs: unknown }).__devFs = files;
  }, FILES);
  await openApp(page, {
    settings: { language: "en", ...options.settings },
    storage: options.storage,
  });
}

async function openFolderFromMenu(page: Page, folder: string) {
  await page.evaluate((f) => {
    (window as unknown as { __devPickFolder: string }).__devPickFolder = f;
  }, folder);
  await emit(page, "menu-open-folder");
}

/** The folder the window has open, as the app keeps it. */
const savedFolder = (page: Page) =>
  page.evaluate(() => localStorage.getItem("textus-open-folder") ?? "null");

/** Textus AI's project folder, which follows the opened folder while the
 *  user hasn't chosen one for the AI itself. */
const agentRoot = (page: Page) =>
  page.evaluate(
    () =>
      (
        JSON.parse(localStorage.getItem("catvinci-settings") ?? "{}") as {
          agentWorkspaceRoot?: string;
        }
      ).agentWorkspaceRoot ?? "",
  );

test("Open Project names the window's folder, as recent and as the AI's project", async ({
  page,
}) => {
  await open(page);
  await openFolderFromMenu(page, "/work/notes");
  await expect
    .poll(() => savedFolder(page))
    .toBe(JSON.stringify("/work/notes"));
  await expect.poll(() => agentRoot(page)).toBe("/work/notes");
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __devRecents: { folders: string[] } })
          .__devRecents.folders,
    ),
  ).toEqual(["/work/notes"]);
  // Opening a folder opens nothing: the document on screen stays.
  await expect(page.locator(".window-bar-title-text")).toHaveText("Untitled");
});

test("Close Project lets the folder go, and the document stays", async ({
  page,
}) => {
  await open(page);
  await emit(page, "menu-open-recent", "/work/notes/a.md");
  await expect(page.locator(`${editor} h1`)).toContainText("Alpha");
  await openFolderFromMenu(page, "/work/notes");
  await expect
    .poll(() => savedFolder(page))
    .toBe(JSON.stringify("/work/notes"));
  await emit(page, "menu-close-folder");
  await expect.poll(() => savedFolder(page)).toBe("null");
  await expect.poll(() => agentRoot(page)).toBe("");
  // Closing the project doesn't close the document.
  await expect(page.locator(`${editor} h1`)).toContainText("Alpha");
});

test("a recent folder opens from File > Open Recent", async ({ page }) => {
  await open(page);
  await emit(page, "menu-open-recent-folder", "/work/notes");
  await expect
    .poll(() => savedFolder(page))
    .toBe(JSON.stringify("/work/notes"));
  await expect.poll(() => agentRoot(page)).toBe("/work/notes");
});

test("the home folder is refused with a reason", async ({ page }) => {
  await open(page);
  await openFolderFromMenu(page, "TOO_BROAD");
  await expect(
    page.getByText("This folder is too broad to open"),
  ).toBeVisible();
  expect(await savedFolder(page)).toBe("null");
});

test("File > Close Project is offered only while the window has a folder", async ({
  page,
}) => {
  await open(page, { settings: { menuBarShown: true } });
  const closeProject = () =>
    page
      .locator(".app-menu")
      .getByRole("menuitem", { name: "Close Project", exact: true });
  const openFileMenu = async () => {
    await page
      .locator('[role="menubar"]')
      .getByRole("menuitem", { name: "File" })
      .click();
    await expect(page.locator(".app-menu")).toBeVisible();
  };

  await openFileMenu();
  await expect(closeProject()).toBeDisabled();
  await page.keyboard.press("Escape");

  await openFolderFromMenu(page, "/work/notes");
  await openFileMenu();
  await expect(closeProject()).toBeEnabled();
  await page.keyboard.press("Escape");

  await emit(page, "menu-close-folder");
  await openFileMenu();
  await expect(closeProject()).toBeDisabled();
});

test("the folder comes back with the session", async ({ page }) => {
  await open(page, {
    settings: { menuBarShown: true },
    storage: { "textus-open-folder": JSON.stringify("/work/notes") },
  });
  await page
    .locator('[role="menubar"]')
    .getByRole("menuitem", { name: "File" })
    .click();
  await expect(
    page
      .locator(".app-menu")
      .getByRole("menuitem", { name: "Close Project", exact: true }),
  ).toBeEnabled();
});
