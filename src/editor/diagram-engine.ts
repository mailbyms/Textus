// How a ```mermaid block becomes a picture: through Mermaid, loaded only
// when a diagram is first drawn.

import { lazyModule } from "../lazy/lazy-module";

export type MermaidApi = (typeof import("mermaid"))["default"];
/** The theme names Mermaid itself knows. */
type MermaidThemeName = NonNullable<
  Parameters<MermaidApi["initialize"]>[0]["theme"]
>;
const mermaidModule = lazyModule("mermaid", () =>
  import("mermaid").then(({ default: mermaid }) => mermaid),
);

/** Mermaid, loaded the first time a diagram is drawn. */
export function loadMermaid(): Promise<MermaidApi> {
  return mermaidModule.load();
}

/** Mermaid's built-in themes: a --doc-mermaid-theme naming anything else
 *  would fail every render, so it falls back to the choice below. */
const MERMAID_THEMES: readonly MermaidThemeName[] = [
  "default",
  "neutral",
  "dark",
  "forest",
  "base",
  "neo",
  "redux",
  "neo-dark",
  "redux-dark",
  "redux-color",
  "redux-dark-color",
];

/** The Mermaid theme for the page: what an imported theme or the user's CSS
 *  sets as --doc-mermaid-theme when it names one Mermaid knows, else "dark"
 *  in the dark appearance and Mermaid's own coloured "default" in the light.
 *  Read on `body`, so a theme may set the variable on it or on the root. */
export function mermaidTheme(dark = appearanceIsDark()): MermaidThemeName {
  const chosen = getComputedStyle(document.body)
    .getPropertyValue("--doc-mermaid-theme")
    .trim()
    .toLowerCase();
  return (MERMAID_THEMES as readonly string[]).includes(chosen)
    ? (chosen as MermaidThemeName)
    : dark
      ? "dark"
      : "default";
}

// Re-applied before every pass because the width follows the text column:
// Gantt charts laid out offscreen at 1200px and scaled down are unreadable.
// "strict" is stated because the SVG lands in the editor as innerHTML.
export function configureMermaid(
  mermaid: MermaidApi,
  width: number,
  fontFamily?: string,
  dark = appearanceIsDark(),
): void {
  mermaid.initialize({
    startOnLoad: false,
    theme: mermaidTheme(dark),
    ...(fontFamily ? { fontFamily, themeVariables: { fontFamily } } : {}),
    securityLevel: "strict",
    // A broken diagram must not draw mermaid's "Syntax error" bomb into a
    // node of its own: render() throws, and the caller keeps the source.
    suppressErrorRendering: true,
    gantt: {
      useWidth: Math.max(320, Math.round(width)),
      fontSize: 13,
      sectionFontSize: 13,
      barHeight: 22,
      barGap: 6,
      // Full dates overlap at column width; a diagram's own axisFormat still wins.
      axisFormat: "%m-%d",
    },
  });
}

/** Whether the app shows its dark appearance: the explicit choice, else the
 *  system's. */
export function appearanceIsDark(): boolean {
  // A one-design imported theme shows its light page in either appearance.
  if (document.documentElement.hasAttribute("data-light-page")) return false;
  const chosen = document.documentElement.getAttribute("data-theme");
  if (chosen === "dark") return true;
  if (chosen === "light") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

/**
 * mermaid.render, minus the temporary `#d<id>` node it leaves in <body> on a
 * failure, which gave the window a second scrollbar.
 */
export async function renderMermaid(
  mermaid: MermaidApi,
  id: string,
  code: string,
): Promise<string> {
  try {
    const { svg } = await mermaid.render(id, code);
    return svg;
  } finally {
    document.getElementById(`d${id}`)?.remove();
    document.getElementById(id)?.remove();
  }
}

export interface DiagramLayout {
  /** The width to lay a diagram out at, in CSS px. */
  width: number;
  fontFamily?: string;
  /** Mermaid's palette: dark for the dark appearance, otherwise its own. */
  dark?: boolean;
}

export interface DrawnDiagram {
  svg: string;
  /** A chart has its own renderer; diagrams are drawn by Mermaid. */
  engine: "mermaid" | "chart";
}

type ChartApi = typeof import("./chart/chart-svg");
const chartModule = lazyModule("chart", () => import("./chart/chart-svg"));

/** The ```chart renderer, loaded the first time a chart is drawn. */
export function loadChart(): Promise<ChartApi> {
  return chartModule.load();
}

/** A ```chart block's SVG; throws when its spec is wrong. */
export async function drawChart(
  code: string,
  layout: DiagramLayout,
): Promise<DrawnDiagram> {
  const chart = await loadChart();
  return { svg: chart.renderChart(code, layout), engine: "chart" };
}

/** The fenced-block languages drawn as pictures. */
export const DIAGRAM_LANGUAGES = ["mermaid", "chart"];

/**
 * A drawing function for one render pass: a chart by its own renderer; a
 * diagram by Mermaid, loaded only when first needed.
 */
export function diagramRenderer(
  layout: DiagramLayout,
  configure: (mermaid: MermaidApi) => void = (mermaid) =>
    configureMermaid(mermaid, layout.width, layout.fontFamily, layout.dark),
): (code: string, id: string, language?: string) => Promise<DrawnDiagram> {
  let mermaid: Promise<MermaidApi> | null = null;
  return async (code, id, language = "mermaid") => {
    if (language === "chart") return drawChart(code, layout);
    mermaid ??= loadMermaid().then((api) => {
      configure(api);
      return api;
    });
    const svg = await renderMermaid(await mermaid, id, code);
    return { svg, engine: "mermaid" };
  };
}
