import { expect, test } from "@playwright/test";
import { emit, openApp } from "./helpers";

/**
 * textus.showFolder: once the sidebar's folder tree, gone with the tabs. A
 * plugin that asks for it - an import pointing at what it made - still finds
 * the command, and nothing happens.
 */

const HOST = `
exports.activate = function (ctx) {
  ctx.subscriptions.push(
    textus.commands.register("test.show.go", function () {
      return textus.commands.execute("textus.showFolder", "/work/notes/drafts");
    }),
    textus.commands.register("test.show.outside", function () {
      return textus.commands.execute("textus.showFolder", "/elsewhere");
    }),
  );
};
`;

const MANIFEST = {
  id: "test.show",
  name: "Show",
  version: "1.0.0",
  publisher: "test",
  description: "Shows a folder.",
  engines: { textus: "^1.3.0" },
  main: "host.js",
  activationEvents: ["*"],
  permissions: [],
  contributes: {
    commands: [
      { command: "test.show.go", title: "Show Drafts" },
      { command: "test.show.outside", title: "Show Elsewhere" },
    ],
  },
};

test("a plugin's ask to show a folder is accepted, and the window stays as it was", async ({
  page,
}) => {
  await page.addInitScript(
    ({ manifest, host }) => {
      if (window.top !== window) return;
      const w = window as unknown as Record<string, unknown>;
      w.__devPlugins = [
        {
          id: manifest.id,
          dir: "/plugins/test.show",
          manifest: JSON.stringify(manifest),
          dev: false,
          files: { "host.js": host },
        },
      ];
      w.__devPluginState = {
        allOn: true,
        plugins: { [manifest.id]: { enabled: true, granted: [] } },
      };
      w.__devFs = {
        "/work/notes/a.md": "# Alpha",
        "/work/notes/drafts/old.md": "# Old",
      };
      w.__devPickFolder = "/work/notes";
    },
    { manifest: MANIFEST, host: HOST },
  );
  await openApp(page, { settings: { language: "en" } });
  await emit(page, "menu-open-recent", "/work/notes/a.md");
  await expect(page.locator("h1")).toContainText("Alpha");
  const run = async (name: string) => {
    await page.keyboard.press("ControlOrMeta+Shift+P");
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
  };
  // Both are the plugin's commands, and both reach textus.showFolder.
  await run("Show Elsewhere");
  await run("Show Drafts");
  // Nothing opened, and the document on screen is still the one that was.
  await expect(page.locator("h1")).toContainText("Alpha");
});
