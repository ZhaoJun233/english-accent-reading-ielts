import raw from "./words.json";

type RawWord = {
  w: string; p: string; d: string[]; t: string[]; tag: string[];
  frq: number; col: number; ex: string; tier: 1 | 2 | 3; rank: number;
};

export type WordEntry = {
  word: string; phonetic: string; definitionsEn: string[]; definitionsZh: string[];
  tags: string[]; frq: number; collins: number; forms: { label: string; value: string }[];
  tier: 1 | 2 | 3; rank: number; pos: string[];
};

const labels: Record<string, string> = {
  p: "过去式", d: "过去分词", i: "现在分词", 3: "第三人称单数", s: "复数",
  r: "比较级", t: "最高级", 0: "原形", 1: "类别",
};
const english: Record<string, string> = { n: "n.", v: "v.", a: "adj.", s: "adj.", r: "adv." };

function parts(entry: RawWord) {
  const found = new Set<string>();
  for (const line of entry.t) {
    const prefix = line.match(/^(?:(?:n|vt|vi|v|adj|a|adv|prep|conj|pron|num|int|aux|art)\.[\s,&、]*)+/i)?.[0];
    for (const part of prefix?.toLowerCase().match(/[a-z]+\./g) ?? []) found.add(part === "a." ? "adj." : part);
  }
  if (!found.size) for (const line of entry.d) {
    const part = english[line.match(/^([nvasr])(?:\.|\s)/)?.[1] ?? ""];
    if (part) found.add(part);
  }
  return [...found];
}

export const WORDS: WordEntry[] = (raw as unknown as RawWord[]).map(entry => {
  const ipa = entry.p.trim().replace(/^\/|\/$/g, "");
  return {
    word: entry.w, phonetic: ipa ? `/${ipa}/` : "", definitionsEn: entry.d, definitionsZh: entry.t,
    tags: entry.tag, frq: entry.frq, collins: entry.col, tier: entry.tier, rank: entry.rank, pos: parts(entry),
    forms: entry.ex.split("/").flatMap(form => {
      const [code, value] = form.split(":");
      const label = labels[code ?? ""];
      return label && value ? [{ label, value }] : [];
    }),
  };
});

export const WORD_MAP = new Map(WORDS.map(entry => [entry.word, entry]));
