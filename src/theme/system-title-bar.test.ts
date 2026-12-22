// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  applySystemTitleBar,
  SYSTEM_TITLE_BAR_ATTR,
  systemTitleBarPalette,
} from "./system-title-bar";

afterEach(() => applySystemTitleBar(null));

describe("the system title bar palette", () => {
  it("puts white ink on a dark accent colour", () => {
    expect(systemTitleBarPalette("#0067c0")).toEqual({
      background: "rgb(0, 103, 192)",
      text: "rgb(255, 255, 255)",
      muted: "rgb(255 255 255 / 90%)",
      hover: "rgb(255 255 255 / 18%)",
      divider: "rgb(255 255 255 / 14%)",
    });
  });

  it("puts dark ink on a light accent colour", () => {
    const palette = systemTitleBarPalette("#ffd700");
    expect(palette?.background).toBe("rgb(255, 215, 0)");
    expect(palette?.text).toBe("rgb(26, 28, 34)");
    expect(palette?.muted).toBe("rgb(26 28 34 / 90%)");
  });

  it("rejects anything that isn't a #rrggbb colour", () => {
    expect(systemTitleBarPalette("")).toBeNull();
    expect(systemTitleBarPalette("#0067")).toBeNull();
    expect(systemTitleBarPalette("blue")).toBeNull();
  });
});

describe("applying the system title bar", () => {
  it("sets the palette and marks the bar, then clears both", () => {
    const root = document.documentElement;
    applySystemTitleBar(systemTitleBarPalette("#0067c0"));
    expect(root.getAttribute(SYSTEM_TITLE_BAR_ATTR)).toBe("");
    expect(root.style.getPropertyValue("--titlebar-bg")).toBe(
      "rgb(0, 103, 192)",
    );
    expect(root.style.getPropertyValue("--titlebar-divider")).toBe(
      "rgb(255 255 255 / 14%)",
    );
    applySystemTitleBar(null);
    expect(root.hasAttribute(SYSTEM_TITLE_BAR_ATTR)).toBe(false);
    expect(root.style.getPropertyValue("--titlebar-bg")).toBe("");
  });
});
