import { z } from "zod";

const text = z.string().trim().min(1);
const strings = z.array(text);
export const detail = z.object({
  phoneticUs: text, phoneticUk: text,
  senses: z.array(z.object({ pos: text, en: text, zh: text, exampleEn: text, exampleZh: text })).min(1).max(4),
  collocations: strings, rootAffixZh: text, sameRoot: strings,
  confusables: z.array(z.object({ word: text, noteZh: text })), pronunciationTipZh: text,
});
export const choice = z.number().int().min(0).max(3);
export const article = z.object({
  titleEn: text, titleZh: text, passageEn: text, passageZh: text,
  vocab: z.array(z.object({ word: text, zh: text })).min(1).max(8),
  questions: z.array(z.object({
    questionEn: text, questionZh: text, options: strings.length(4), answerIndex: choice, explanationZh: text,
  })).length(3),
});

const format = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" });
export const day = (time = Date.now()) => format.format(time);
