import { expect, test } from "@playwright/test";
import { emit, openApp, openPhone, PHONE } from "./helpers";

// The window bar's AI panel button: the app icon's quill, while Textus AI is
// on. The phone's title row draws the same button, or its own capsule.

const button = '.window-bar-toggle[aria-label="Textus AI"]';

test("the AI panel's button is Textus AI, untranslated, with its shortcut in the tooltip", async ({
  page,
}) => {
  // In Chinese: the product's name is not translated.
  await openApp(page, { settings: { language: "zh" } });
  const toggle = page.locator(button);
  await expect(toggle).toHaveAccessibleDescription(/^Textus AI \(.+L\) · /);
  // The quill, one filled shape.
  await expect(toggle.locator("svg path")).toHaveCount(1);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".agent-panel-view")).toBeVisible();
});

test("the panel has no close button; the quill and its menu close it", async ({
  page,
}) => {
  await openApp(page, { settings: { language: "en" } });
  const toggle = page.locator(button);
  const panel = page.locator(".agent-panel-view");
  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "Close chat" })).toHaveCount(
    0,
  );
  // Its menu offers to close the panel only while it is open.
  await toggle.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Close the panel" }).click();
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click({ button: "right" });
  await expect(
    page.getByRole("menuitem", { name: "Pause for an hour" }),
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: "Close the panel" }),
  ).toHaveCount(0);
});

test("off, the bar has no button at all; on again, it comes back", async ({
  page,
}) => {
  await openApp(page, { settings: { language: "en" } });
  await expect(page.locator(button)).toBeVisible();
  // The master switch, from the menu (Settings has it too).
  await emit(page, "menu-toggle-textus-ai");
  await expect(page.locator(button)).toHaveCount(0);
  await expect(page.locator(".agent-panel-view")).toHaveCount(0);
  await emit(page, "menu-toggle-textus-ai");
  await expect(page.locator(button)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use(PHONE);

  test("Textus AI is the title row's capsule while on, and nothing while off", async ({
    page,
  }) => {
    await openPhone(page);
    await expect(page.locator(button)).toHaveCount(0);
    await page.getByRole("button", { name: "AI", exact: true }).tap();
    await expect(page.locator(".agent-panel-view")).toBeVisible();

    await openPhone(page, { settings: { textusAi: false } });
    await expect(page.locator(".page-switch")).toHaveCount(0);
    await expect(page.locator(".window-bar-toggle")).toHaveCount(0);
  });
});
