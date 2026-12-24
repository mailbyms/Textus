/**
 * The UI languages, in the order the language pickers list them. "zh" is
 * Simplified Chinese, kept as the code saved settings already use.
 */
export const LANGS = ["en", "zh"] as const;

export type Lang = (typeof LANGS)[number];

/** Each language's name in that language, so a user finds their own. */
export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  zh: "简体中文",
};

/** The BCP 47 tag for a UI language: `<html lang>`, which the CSS :lang()
 *  font stacks key off, and the locale for dates and numbers. The boot
 *  script has a copy of this mapping. */
export function localeOf(lang: Lang): string {
  return lang === "zh" ? "zh-CN" : lang;
}

export function isLang(value: unknown): value is Lang {
  return (LANGS as readonly unknown[]).includes(value);
}

/** The UI language for an OS locale, English when the app lacks it. Chinese
 *  gets Simplified Chinese whatever its script or region. */
export function detectLang(locale: string): Lang {
  const tag = locale.toLowerCase().replace(/_/g, "-");
  const [primary] = tag.split("-");
  return isLang(primary) ? primary : "en";
}
