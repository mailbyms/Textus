import { expect, test, type Page } from "@playwright/test";
import { emit, openApp, pasteMarkdown, keyLabel, MAC } from "./helpers";

// Settings › Shortcuts lists the fixed shortcuts under the configurable
// ones, and the new actions work: the heading levels on Ctrl+1..6.
// Chromium on Linux: Mod is Ctrl.

test("Settings › Shortcuts lists the fixed shortcuts, read-only, by menu", async ({
  page,
}) => {
  await openApp(page, { settings: { language: "en" } });
  await emit(page, "menu-open-settings");
  const panel = page.getByRole("dialog", { name: "Settings" });
  await panel.getByRole("button", { name: "Shortcuts", exact: true }).click();

  const fixed = panel.locator(".settings-group", {
    has: page.locator(".settings-group-title", { hasText: "Fixed Shortcuts" }),
  });
  await expect(fixed).toBeVisible();
  await expect(fixed.locator(".shortcut-fixed-title")).toHaveText([
    "File",
    "Edit",
    "View",
    "Format",
    "Keyboard Navigation",
  ]);
  const row = (label: string) =>
    fixed.locator(".shortcut-fixed-row", {
      has: page.getByText(label, { exact: true }),
    });
  await expect(row("Save").locator("kbd")).toHaveText(keyLabel("mod+s"));
  // Ctrl+N is a new document, as in Typora and VS Code.
  await expect(row("New Document").locator("kbd")).toHaveText(
    keyLabel("mod+n"),
  );
  await expect(row("New Window").locator("kbd")).toHaveText(
    keyLabel("mod+shift+n"),
  );
  await expect(row("Reopen Closed Document").locator("kbd")).toHaveText(
    keyLabel("mod+shift+t"),
  );
  await expect(row("Zoom In").locator("kbd")).toHaveText(keyLabel("mod+="));
  await expect(row("Bold").locator("kbd")).toHaveText(keyLabel("mod+b"));
  // The Mac lists Redo as ⌘⇧Z alone.
  await expect(row("Redo").locator("kbd")).toHaveText(
    MAC
      ? [keyLabel("mod+shift+z")]
      : [keyLabel("mod+y"), keyLabel("mod+shift+z")],
  );
  // Nothing in it is a button to rebind.
  await expect(fixed.getByRole("button")).toHaveCount(0);

  // The new configurable actions sit above it.
  await expect(
    panel.getByRole("button", { name: `Heading 1: ${keyLabel("mod+1")}` }),
  ).toBeVisible();
});

const editor = (page: Page) =>
  page.locator('[data-active-tab="true"] .ProseMirror');

async function caretInLine(page: Page) {
  await pasteMarkdown(page, "A line of text");
  await editor(page).locator("p", { hasText: "A line of text" }).click();
}

test("Ctrl+2 makes a paragraph a heading 2 out of the box, as the Format menu says", async ({
  page,
}) => {
  await openApp(page, { settings: { language: "en" } });
  await caretInLine(page);
  await page.keyboard.press("ControlOrMeta+2");
  // With the caret in it, the heading shows its "## " mark.
  await expect(editor(page).locator("h2")).toContainText("A line of text");

  await page.locator(".window-menu-button").click();
  await page.getByRole("menuitem", { name: "Format" }).hover();
  for (const level of [1, 2, 6])
    await expect(
      page.getByRole("menuitem", { name: `Heading ${level}` }),
    ).toContainText(keyLabel(`mod+${level}`));
});

test("a heading level cleared in Settings stays cleared, and Reset brings it back", async ({
  page,
}) => {
  await openApp(page, { settings: { language: "en" } });
  await caretInLine(page);
  await emit(page, "menu-open-settings");
  const panel = page.getByRole("dialog", { name: "Settings" });
  await panel.getByRole("button", { name: "Shortcuts", exact: true }).click();
  await panel.getByRole("button", { name: "Clear: Heading 2" }).click();
  await expect(
    panel.getByRole("button", { name: "Heading 2: Not set" }),
  ).toBeVisible();

  // Saved as "", so the next launch reads it as chosen and doesn't put
  // the default back. (A reload would rerun openApp's stored settings.)
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("catvinci-settings") ?? "{}") as {
        shortcuts: Record<string, string>;
      },
  );
  expect(saved.shortcuts.setHeading2).toBe("");

  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await editor(page).locator("p", { hasText: "A line of text" }).click();
  await page.keyboard.press("ControlOrMeta+2");
  await expect(editor(page).locator("h2")).toHaveCount(0);

  await emit(page, "menu-open-settings");
  await panel.getByRole("button", { name: "Shortcuts", exact: true }).click();
  await panel.getByRole("button", { name: "Reset: Heading 2" }).click();
  await expect(
    panel.getByRole("button", { name: `Heading 2: ${keyLabel("mod+2")}` }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Reset: Heading 2" }),
  ).toHaveCount(0);
});

test("a heading key typed in the AI panel leaves the document alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, {
    settings: { language: "en" },
    storage: { "textus-agent-panel-open": "1" },
  });
  await caretInLine(page);
  const composer = page.locator(".agent-panel-view textarea");
  await composer.click();
  await page.keyboard.press("ControlOrMeta+2");
  await expect(composer).toBeFocused();
  await expect(editor(page).locator("h2")).toHaveCount(0);
});
