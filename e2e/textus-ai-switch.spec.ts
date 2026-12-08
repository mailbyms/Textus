import { expect, test, type Page } from "@playwright/test";
import { emit, openApp, openPhone, pasteMarkdown, PHONE, END } from "./helpers";

/**
 * Textus AI's switch on the window bar's AI button: off, nothing of it runs
 * and no request reaches an AI service; each feature keeps its own setting.
 */

/** The commands that send something to an AI service. */
const PROVIDER_COMMANDS = [
  "ai_complete",
  "ai_grammar_check",
  "ai_agent_message",
  "fetch_agent_models",
  "learn_style",
  "fetch_custom_models",
  "test_custom_endpoint",
];

/** The provider requests the app has made since it started. */
const providerRequests = (page: Page) =>
  page.evaluate(
    (commands) =>
      (
        window as unknown as { __devStorage: { log: string[] } }
      ).__devStorage.log.filter((cmd) => commands.includes(cmd)),
    PROVIDER_COMMANDS,
  );

/** The window bar's one AI button: the panel while Textus AI is on, and
 *  nothing at all while it is off - the master switch is in Settings and in
 *  the menu. */
const aiButton = (page: Page) => page.locator(".window-bar .window-bar-toggle");
const panelButton = (page: Page) =>
  page.locator('.window-bar-toggle[aria-label="Textus AI"]');

async function turnOff(page: Page) {
  await aiButton(page).click({ button: "right" });
  await page.getByRole("menuitem", { name: "关闭 Textus AI" }).click();
  await expect(aiButton(page)).toHaveCount(0);
}

async function turnOn(page: Page) {
  await emit(page, "menu-toggle-textus-ai");
  await expect(aiButton(page)).toBeVisible();
}

const savedSetting = (page: Page, key: string) =>
  page.evaluate(
    (k) => JSON.parse(localStorage.getItem("catvinci-settings") ?? "{}")[k],
    key,
  );

async function typeAtEnd(page: Page, text: string, typed: string) {
  await pasteMarkdown(page, text);
  await page.locator(".milkdown p", { hasText: text }).click();
  await page.keyboard.press(END);
  await page.keyboard.type(typed);
}

test("the AI button turns Textus AI off from its right-click menu, and goes with it", async ({
  page,
}) => {
  await openApp(page);
  const button = aiButton(page);
  await expect(button).toHaveAccessibleDescription(
    /^Textus AI \(.+L\) · 右键可暂停或关闭$/,
  );
  await expect(button.locator("svg path")).toHaveCount(1);

  await turnOff(page);
  // Off, the corner is empty: no struck-through mark, no menu to open.
  await expect(button).toHaveCount(0);
  await expect(page.locator(".agent-panel-view")).toHaveCount(0);
  expect(await savedSetting(page, "textusAi")).toBe(false);
  expect(await savedSetting(page, "textusAiResumeAt")).toBe(null);

  await turnOn(page);
  await expect(panelButton(page)).toBeVisible();
  await panelButton(page).click();
  await expect(page.locator(".agent-panel-view")).toBeVisible();
});

test("a pause turns Textus AI off for an hour, and it comes back by itself", async ({
  page,
}) => {
  await page.clock.install();
  await openApp(page);
  await aiButton(page).click({ button: "right" });
  await page.getByRole("menuitem", { name: "暂停 1 小时" }).click();
  await expect(aiButton(page)).toHaveCount(0);
  expect(await savedSetting(page, "textusAiResumeAt")).toEqual(
    expect.any(Number),
  );

  await page.clock.fastForward(60 * 60 * 1000);
  await expect(aiButton(page)).toBeVisible();
  expect(await savedSetting(page, "textusAi")).toBe(true);
  expect(await savedSetting(page, "textusAiResumeAt")).toBe(null);
});

test("a pause that ran out while Textus was closed is over at launch", async ({
  page,
}) => {
  await openApp(page, {
    settings: { textusAi: false, textusAiResumeAt: Date.now() - 1000 },
  });
  await expect(panelButton(page)).toBeVisible();
});

test("while Textus AI is off, no request reaches an AI service, from launch on", async ({
  page,
}) => {
  // Debounces are passed by moving the clock on, not by waiting.
  await page.clock.install();
  // Grammar check off by its own switch: it has to stay off when Textus AI
  // comes back on.
  await openApp(page, {
    settings: { textusAi: false, enableGrammarCheck: false },
  });
  await expect(aiButton(page)).toHaveCount(0);

  // Typing, which would ask for a completion and a grammar check.
  await typeAtEnd(page, "The keeper woke before dawn", " and the sea");
  // Every AI shortcut: completion, grammar check, Quick Ask, the panel.
  await page.keyboard.press("ControlOrMeta+Shift+Space");
  await page.keyboard.press("ControlOrMeta+Shift+G");
  await page.keyboard.press("ControlOrMeta+Shift+K");
  await page.keyboard.press("ControlOrMeta+Shift+L");
  // The right-click menu offers none of Textus AI's items.
  await page.locator(".milkdown p", { hasText: "The keeper" }).click({
    button: "right",
  });
  const menu = page.locator(".context-menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByText("立即触发续写")).toHaveCount(0);
  await expect(menu.getByText("立即检查语法")).toHaveCount(0);
  await expect(menu.getByText("询问 AI…")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Settings › Textus AI shows only the switch, so nothing there asks for
  // a model list either.
  await emit(page, "menu-open-settings");
  await page.locator(".settings-nav-item", { hasText: "Textus AI" }).click();
  await expect(
    page.getByRole("checkbox", { name: "开启 Textus AI" }),
  ).not.toBeChecked();
  await expect(
    page.getByText("已关闭：不会向任何 AI 服务发送内容。"),
  ).toBeVisible();
  await expect(page.getByText("连接", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Past both debounces (completion 450 ms, grammar check 1.5 s).
  await page.clock.fastForward(2000);
  expect(await providerRequests(page)).toEqual([]);
  await expect(page.locator(".ghost-text")).toHaveCount(0);
  await expect(page.locator(".agent-panel-view")).toHaveCount(0);
  await expect(page.locator(".inline-chat")).toHaveCount(0);

  // Back on: completion works again, and the grammar check keeps its own
  // "off".
  await turnOn(page);
  await page.locator(".milkdown p", { hasText: "The keeper" }).click();
  await page.keyboard.press(END);
  await page.keyboard.type(" was calm");
  await expect(page.locator(".ghost-text")).toBeVisible();
  await page.clock.fastForward(2000);
  const requests = await providerRequests(page);
  expect(requests).toContain("ai_complete");
  expect(requests).not.toContain("ai_grammar_check");
});

test("turning Textus AI off clears what it showed and stops a running reply", async ({
  page,
}) => {
  await openApp(page, { storage: { "textus-agent-panel-open": "1" } });
  // A reply that never ends until it is cancelled.
  await page.evaluate(() => {
    const w = window as unknown as {
      __TAURI_INTERNALS__: {
        invoke: (cmd: string, args?: unknown) => Promise<unknown>;
      };
      __cancelled: string[];
    };
    const original = w.__TAURI_INTERNALS__.invoke;
    const pending = new Map<string, (reason: unknown) => void>();
    w.__cancelled = [];
    w.__TAURI_INTERNALS__.invoke = (cmd, args) => {
      const { requestId, onEvent } = (args ?? {}) as {
        requestId?: string;
        onEvent?: { onmessage?: (event: unknown) => void };
      };
      if (cmd === "ai_agent_message" && requestId) {
        onEvent?.onmessage?.({ type: "delta", text: "A first sentence." });
        return new Promise((_, reject) => pending.set(requestId, reject));
      }
      if (cmd === "ai_cancel" && requestId) {
        w.__cancelled.push(requestId);
        pending.get(requestId)?.("cancelled");
      }
      return original(cmd, args);
    };
  });
  const composer = page.locator(".agent-panel-view textarea");
  await composer.fill("Tighten the opening.");
  await composer.press("Enter");
  await expect(page.locator(".agent-panel-view")).toContainText(
    "A first sentence.",
  );

  // The completion on offer goes too.
  await typeAtEnd(page, "The plan", " works");
  await expect(page.locator(".ghost-text")).toBeVisible();

  await turnOff(page);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __cancelled: string[] }).__cancelled,
      ),
    )
    .toHaveLength(1);
  await expect(page.locator(".ghost-text")).toHaveCount(0);
  await expect(page.locator(".agent-panel-view")).toHaveCount(0);

  // On again, the conversation is where it stopped, as Stop leaves it.
  await turnOn(page);
  await panelButton(page).click();
  await expect(page.locator(".agent-panel-view")).toContainText(
    "Tighten the opening.",
  );
  await expect(page.locator(".agent-panel-view")).toContainText(
    "A first sentence.",
  );
});

test("the menu and the shortcut turn it off and on too", async ({ page }) => {
  await openApp(page, {
    settings: {
      shortcuts: { toggleTextusAi: "mod+alt+a" },
    },
  });
  await page.locator(".milkdown").click();
  await page.keyboard.press("ControlOrMeta+Alt+A");
  await expect(aiButton(page)).toHaveCount(0);
  // The iPhone's menu, as the backend sends it.
  await emit(page, "menu-toggle-textus-ai");
  await expect(aiButton(page)).toBeVisible();
});

test("the popped-out AI window says it is off and turns it back on", async ({
  page,
}) => {
  await openApp(page);
  const chat = await page.context().newPage();
  await chat.addInitScript(() => {
    (window as unknown as { __devInvokeResults: unknown }).__devInvokeResults =
      {
        take_chat_handoff: {
          editorLabel: "main",
          state: {
            context: {
              document: "",
              selectedText: "",
              selectionMarkdown: "",
              docPath: null,
              docTitle: "Untitled",
              editorLabel: "main",
            },
            conversationId: "c1",
            turns: [],
            statuses: {},
          },
        },
      };
  });
  await chat.goto("/?view=chat");
  await expect(chat.locator(".chat-window-body textarea")).toBeVisible();

  // Turned off in the main window: the chat window follows.
  await turnOff(page);
  await expect(chat.locator(".chat-window-ai-off")).toContainText(
    "Textus AI 已关闭",
  );
  await expect(chat.locator(".chat-window-body")).toHaveCount(0);

  await chat.locator(".chat-window-ai-off button").click();
  await expect(chat.locator(".chat-window-body textarea")).toBeVisible();
  // The main window's button comes back with it.
  await expect(aiButton(page)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use(PHONE);

  test("off, the title row has nothing of it; on, the capsule", async ({
    page,
  }) => {
    await openPhone(page, { settings: { textusAi: false } });
    await expect(aiButton(page)).toHaveCount(0);
    await expect(page.locator(".page-switch")).toHaveCount(0);
    await emit(page, "menu-toggle-textus-ai");
    await expect(page.locator(".page-switch")).toBeVisible();
  });
});
