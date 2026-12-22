// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SettingsProvider, useSettings } from "../prefs/SettingsContext";
import { systemIpc, themes } from "../platform/ipc";
import { applyThemeChrome } from "../theme/theme-chrome";
import { applySystemTitleBar } from "../theme/system-title-bar";
import { AppearanceSync } from "../theme/apply-appearance";
vi.mock("../platform/ipc", () => ({
  ai: { setAiProxy: vi.fn().mockResolvedValue(null) },
  systemIpc: { titleBarColor: vi.fn() },
  themes: { loadThemeCss: vi.fn() },
}));
vi.mock("../platform/capabilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../platform/capabilities")>()),
  hasSystemTitleBarColor: true,
  hasDarkTitleBar: true,
  isIOSApp: false,
}));
vi.mock("../theme/theme-chrome", () => ({
  applyThemeChrome: vi.fn(),
  clearThemeChrome: () =>
    document.getElementById("textus-imported-chrome")?.remove(),
}));
function Controls() {
  const { setSettings } = useSettings();
  return (
    <>
      <button onClick={() => setSettings({ themeId: "default" })}>
        Default
      </button>
      <button onClick={() => setSettings({ theme: "dark" })}>Dark</button>
      <button onClick={() => setSettings({ frostedTitleBar: true })}>
        Frost
      </button>
      <button onClick={() => setSettings({ frostedTitleBar: false })}>
        Opaque
      </button>
      <button onClick={() => setSettings({ followSystemTitleBarColor: true })}>
        Follow
      </button>
      <button onClick={() => setSettings({ followSystemTitleBarColor: false })}>
        No follow
      </button>
      <button
        onClick={() =>
          setSettings({
            darkTitleBar: true,
            followSystemTitleBarColor: false,
            frostedTitleBar: false,
          })
        }
      >
        Dark bar
      </button>
      <button onClick={() => setSettings({ darkTitleBar: false })}>
        No dark bar
      </button>
    </>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(systemIpc.titleBarColor).mockResolvedValue("#0067c0");
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    clear: () => saved.clear(),
  });
  localStorage.setItem(
    "catvinci-settings",
    JSON.stringify({
      theme: "light",
      themeId: "sample",
      userThemes: [{ id: "sample", name: "Sample", hasDark: true }],
    }),
  );
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  document.getElementById("textus-custom-theme")?.remove();
  document.getElementById("textus-imported-chrome")?.remove();
  document.documentElement.removeAttribute("data-frosted-title-bar");
  document.documentElement.removeAttribute("data-dark-title-bar");
  applySystemTitleBar(null);
});
it("puts the frosted title bar choice on the page, and takes it off again", () => {
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  const root = document.documentElement;
  expect(root.hasAttribute("data-frosted-title-bar")).toBe(false);
  fireEvent.click(screen.getByText("Frost"));
  expect(root.getAttribute("data-frosted-title-bar")).toBe("");
  fireEvent.click(screen.getByText("Opaque"));
  expect(root.hasAttribute("data-frosted-title-bar")).toBe(false);
});
it("puts the system title bar colour on the page, over the frosted one", async () => {
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  const root = document.documentElement;
  fireEvent.click(screen.getByText("Frost"));
  expect(root.getAttribute("data-frosted-title-bar")).toBe("");
  fireEvent.click(screen.getByText("Follow"));
  await waitFor(() =>
    expect(root.getAttribute("data-system-title-bar")).toBe(""),
  );
  expect(root.hasAttribute("data-frosted-title-bar")).toBe(false);
  expect(root.style.getPropertyValue("--titlebar-bg")).toBe("rgb(0, 103, 192)");
  expect(root.style.getPropertyValue("--titlebar-text")).toBe(
    "rgb(255, 255, 255)",
  );
  fireEvent.click(screen.getByText("No follow"));
  expect(root.hasAttribute("data-system-title-bar")).toBe(false);
  expect(root.style.getPropertyValue("--titlebar-bg")).toBe("");
});
it("puts the dark title bar on the page, over the frosted one", () => {
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  const root = document.documentElement;
  fireEvent.click(screen.getByText("Frost"));
  expect(root.getAttribute("data-frosted-title-bar")).toBe("");
  fireEvent.click(screen.getByText("Dark bar"));
  expect(root.getAttribute("data-dark-title-bar")).toBe("");
  expect(root.hasAttribute("data-frosted-title-bar")).toBe(false);
  expect(root.hasAttribute("data-system-title-bar")).toBe(false);
  fireEvent.click(screen.getByText("No dark bar"));
  expect(root.hasAttribute("data-dark-title-bar")).toBe(false);
});
it("keeps the theme's bar when Windows isn't colouring title bars", async () => {
  vi.mocked(systemIpc.titleBarColor).mockResolvedValue(null);
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  const root = document.documentElement;
  fireEvent.click(screen.getByText("Follow"));
  await waitFor(() => expect(systemIpc.titleBarColor).toHaveBeenCalled());
  expect(root.hasAttribute("data-system-title-bar")).toBe(false);
});
it("applies imported chrome and removes both styles on returning to default", async () => {
  vi.mocked(themes.loadThemeCss).mockResolvedValue("body { color: green; }");
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  await waitFor(() =>
    expect(applyThemeChrome).toHaveBeenCalledWith(
      "body { color: green; }",
      false,
    ),
  );
  const derived = document.createElement("style");
  derived.id = "textus-imported-chrome";
  document.head.appendChild(derived);
  fireEvent.click(screen.getByText("Default"));
  expect(document.getElementById("textus-custom-theme")).toBeNull();
  expect(document.getElementById("textus-imported-chrome")).toBeNull();
});
it("injects the bundled GitHub theme without reading a user's theme files", async () => {
  localStorage.setItem(
    "catvinci-settings",
    JSON.stringify({ theme: "light", themeId: "github", userThemes: [] }),
  );
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  await waitFor(() => expect(applyThemeChrome).toHaveBeenCalled());
  expect(themes.loadThemeCss).not.toHaveBeenCalled();
  expect(document.documentElement.hasAttribute("data-content-theme")).toBe(
    false,
  );
  expect(document.documentElement.hasAttribute("data-user-theme")).toBe(true);
  // Vitest stubs CSS imports; content-themes.test.ts reads the bundled
  // stylesheet from disk. Here the point is that no user file was read.
  expect(document.getElementById("textus-custom-theme")).not.toBeNull();
});

it("does not let a late light-theme response replace a newer dark selection", async () => {
  let resolveLight!: (css: string) => void;
  vi.mocked(themes.loadThemeCss).mockImplementation((_id, variant) =>
    variant === "light"
      ? new Promise((resolve) => {
          resolveLight = resolve;
        })
      : Promise.resolve("body { color: white; }"),
  );
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  fireEvent.click(screen.getByText("Dark"));
  await waitFor(() =>
    expect(applyThemeChrome).toHaveBeenCalledWith(
      "body { color: white; }",
      true,
    ),
  );
  await act(async () => {
    resolveLight("body { color: black; }");
  });
  expect(document.getElementById("textus-custom-theme")?.textContent).toBe(
    "body { color: white; }",
  );
  expect(applyThemeChrome).toHaveBeenCalledTimes(1);
});
it("does not restore an import after switching to a built-in theme", async () => {
  let finish!: (css: string) => void;
  vi.mocked(themes.loadThemeCss).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <SettingsProvider>
      <AppearanceSync />
      <Controls />
    </SettingsProvider>,
  );
  fireEvent.click(screen.getByText("Default"));
  await act(async () => {
    finish("body { background: black; }");
  });
  expect(document.getElementById("textus-custom-theme")).toBeNull();
  expect(applyThemeChrome).not.toHaveBeenCalled();
});
