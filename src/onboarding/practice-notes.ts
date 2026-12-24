import type { Lang } from "../i18n/strings";

/**
 * The tour's practice document: a short public-domain excerpt quoted
 * verbatim, then the learner's own wordy notes. AI lessons only ever rework
 * the notes, never the classic.
 */
export interface PracticeNotes {
  /** The level-one heading the WYSIWYG lesson has the learner type. */
  title: string;
  /** Everything under it. No level-one heading, list, table, inline mark or
   *  link of its own: those are what the writing lessons ask the learner to add. */
  body: string;
}

const NOTES: Record<Lang, PracticeNotes> = {
  en: {
    title: "Notes on Hamlet",
    body: `## Act III, Scene 1

> To be, or not to be, that is the question:\\
> Whether ’tis nobler in the mind to suffer\\
> The slings and arrows of outrageous fortune,\\
> Or to take arms against a sea of troubles,\\
> And by opposing end them?

## My notes

Hamlet's question is not really only about whether to live or to die, if you think about it.

In the end, it seems to be the fear of what might come after death that is the thing that keeps him from acting.
`,
  },
  zh: {
    title: "《红楼梦》读书笔记",
    body: `## 第三回（节选）

> 黛玉一见，便吃一大惊，心下想道：“好生奇怪，倒象在那里见过一般，何等眼熟到如此！”

> 宝玉看罢，因笑道：“这个妹妹我曾见过的。”贾母笑道：“可又是胡说，你又何曾见过他？”

## 我的笔记

这一句其实是在呼应第一回的前世姻缘，可以说是全书爱情线的一个起点。

宝玉初见黛玉便觉似曾相识，作者就某种意义而言是借这句话点明了木石前盟。
`,
  },
};

export function practiceNotes(lang: Lang): PracticeNotes {
  return NOTES[lang];
}

/** Each language's first heading: if one is in the document, its notes
 *  are. */
const MARKERS = Object.values(NOTES).map((notes) =>
  notes.body.split("\n")[0].slice(3),
);

/** The practice document with the notes under what the learner wrote; an
 *  empty one gets their title too. Already there, it is returned as is. */
export function withPracticeNotes(
  markdown: string,
  notes: PracticeNotes,
): string {
  if (MARKERS.some((marker) => markdown.includes(marker))) return markdown;
  const own = markdown.trim();
  return own
    ? `${markdown.trimEnd()}\n\n${notes.body}`
    : `# ${notes.title}\n\n${notes.body}`;
}
