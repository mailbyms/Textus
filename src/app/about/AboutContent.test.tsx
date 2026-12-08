// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveStrings } from "../../i18n/strings";
import { AboutContent } from "./AboutContent";

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: () => Promise.resolve("1.0.4"),
}));
const t = resolveStrings("en");
afterEach(cleanup);

describe("About", () => {
  it("shows the app's version", async () => {
    render(<AboutContent t={t} />);
    expect(await screen.findByText("Version 1.0.4")).toBeInTheDocument();
  });

  it("shows nothing but the app and its version", () => {
    render(<AboutContent t={t} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByText("Textus")).toBeInTheDocument();
  });
});
