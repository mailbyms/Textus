import { expect, test, type Page } from "@playwright/test";
import { openPhone, PHONE } from "./helpers";

// The phone's dialogs, menus and bars, checked in Chromium with touch and a
// phone-sized viewport.
test.use(PHONE);

async function menuItem(page: Page, name: string) {
  await page.locator(".window-menu-button").tap();
  await page.getByRole("menuitem", { name }).tap();
}

test("a confirm is an iOS alert: a narrow centred card over the whole screen", async ({
  page,
}) => {
  await openPhone(page);
  // The module the app itself imported - Vite serves it once - so this is
  // the same queue AppDialogHost shows.
  const answer = page.evaluate(async () => {
    const url = "/src/ui/app-dialog.tsx";
    const dialogs = await import(/* @vite-ignore */ url);
    return dialogs.showConfirm("“Notes.md” will be deleted.", {
      title: "Delete",
      okLabel: "Delete",
      cancelLabel: "Cancel",
      danger: true,
    });
  });

  const dialog = page.getByRole("dialog", { name: "Delete" });
  await expect(dialog).toBeVisible();
  const card = (await dialog.boundingBox())!;
  expect(card.width).toBe(270);
  expect(Math.round(card.x + card.width / 2)).toBe(215);

  // The dimming covers the title row too.
  const overlay = (await page.locator(".close-prompt-overlay").boundingBox())!;
  expect(overlay).toMatchObject({ y: 0, height: 932 });

  // Two answers side by side, each a full-height row of text.
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const remove = dialog.getByRole("button", { name: "Delete" });
  const cancelBox = (await cancel.boundingBox())!;
  const removeBox = (await remove.boundingBox())!;
  expect(cancelBox.y).toBe(removeBox.y);
  expect(cancelBox.height).toBeGreaterThanOrEqual(44);
  expect(cancelBox.width + removeBox.width).toBeGreaterThan(265);
  // Destructive in red, bold as the expected answer; nothing focused.
  const danger = await remove.evaluate((el) => {
    const probe = el.appendChild(document.createElement("span"));
    probe.style.color = "var(--ui-danger)";
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(remove).toHaveCSS("color", danger);
  await expect(remove).toHaveCSS("font-weight", "600");
  await expect(cancel).toHaveCSS("font-weight", "400");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe(
    "BUTTON",
  );

  await cancel.tap();
  await expect(dialog).toHaveCount(0);
  expect(await answer).toBe(false);
});

test("find and replace spans the screen under the title row", async ({
  page,
}) => {
  await openPhone(page);
  await menuItem(page, "Find & Replace…");
  const bar = (await page.locator(".find-replace-bar").boundingBox())!;
  expect(bar).toMatchObject({ x: 0, y: 44, width: 430 });
  // 44pt to hit; the replace row opens under it as on the desktop.
  const close = (await page
    .getByRole("button", { name: "Close find bar" })
    .boundingBox())!;
  expect(close.height).toBeGreaterThanOrEqual(44);
  await page.locator(".find-replace-chevron").tap();
  await expect(page.locator(".find-replace-row")).toHaveCount(2);

  // The menu opens over the find bar.
  await page.locator(".window-menu-button").tap();
  const first = page.getByRole("menuitem", { name: "Documents" });
  const box = (await first.boundingBox())!;
  // What a tap on the first row would land on: the row, not the find bar.
  const hit = await page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest("[role=menuitem]")
        ?.textContent ?? null,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(hit).toBe("Documents");
});

test("a full-screen page covers the find bar but not its own alerts", async ({
  page,
}) => {
  await openPhone(page);
  await menuItem(page, "Find & Replace…");
  await menuItem(page, "Settings…");
  // Settings loads on first use: wait for it before checking.
  await expect(page.locator(".settings-panel")).toBeVisible();
  const hitAt = (x: number, y: number) =>
    page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest(".settings-panel, .find-replace-bar")?.className ?? null,
      { x, y },
    );
  // Where the find bar sits, under the title row: Settings is on top.
  expect(await hitAt(215, 66)).toContain("settings-panel");
  // A clear asks first, and the question is over Settings, not behind it.
  await page.getByRole("button", { name: "Privacy" }).tap();
  await page.getByRole("button", { name: "Clear" }).first().tap();
  const alert = page.getByRole("dialog", { name: "Clear Chat History" });
  await expect(alert).toBeVisible();
  const box = (await alert.boundingBox())!;
  expect(
    await page.evaluate(
      ({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".app-dialog"),
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    ),
  ).toBe(true);
});
