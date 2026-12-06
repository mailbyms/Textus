// @vitest-environment jsdom

import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { installTestLocalStorage } from "../dev/test-local-storage";
import { storeSidebarTab, storedSidebarTab } from "./sidebar-tab";

// No boot snapshot here: ui-state keeps the tab in localStorage.
const KEY = "textus-sidebar-tab";

beforeAll(installTestLocalStorage);
beforeEach(() => localStorage.clear());

describe("the remembered sidebar tab", () => {
  it("is Outline when nothing is stored", () => {
    expect(storedSidebarTab()).toBe("outline");
  });

  it("comes back as it was stored", () => {
    storeSidebarTab("outline");
    expect(localStorage.getItem(KEY)).toBe("outline");
    expect(storedSidebarTab()).toBe("outline");
    storeSidebarTab("outline");
    expect(storedSidebarTab()).toBe("outline");
  });

  it("is Outline when the stored tab is one this build doesn't have", () => {
    localStorage.setItem(KEY, "tree");
    expect(storedSidebarTab()).toBe("outline");
    localStorage.setItem(KEY, "");
    expect(storedSidebarTab()).toBe("outline");
  });
});

describe("the sidebar's tabs in the user's order", () => {
  it("keeps the order dragged, and puts a tab new since then after the one before it", async () => {
    const { orderTabs } = await import("./sidebar-tabs");
    const tabs = ["outline", "pages", "tasks"].map((id) => ({ id }));
    expect(orderTabs(tabs, ["pages", "outline"]).map((t) => t.id)).toEqual([
      "pages",
      "tasks",
      "outline",
    ]);
    expect(orderTabs(tabs, ["tasks", "outline"]).map((t) => t.id)).toEqual([
      "tasks",
      "outline",
      "pages",
    ]);
    expect(orderTabs(tabs, ["gone", "outline"]).map((t) => t.id)).toEqual([
      "outline",
      "pages",
      "tasks",
    ]);
  });
});
