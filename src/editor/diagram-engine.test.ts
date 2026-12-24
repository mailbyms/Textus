// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mermaid = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(),
}));
vi.mock("mermaid", () => ({ default: mermaid }));

import { diagramRenderer, mermaidTheme } from "./diagram-engine";

const FLOW = "flowchart LR\n  A --> B";

beforeEach(() => {
  vi.clearAllMocks();
  mermaid.render.mockResolvedValue({ svg: '<svg id="m">m</svg>' });
});

describe("diagramRenderer", () => {
  it("draws a diagram with Mermaid", async () => {
    const draw = diagramRenderer({ width: 600 });
    expect(await draw(FLOW, "d1")).toEqual({
      svg: '<svg id="m">m</svg>',
      engine: "mermaid",
    });
  });

  it("draws a chart with its own renderer without touching Mermaid", async () => {
    const draw = diagramRenderer({ width: 600 });
    const { svg, engine } = await draw('{"data": [1, 2]}', "d1", "chart");
    expect(engine).toBe("chart");
    expect(svg).toContain('class="textus-chart"');
    expect(mermaid.render).not.toHaveBeenCalled();
    await expect(draw("{oops", "d2", "chart")).rejects.toThrow(
      "not valid JSON",
    );
  });

  it("throws when Mermaid can't draw the source", async () => {
    mermaid.render.mockRejectedValue(new Error("syntax"));
    await expect(
      diagramRenderer({ width: 600 })("flowchart LR\n  A -->", "d1"),
    ).rejects.toThrow("syntax");
  });

  it("sets Mermaid up once per pass, in the pass's palette", async () => {
    const draw = diagramRenderer({ width: 500, dark: true });
    await draw(FLOW, "d1");
    await draw("flowchart TB\n  X --> Y", "d2");
    expect(mermaid.initialize).toHaveBeenCalledTimes(1);
    expect(mermaid.initialize.mock.calls[0][0]).toMatchObject({
      theme: "dark",
      securityLevel: "strict",
    });
  });

  it("draws a light pass in Mermaid's coloured palette", async () => {
    const draw = diagramRenderer({ width: 500, dark: false });
    await draw(FLOW, "d1");
    expect(mermaid.initialize.mock.calls[0][0]).toMatchObject({
      theme: "default",
    });
  });

  it("draws in the palette the page's --doc-mermaid-theme names", async () => {
    document.body.style.setProperty("--doc-mermaid-theme", "forest");
    try {
      await diagramRenderer({ width: 500 })(FLOW, "d1");
      expect(mermaid.initialize.mock.calls[0][0]).toMatchObject({
        theme: "forest",
      });
    } finally {
      document.body.style.removeProperty("--doc-mermaid-theme");
    }
  });
});

describe("mermaidTheme", () => {
  afterEach(() => {
    document.body.style.removeProperty("--doc-mermaid-theme");
  });

  it("gives the light appearance Mermaid's coloured palette", () => {
    expect(mermaidTheme(false)).toBe("default");
  });

  it("gives the dark appearance Mermaid's dark palette", () => {
    expect(mermaidTheme(true)).toBe("dark");
  });

  it("takes --doc-mermaid-theme from the page's CSS in either appearance", () => {
    document.body.style.setProperty("--doc-mermaid-theme", " Neo ");
    expect(mermaidTheme(false)).toBe("neo");
    expect(mermaidTheme(true)).toBe("neo");
  });

  it("ignores a theme Mermaid does not know, or turning its colours off", () => {
    document.body.style.setProperty("--doc-mermaid-theme", "vibrant");
    expect(mermaidTheme(false)).toBe("default");
    expect(mermaidTheme(true)).toBe("dark");
    document.body.style.setProperty("--doc-mermaid-theme", "null");
    expect(mermaidTheme(false)).toBe("default");
  });
});
