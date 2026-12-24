import { describe, expect, it } from "vitest";
import { detectLang, localeOf } from "./langs";

describe("detectLang", () => {
  it("reads any Chinese locale as Simplified Chinese", () => {
    expect(detectLang("zh-CN")).toBe("zh");
    expect(detectLang("zh")).toBe("zh");
    expect(detectLang("zh-SG")).toBe("zh");
    expect(detectLang("zh-Hans-HK")).toBe("zh");
    expect(detectLang("zh-TW")).toBe("zh");
    expect(detectLang("zh-HK")).toBe("zh");
    expect(detectLang("zh-MO")).toBe("zh");
    expect(detectLang("zh-Hant")).toBe("zh");
    expect(detectLang("zh_TW")).toBe("zh");
  });

  it("takes any region of the languages the app has", () => {
    expect(detectLang("en-GB")).toBe("en");
    expect(detectLang("en-US")).toBe("en");
  });

  it("falls back to English", () => {
    expect(detectLang("ja-JP")).toBe("en");
    expect(detectLang("ko-KR")).toBe("en");
    expect(detectLang("fr-CA")).toBe("en");
    expect(detectLang("it-IT")).toBe("en");
    expect(detectLang("")).toBe("en");
  });
});

it("gives Chinese the region that picks its glyphs", () => {
  expect(localeOf("zh")).toBe("zh-CN");
  expect(localeOf("en")).toBe("en");
});
