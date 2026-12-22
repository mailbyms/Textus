/**
 * The "Follow system title bar color" option: paints the title strip with
 * the colour Windows puts on native title bars (the accent colour when
 * "Show accent color on title bars and window borders" is on).
 *
 * Rust reads the colour (commands/system_title_bar.rs); this module gives
 * its readable ink and puts the palette on the root for window-bar.css. The
 * boot script repeats the same palette for the first frame - keep
 * boot.js's applySystemTitleBar in step with `systemTitleBarPalette`. The
 * dark title bar shares these `--titlebar-*` properties (window-bar.css
 * maps its own tokens onto them).
 */

type RGB = readonly [number, number, number];
const WHITE: RGB = [255, 255, 255];
const INK: RGB = [26, 28, 34];

export const SYSTEM_TITLE_BAR_ATTR = "data-system-title-bar";

/** The CSS custom properties window-bar.css reads while the attribute is on. */
export const SYSTEM_TITLE_BAR_VARS = [
  "--titlebar-bg",
  "--titlebar-text",
  "--titlebar-muted",
  "--titlebar-hover",
  "--titlebar-divider",
] as const;

export interface SystemTitleBarPalette {
  background: string;
  text: string;
  muted: string;
  hover: string;
  divider: string;
}

function linear(value: number): number {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: RGB): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

const rgb = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const ink = (c: RGB, alpha: number) =>
  `rgb(${c[0]} ${c[1]} ${c[2]} / ${Math.round(alpha * 100)}%)`;

/** The palette for a `#rrggbb` title bar colour, choosing the ink with the
 *  better contrast against it (Windows itself picks white or dark text the
 *  same way). Null for anything that isn't that format. */
export function systemTitleBarPalette(
  hex: string,
): SystemTitleBarPalette | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!match) return null;
  const background: RGB = [
    parseInt(match[1], 16),
    parseInt(match[2], 16),
    parseInt(match[3], 16),
  ];
  const lum = luminance(background);
  const whiteContrast = 1.05 / (lum + 0.05);
  const inkContrast = (lum + 0.05) / (luminance(INK) + 0.05);
  const text = whiteContrast >= inkContrast ? WHITE : INK;
  return {
    background: rgb(background),
    text: rgb(text),
    muted: ink(text, 0.9),
    hover: ink(text, 0.18),
    divider: ink(text, 0.14),
  };
}

/** Puts the palette on the root and marks the bar, or clears both. */
export function applySystemTitleBar(palette: SystemTitleBarPalette | null) {
  const root = document.documentElement;
  if (!palette) {
    root.removeAttribute(SYSTEM_TITLE_BAR_ATTR);
    for (const name of SYSTEM_TITLE_BAR_VARS) root.style.removeProperty(name);
    return;
  }
  root.style.setProperty("--titlebar-bg", palette.background);
  root.style.setProperty("--titlebar-text", palette.text);
  root.style.setProperty("--titlebar-muted", palette.muted);
  root.style.setProperty("--titlebar-hover", palette.hover);
  root.style.setProperty("--titlebar-divider", palette.divider);
  root.setAttribute(SYSTEM_TITLE_BAR_ATTR, "");
}
