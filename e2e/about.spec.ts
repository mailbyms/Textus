import { expect, test } from "@playwright/test";
import { emit, mockInvoke, openApp } from "./helpers";

/**
 * Help holds one item: About Textus, which opens a dialog with the app's
 * version. The guides, the tutorials, the community and the report form are
 * no longer in it, nor in Settings.
 */

const bar = '[role="menubar"]';

test("Help is one item: About Textus", async ({ page }) => {
  await openApp(page, { settings: { language: "en", menuBarShown: true } });
  await page.locator(bar).getByRole("menuitem", { name: "Help" }).click();
  const list = page.locator(".app-menu");
  await expect(list.getByRole("menuitem")).toHaveCount(1);
  await expect(
    list.getByRole("menuitem", { name: "About Textus" }),
  ).toBeVisible();
  // Its click reaches Rust, which sends this window the event below; the
  // dev shim has no menu ids, so the dialog is opened by that event here.
  await list.getByRole("menuitem", { name: "About Textus" }).click();
  await expect(list).toHaveCount(0);
});

test("About shows the app's version", async ({ page }) => {
  await openApp(page, { settings: { language: "en" } });
  await mockInvoke(page, { "plugin:app|version": "9.9.9" });
  await emit(page, "menu-help-about");
  const dialog = page.getByRole("dialog", { name: "About Textus" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".about-version")).toHaveText("Version 9.9.9");
  // Nothing but the app and its version: no links, no credit line.
  await expect(dialog.getByRole("button")).toHaveCount(1); // Close
  await expect(dialog.getByRole("button", { name: "GitHub" })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("Settings › General has no Help group", async ({ page }) => {
  await openApp(page, { settings: { language: "en" } });
  await emit(page, "menu-open-settings");
  const panel = page.getByRole("dialog", { name: "Settings" });
  await expect(panel).toBeVisible();
  await expect(panel.locator(".settings-group-title")).toHaveText([
    "Basics",
    "Files",
    "Application",
  ]);
  await expect(panel.getByRole("button", { name: "About Textus" })).toHaveCount(
    0,
  );
});
