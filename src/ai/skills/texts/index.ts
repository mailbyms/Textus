import type { Lang } from "../../../i18n/langs";
import { isLang } from "../../../i18n/langs";
import type { BuiltinSkillName, SkillText, SkillTexts } from "../builtin";
import en from "./en";
import zh from "./zh";

/** The built-in skills' labels, hints and aliases in every UI language. The
 *  type makes each file cover every skill. */
export const SKILL_TEXTS: Record<Lang, SkillTexts> = {
  en,
  zh,
};

/** A built-in's words in `lang` (English for an unknown code). */
export function skillText(lang: Lang, name: BuiltinSkillName): SkillText {
  return SKILL_TEXTS[isLang(lang) ? lang : "en"][name];
}
