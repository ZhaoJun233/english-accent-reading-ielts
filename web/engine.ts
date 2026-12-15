import { z } from "zod";
import { WORD_MAP, WORDS, type WordEntry } from "../server/src/words";
import { article, choice, day, detail } from "./content";
import { getStateKey, stateChanged } from "./session";

const legacyKey = "echo-english:v1";
const intervals = [1, 3, 7, 15, 30, 60];
const shift = (date: string, days: number) => new Date(Date.parse(date + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
const count = z.number().int().nonnegative();
const timestamp = count.max(8640000000000000);
const settings = z.object({
  roundSize: z.literal([10, 15, 20, 30]), accent: z.enum(["us", "uk"]),
  rate: z.number().min(0.7).max(1.2), autoplay: z.boolean(),
});
const progress = z.object({
  stage: count.max(5), reps: count, lapses: count, dueDate: z.iso.date().nullable(), favorite: z.boolean(),
  firstSeenAt: timestamp.nullable(), lastSeenAt: timestamp.nullable(), masteredAt: timestamp.nullable(),
});
const counts = z.object({ total: count.positive(), remembered: count, forgotten: count, newCount: count, reviewCount: count });
const answersSchema = z.array(choice).length(3);
const database = z.object({
  settings, progress: z.record(z.string(), progress), dialogueCompletions: z.record(z.string(), count),
  sessions: z.array(z.object({ id: count, startedAt: timestamp, finished: counts.extend({ finishedAt: timestamp }).nullable() })),
  readings: z.array(article.extend({ id: count, topic: z.string(), createdAt: timestamp, answers: answersSchema.nullable(), score: count.nullable() })),
});
type Database = z.infer<typeof database>;
type Progress = z.infer<typeof progress>;
type Detail = z.infer<typeof detail>;
type Tier = WordEntry["tier"];
type WordRequest = { word: string };
type Empty = Record<string, never>;
type Grade = "again" | "hard" | "good" | "easy";
type Filters = { query?: string; tier?: 0 | Tier; exam?: "all" | "ielts" | "toefl"; page?: number; pageSize?: number;
  status?: "all" | "favorite" | ReturnType<typeof statusOf> };

function empty(): Database {
  return { settings: { roundSize: 20, accent: "us", rate: 0.95, autoplay: true }, progress: {}, sessions: [], readings: [], dialogueCompletions: {} };
}

function load() {
  try {
    const value = localStorage.getItem(getStateKey());
    return value ? database.parse(JSON.parse(value)) : empty();
  } catch { return empty(); }
}

const detailKey = (word: string) => `${getStateKey()}:enrich:${word}`;
function save(db: Database) {
  const value = JSON.stringify(db);
  try {
    try { localStorage.setItem(getStateKey(), value); }
    catch (error) {
      if (!(error instanceof DOMException) || error.name !== "QuotaExceededError") throw error;
      for (const name of Object.keys(localStorage).filter(name => name.startsWith(`${getStateKey()}:enrich:`)).slice(0, 50)) {
        localStorage.removeItem(name);
      }
      localStorage.setItem(getStateKey(), value);
    }
  } catch { throw new Error("保存失败，请检查浏览器的存储空间和设置。"); }
  stateChanged();
}

function cached(word: string) {
  try {
    const value = localStorage.getItem(detailKey(word));
    return value ? detail.parse(JSON.parse(value)) : null;
  } catch { return null; }
}

function requireWord(input: string) {
  const entry = WORD_MAP.get(input.trim().toLowerCase());
  if (!entry) throw new Error("词库中没有这个单词，请检查拼写。");
  return entry;
}

function edit(db: Database, word: string): Progress {
  if (!Object.hasOwn(db.progress, word)) db.progress[word] = {
    stage: 0, reps: 0, lapses: 0, dueDate: null, favorite: false, firstSeenAt: null, lastSeenAt: null, masteredAt: null,
  };
  return db.progress[word]!;
}

function statusOf(row: Progress | undefined, today: string): "new" | "mastered" | "learning" | "due" {
  if (!row?.reps) return "new";
  if (row.stage >= 5) return "mastered";
  return row.dueDate && row.dueDate <= today ? "due" : "learning";
}

function present(entry: WordEntry, row: Progress | undefined, today: string) {
  return { ...entry, status: statusOf(row, today), stage: row?.stage ?? 0, dueDate: row?.dueDate ?? null, favorite: row?.favorite ?? false };
}

function activity(db: Database, today: string) {
  const finished = db.sessions.flatMap(({ id, finished }) => finished ? [{ id, ...finished }] : [])
    .sort((left, right) => right.finishedAt - left.finishedAt);
  const days = new Map<string, number>();
  let todayRounds = 0;
  for (const row of finished) {
    const date = day(row.finishedAt);
    days.set(date, (days.get(date) ?? 0) + row.total);
    if (date === today) todayRounds++;
  }
  let streakDays = 0;
  for (let date = days.has(today) ? today : shift(today, -1); days.has(date); date = shift(date, -1)) streakDays++;
  return {
    stats: { todayRounds, todayWords: days.get(today) ?? 0, streakDays, totalRounds: finished.length },
    recentSessions: finished.slice(0, 7),
    last7Days: Array.from({ length: 7 }, (_, index) => {
      const date = shift(today, index - 6);
      return { date, words: days.get(date) ?? 0 };
    }),
  };
}

function updateWord(input: string, change: Grade | boolean) {
  const { word } = requireWord(input);
  const db = load();
  const row = edit(db, word);
  const now = Date.now();
  const today = day(now);
  let days: number;
  if (typeof change === "boolean") {
    row.stage = change ? 5 : 2;
    days = change ? 60 : 1;
    row.reps = Math.max(row.reps, 1);
    row.masteredAt = change ? now : null;
  } else {
    const delta = { again: -1, hard: 0, good: 1, easy: 2 }[change];
    row.stage = Math.max(0, Math.min(5, row.stage + delta));
    const interval = intervals[row.stage]!;
    days = change === "again" ? 1 : change === "hard" ? Math.max(1, Math.round(interval / 2)) : interval;
    row.reps++;
    if (change === "again") row.lapses++;
    row.masteredAt = row.stage === 5 ? row.masteredAt ?? now : null;
  }
  row.firstSeenAt ??= now;
  row.lastSeenAt = now;
  row.dueDate = shift(today, days);
  save(db);
  return { word, stage: row.stage, dueDate: row.dueDate, status: statusOf(row, today) };
}

async function post(path: string, body: unknown) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 80_000);
  try {
    const response = await fetch(`/api/ai/${path}`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) throw new Error("生成失败，请稍后重试。");
    return await response.json();
  } finally { clearTimeout(timer); }
}

function findReading(db: Database, id: number) {
  const row = db.readings.find(item => item.id === id);
  if (!row) throw new Error("找不到这篇短文，请重新选择。");
  return row;
}

function presentReading(row: Database["readings"][number]) {
  return { ...row, vocab: row.vocab.map(item => ({ ...item, inBook: WORD_MAP.has(item.word.toLowerCase()) })) };
}

export const actions = {
  getHome(_args: Empty) {
    const db = load();
    const today = day();
    const tiers = ([1, 2, 3] as const).map(tier => ({ tier, total: 0, learned: 0, mastered: 0 }));
    const history = activity(db, today);
    const stats = { ...history.stats, total: WORDS.length, learned: 0, mastered: 0, dueToday: 0, favorites: 0, newRemaining: 0 };
    for (const entry of WORDS) {
      const row = db.progress[entry.word];
      const group = tiers[entry.tier - 1]!;
      group.total++;
      if (row?.favorite) stats.favorites++;
      const state = statusOf(row, today);
      if (state === "new") stats.newRemaining++;
      else { stats.learned++; group.learned++; }
      if (state === "mastered") { stats.mastered++; group.mastered++; }
      if (state === "due") stats.dueToday++;
    }
    return { ...history, stats, tiers, settings: db.settings, dialogueCompletions: db.dialogueCompletions };
  },

  startRound(_args: Empty) {
    const db = load();
    const today = day();
    const { roundSize } = db.settings;
    const fresh = WORDS.filter(entry => !db.progress[entry.word]?.reps);
    const due = Object.entries(db.progress).filter(([word, row]) => WORD_MAP.has(word) && statusOf(row, today) === "due")
      .sort(([, left], [, right]) => left.dueDate!.localeCompare(right.dueDate!) || left.stage - right.stage);
    const takeNew = Math.min(fresh.length, roundSize - Math.min(due.length, Math.floor(roundSize * 0.45)));
    const takeDue = Math.min(due.length, roundSize - takeNew);
    const order: { entry: WordEntry; kind: "new" | "review" }[] = [];
    let nextNew = 0;
    let nextDue = 0;
    while (nextNew < takeNew || nextDue < takeDue) {
      for (let slot = 0; slot < 2 && nextNew < takeNew; slot++) order.push({ entry: fresh[nextNew++]!, kind: "new" });
      if (nextDue < takeDue) order.push({ entry: requireWord(due[nextDue++]![0]), kind: "review" });
    }
    const sessionId = db.sessions.length + 1;
    db.sessions.push({ id: sessionId, startedAt: Date.now(), finished: null });
    save(db);
    return { sessionId, counts: { new: takeNew, review: takeDue, dueTotal: due.length, newRemaining: fresh.length },
      queue: order.map(({ entry, kind }) => ({ kind, word: present(entry, db.progress[entry.word], today), enrichment: cached(entry.word) })) };
  },

  gradeWord({ word, grade }: WordRequest & { grade: Grade }) { return updateWord(word, grade); },
  setWordMastered({ word, mastered }: WordRequest & { mastered: boolean }) { return updateWord(word, mastered); },

  finishSession({ sessionId, ...values }: { sessionId: number } & z.infer<typeof counts>) {
    const db = load();
    if (!counts.safeParse(values).success || values.total !== values.remembered + values.forgotten || values.total !== values.newCount + values.reviewCount) throw new Error("本轮统计不一致。");
    const session = db.sessions.find(item => item.id === sessionId);
    if (!session) throw new Error("找不到本轮学习记录。");
    session.finished = { ...values, finishedAt: session.finished?.finishedAt ?? Date.now() };
    save(db);
    return activity(db, day()).stats;
  },

  listWords({ query = "", tier = 0, exam = "all", status = "all", page: requested = 1, pageSize = 20 }: Filters) {
    const db = load();
    const today = day();
    const search = query.trim().toLowerCase();
    const matches = WORDS.filter(entry => {
      if (tier && entry.tier !== tier) return false;
      if (exam !== "all" && !entry.tags.includes(exam)) return false;
      if (search && !entry.word.includes(search) && !entry.definitionsZh.some(line => line.includes(search))) return false;
      const row = db.progress[entry.word];
      return status === "favorite" ? row?.favorite : status === "all" || statusOf(row, today) === status;
    });
    const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
    const page = Math.min(requested, pageCount);
    const items = matches.slice((page - 1) * pageSize, page * pageSize).map(entry => present(entry, db.progress[entry.word], today));
    return { items, total: matches.length, page, pageCount };
  },

  getWord({ word }: WordRequest) {
    const entry = requireWord(word);
    return { word: present(entry, load().progress[entry.word], day()), enrichment: cached(entry.word) };
  },

  async enrichWords({ words }: { words: string[] }) {
    const unique = [...new Set(words.map(word => word.trim().toLowerCase()))];
    const results: Record<string, Detail> = Object.create(null);
    const missing: string[] = [];
    for (const word of unique) {
      if (!WORD_MAP.has(word)) continue;
      const value = cached(word);
      if (value) results[word] = value;
      else missing.push(word);
    }
    await Promise.all([missing.slice(0, 4), missing.slice(4, 8)].filter(batch => batch.length).map(async batch => {
      const hints = batch.map(word => (requireWord(word).definitionsZh[0] ?? "").slice(0, 200));
      try {
        const data = z.object({ results: z.record(z.string(), detail) }).parse(await post("enrich", { words: batch, hints }));
        for (const word of batch) {
          const value = data.results[word];
          if (!value) continue;
          results[word] = value;
          try { localStorage.setItem(detailKey(word), JSON.stringify(value)); } catch {}
        }
      } catch { return; }
    }));
    return { results, failed: unique.filter(word => !results[word]) };
  },

  toggleFavorite({ word: input }: WordRequest) {
    const { word } = requireWord(input);
    const db = load();
    const row = edit(db, word);
    row.favorite = !row.favorite;
    save(db);
    return { word, favorite: row.favorite };
  },

  updateSettings(patch: Partial<Database["settings"]>) {
    const db = load();
    db.settings = settings.parse({ ...db.settings, ...patch });
    save(db);
    return db.settings;
  },

  async generateReading({ topic, level }: { topic: string; level: Tier }) {
    const recent = Object.entries(load().progress).filter(([word, row]) => {
      const entry = WORD_MAP.get(word);
      return row.lastSeenAt !== null && entry && Math.abs(entry.tier - level) <= 1;
    }).sort(([, left], [, right]) => right.lastSeenAt! - left.lastSeenAt!);
    const targets = new Set(recent.slice(0, 8).map(([word]) => word));
    const core = WORDS.filter(entry => entry.tier === 1);
    const offset = Math.floor(Date.parse(day()) / 86400000) * 8;
    for (let index = 0; targets.size < 8; index++) targets.add(core[(offset + index) % core.length]!.word);
    let content: z.infer<typeof article>;
    try { content = article.parse(await post("reading", { topic, level, targets: [...targets] })); }
    catch { throw new Error("短文生成失败，请稍后重试。"); }
    const db = load();
    const row = { ...content, id: db.readings.length + 1, topic, createdAt: Date.now(), answers: null, score: null };
    db.readings.unshift(row);
    save(db);
    return presentReading(row);
  },

  listReadings(_args: Empty) {
    return load().readings.slice(0, 10).map(({ id, topic, titleEn, titleZh, createdAt, score, questions }) =>
      ({ id, topic, titleEn, titleZh, createdAt, score, totalQuestions: questions.length }));
  },
  getReading({ id }: { id: number }) { return presentReading(findReading(load(), id)); },
  submitReading({ id, answers }: { id: number; answers: number[] }) {
    const db = load();
    const row = findReading(db, id);
    row.answers = answersSchema.parse(answers);
    const correct = row.questions.map((question, index) => question.answerIndex === answers[index]);
    row.score = correct.filter(Boolean).length;
    save(db);
    return { score: row.score, correct };
  },
  completeDialogue({ sceneId: input }: { sceneId: string }) {
    const sceneId = input.trim();
    const db = load();
    const completions = (Object.hasOwn(db.dialogueCompletions, sceneId) ? db.dialogueCompletions[sceneId]! : 0) + 1;
    db.dialogueCompletions = { ...db.dialogueCompletions, [sceneId]: completions };
    save(db);
    return { sceneId, completions };
  },
  resetProgress(_args: Empty) {
    save({ ...empty(), settings: load().settings });
    return { ok: true as const };
  },
};
