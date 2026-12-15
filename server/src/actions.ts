import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import * as schema from "./schema";
import { WORD_MAP, WORDS, type WordEntry } from "./words";

const { progress, sessions, settings, enrichment, readings, dialogueProgress } = schema;
const database = (ctx: Ctx) => ctx.db<typeof schema>();
type Db = ReturnType<typeof database>;
type Progress = typeof progress.$inferSelect;
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" });
const day = (time = Date.now()) => dateFormat.format(time);
const shift = (date: string, days: number) => new Date(Date.parse(date + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
const intervals = [1, 3, 7, 15, 30, 60];
const text = z.string();
const strings = z.array(text);
const count = z.number().int().nonnegative();
const tier = z.literal([1, 2, 3]);
const status = z.enum(["new", "learning", "due", "mastered"]);
const wordRequest = z.object({ word: text.trim().min(1).toLowerCase() });
const stateOut = z.object({ word: text, stage: count, dueDate: text.nullable(), status });
const wordOut = stateOut.extend({
  phonetic: text, pos: strings, definitionsEn: strings, definitionsZh: strings, tags: strings,
  tier, rank: count, collins: z.number(), forms: z.array(z.object({ label: text, value: text })), favorite: z.boolean(),
});
const enrichmentOut = z.object({
  phoneticUs: text, phoneticUk: text,
  senses: z.array(z.object({ pos: text, en: text, zh: text, exampleEn: text, exampleZh: text })).min(1).max(4),
  collocations: strings, rootAffixZh: text, sameRoot: strings,
  confusables: z.array(z.object({ word: text, noteZh: text })), pronunciationTipZh: text,
});
type Enrichment = z.infer<typeof enrichmentOut>;
const settingsOut = z.object({
  roundSize: z.literal([10, 15, 20, 30]), accent: z.enum(["us", "uk"]),
  rate: z.number().min(0.7).max(1.2), autoplay: z.boolean(),
});
const settingsPatch = settingsOut.partial();
const totals = z.object({ total: count, learned: count, mastered: count });
const activityOut = z.object({ streakDays: count, todayWords: count });
const readingId = z.object({ id: count.positive() });
const choice = count.max(3);
const answers = z.array(choice).length(3);
const vocabulary = z.object({ word: text, zh: text });
const readingContent = z.object({
  titleEn: text, titleZh: text, passageEn: text, passageZh: text, vocab: z.array(vocabulary).min(1).max(8),
  questions: z.array(z.object({
    questionEn: text, questionZh: text, options: strings.length(4), answerIndex: choice, explanationZh: text,
  })).length(3),
});
const readingOut = readingContent.extend({
  id: count, topic: text, createdAt: count, answers: answers.nullable(), score: count.nullable(),
  vocab: z.array(vocabulary.extend({ inBook: z.boolean() })),
});

function requireWord(word: string) {
  const entry = WORD_MAP.get(word);
  if (!entry) throw new Error("词库中没有这个单词，请检查拼写。");
  return entry;
}

function statusOf(row: Progress | undefined, today: string): z.infer<typeof status> {
  if (!row?.reps) return "new";
  if (row.stage >= 5) return "mastered";
  return row.dueDate && row.dueDate <= today ? "due" : "learning";
}

function present(entry: WordEntry, row: Progress | undefined, today: string) {
  return {
    ...entry, status: statusOf(row, today), stage: row?.stage ?? 0,
    dueDate: row?.dueDate ?? null, favorite: row?.favorite ?? false,
  };
}

async function progressMap(db: Db) {
  const rows = await db.select().from(progress);
  return new Map(rows.map(row => [row.word, row]));
}

async function preferences(db: Db) {
  const rows = await db.select().from(settings);
  const values: z.infer<typeof settingsOut> = { roundSize: 20, accent: "us", rate: 0.95, autoplay: true };
  for (const row of rows) {
    try {
      const patch = settingsPatch.parse({ [row.key]: JSON.parse(row.value) });
      Object.assign(values, patch);
    } catch { continue; }
  }
  return values;
}

async function activity(db: Db, today: string) {
  const finished = await db.select().from(sessions).where(isNotNull(sessions.finishedAt)).orderBy(desc(sessions.finishedAt));
  const days = new Map<string, number>();
  let todayRounds = 0;
  for (const row of finished) {
    const date = day(row.finishedAt!);
    days.set(date, (days.get(date) ?? 0) + row.total);
    if (date === today) todayRounds++;
  }
  let streakDays = 0;
  for (let date = days.has(today) ? today : shift(today, -1); days.has(date); date = shift(date, -1)) streakDays++;
  return {
    stats: { todayRounds, todayWords: days.get(today) ?? 0, streakDays, totalRounds: finished.length },
    recentSessions: finished.slice(0, 7).map(row => ({ ...row, finishedAt: row.finishedAt! })),
    last7Days: Array.from({ length: 7 }, (_, index) => {
      const date = shift(today, index - 6);
      return { date, words: days.get(date) ?? 0 };
    }),
  };
}

async function cached(db: Db, words: string[]) {
  const results: Record<string, Enrichment> = Object.create(null);
  if (words.length) for (const row of await db.select().from(enrichment).where(inArray(enrichment.word, words))) {
    try { results[row.word] = enrichmentOut.parse(JSON.parse(row.data)); }
    catch { continue; }
  }
  return results;
}

async function loadReading(db: Db, id: number) {
  const [row] = await db.select().from(readings).where(eq(readings.id, id));
  if (!row) throw new Error("找不到这篇短文，请重新选择。");
  try {
    return {
      ...row, questions: readingContent.shape.questions.parse(JSON.parse(row.questions)),
      vocab: readingContent.shape.vocab.parse(JSON.parse(row.vocab)).map(item => ({ ...item, inBook: WORD_MAP.has(item.word.toLowerCase()) })),
      answers: row.answers ? answers.parse(JSON.parse(row.answers)) : null,
    };
  } catch { throw new Error("短文内容不完整，请重新选择或生成短文。"); }
}

export const Actions = {
  getHome: defineAction({
    description: "获取学习进度、连续天数、过去七天的记录、偏好和对话完成情况。",
    request: z.object({}),
    response: z.object({
      stats: totals.extend({ ...activityOut.shape, todayRounds: count, totalRounds: count, dueToday: count, newRemaining: count, favorites: count }),
      tiers: z.array(totals.extend({ tier })), settings: settingsOut, dialogueCompletions: z.record(text, count),
      recentSessions: z.array(z.object({ id: count, finishedAt: count, total: count, remembered: count, forgotten: count })),
      last7Days: z.array(z.object({ date: text, words: count })),
    }),
    async handler(ctx) {
      const db = database(ctx);
      const today = day();
      const rows = await progressMap(db);
      const tiers = ([1, 2, 3] as const).map(tier => ({ tier, total: 0, learned: 0, mastered: 0 }));
      const history = await activity(db, today);
      const stats = { ...history.stats, total: WORDS.length, learned: 0, mastered: 0, dueToday: 0, favorites: 0, newRemaining: 0 };
      for (const entry of WORDS) {
        const row = rows.get(entry.word);
        const group = tiers[entry.tier - 1]!;
        group.total++;
        if (row?.favorite) stats.favorites++;
        const state = statusOf(row, today);
        if (state === "new") stats.newRemaining++;
        else { stats.learned++; group.learned++; }
        if (state === "mastered") { stats.mastered++; group.mastered++; }
        if (state === "due") stats.dueToday++;
      }
      const scenes = await db.select().from(dialogueProgress);
      return { ...history, stats, tiers, settings: await preferences(db),
        dialogueCompletions: Object.fromEntries(scenes.map(scene => [scene.sceneId, scene.completions])),
      };
    },
  }),

  startRound: defineAction({
    description: "开始一轮穿插新词和到期单词的学习。",
    request: z.object({}),
    response: z.object({
      sessionId: count, queue: z.array(z.object({ word: wordOut, kind: z.enum(["new", "review"]), enrichment: enrichmentOut.nullable() })),
      counts: z.object({ new: count, review: count, dueTotal: count, newRemaining: count }),
    }),
    async handler(ctx) {
      const db = database(ctx);
      const today = day();
      const { roundSize } = await preferences(db);
      const rows = await progressMap(db);
      const fresh = WORDS.filter(entry => !rows.get(entry.word)?.reps);
      const due = [...rows.values()].filter(row => WORD_MAP.has(row.word) && statusOf(row, today) === "due")
        .sort((left, right) => left.dueDate!.localeCompare(right.dueDate!) || left.stage - right.stage);
      const takeNew = Math.min(fresh.length, roundSize - Math.min(due.length, Math.floor(roundSize * 0.45)));
      const takeDue = Math.min(due.length, roundSize - takeNew);
      const order: { entry: WordEntry; kind: "new" | "review" }[] = [];
      let nextNew = 0;
      let nextDue = 0;
      while (nextNew < takeNew || nextDue < takeDue) {
        for (let slot = 0; slot < 2 && nextNew < takeNew; slot++) order.push({ entry: fresh[nextNew++]!, kind: "new" });
        if (nextDue < takeDue) order.push({ entry: WORD_MAP.get(due[nextDue++]!.word)!, kind: "review" });
      }
      const details = await cached(db, order.map(item => item.entry.word));
      const [session] = await db.insert(sessions).values({ startedAt: Date.now() }).returning();
      return {
        sessionId: session!.id, counts: { new: takeNew, review: takeDue, dueTotal: due.length, newRemaining: fresh.length },
        queue: order.map(({ entry, kind }) => ({ kind, word: present(entry, rows.get(entry.word), today), enrichment: details[entry.word] ?? null })),
      };
    },
  }),

  gradeWord: defineAction({
    description: "保存单词本轮的最终自评并按上海日期安排下次学习。",
    request: wordRequest.extend({ grade: z.enum(["again", "hard", "good", "easy"]) }), response: stateOut,
    async handler(ctx, { word, grade }) {
      requireWord(word);
      const db = database(ctx);
      const [row] = await db.select().from(progress).where(eq(progress.word, word));
      const now = Date.now();
      const today = day(now);
      const delta = { again: -1, hard: 0, good: 1, easy: 2 }[grade];
      const stage = Math.max(0, Math.min(5, (row?.stage ?? 0) + delta));
      const interval = intervals[stage]!;
      const days = grade === "again" ? 1 : grade === "hard" ? Math.max(1, Math.round(interval / 2)) : interval;
      const changes = {
        stage, dueDate: shift(today, days), reps: (row?.reps ?? 0) + 1, lapses: (row?.lapses ?? 0) + Number(grade === "again"),
        firstSeenAt: row?.firstSeenAt ?? now, lastSeenAt: now, masteredAt: stage === 5 ? row?.masteredAt ?? now : null,
      };
      const [updated] = await db.insert(progress).values({ word, ...changes }).onConflictDoUpdate({ target: progress.word, set: changes }).returning();
      ctx.invalidateQueries();
      return { word, stage, dueDate: changes.dueDate, status: statusOf(updated, today) };
    },
  }),

  finishSession: defineAction({
    description: "保存完成的学习轮次并返回连续天数与今日词数。",
    request: z.object({ sessionId: count, total: count.positive(), remembered: count, forgotten: count, newCount: count, reviewCount: count }),
    response: activityOut,
    async handler(ctx, { sessionId, ...counts }) {
      if (counts.total !== counts.remembered + counts.forgotten || counts.total !== counts.newCount + counts.reviewCount) throw new Error("本轮统计不一致。");
      const db = database(ctx);
      const [saved] = await db.update(sessions).set({ ...counts, finishedAt: sql`coalesce(${sessions.finishedAt}, ${Date.now()})` })
        .where(eq(sessions.id, sessionId)).returning();
      if (!saved) throw new Error("找不到本轮学习记录。");
      ctx.invalidateQueries();
      return (await activity(db, day())).stats;
    },
  }),

  listWords: defineAction({
    description: "按单词或中文释义搜索词库，按考试、分级与学习状态分页筛选。",
    request: z.object({
      query: text.default(""), tier: z.literal([0, 1, 2, 3]).default(0), exam: z.enum(["all", "ielts", "toefl"]).default("all"),
      status: z.enum(["all", "new", "learning", "due", "mastered", "favorite"]).default("all"),
      page: count.positive().default(1), pageSize: count.positive().max(50).default(20),
    }),
    response: z.object({ items: z.array(wordOut), total: count, page: count, pageCount: count }),
    async handler(ctx, args) {
      const rows = await progressMap(database(ctx));
      const today = day();
      const query = args.query.trim().toLowerCase();
      const matches = WORDS.filter(entry => {
        if (args.tier && entry.tier !== args.tier) return false;
        if (args.exam !== "all" && !entry.tags.includes(args.exam)) return false;
        if (query && !entry.word.includes(query) && !entry.definitionsZh.some(line => line.includes(query))) return false;
        const row = rows.get(entry.word);
        return args.status === "favorite" ? row?.favorite : args.status === "all" || statusOf(row, today) === args.status;
      });
      const pageCount = Math.max(1, Math.ceil(matches.length / args.pageSize));
      const page = Math.min(args.page, pageCount);
      const items = matches.slice((page - 1) * args.pageSize, page * args.pageSize).map(entry => present(entry, rows.get(entry.word), today));
      return { items, total: matches.length, page, pageCount };
    },
  }),

  getWord: defineAction({
    description: "查看单词的基础释义、进度和已缓存的详解。",
    request: wordRequest, response: z.object({ word: wordOut, enrichment: enrichmentOut.nullable() }),
    async handler(ctx, { word }) {
      const entry = requireWord(word);
      const db = database(ctx);
      const [row] = await db.select().from(progress).where(eq(progress.word, word));
      return { word: present(entry, row, day()), enrichment: (await cached(db, [word]))[word] ?? null };
    },
  }),

  enrichWords: defineAction({
    description: "批量获取并缓存一至八个单词的双语例句、发音和词汇详解。",
    request: z.object({ words: z.array(wordRequest.shape.word).min(1).max(8) }),
    response: z.object({ results: z.record(text, enrichmentOut), failed: strings }),
    async handler(ctx, { words }) {
      const db = database(ctx);
      const unique = [...new Set(words)];
      const results = await cached(db, unique);
      const missing = unique.filter(word => !results[word] && WORD_MAP.has(word));
      if (missing.length) {
        const hints = missing.map(word => `${word} (${requireWord(word).definitionsZh[0]})`).join("\n");
        try {
          const { items } = await ctx.inference.complete(`Teach Chinese IELTS/TOEFL learners these exact headwords, one item per word. Supply US and UK IPA with stress. Give multiple senses for polysemous words (up to four), each with its own natural English example and Chinese translation, mixing everyday and academic contexts. Include common collocations and same-root words with Chinese glosses in parentheses. Explain roots and affixes in Chinese, never invent an etymology. If unclear, say so and give a memory hook. Distinguish confusables in Chinese. pronunciationTipZh must explain stress position and silent letters when present (knowledge: silent k, mortgage: silent t), otherwise note the regular pattern or tricky sounds.\n${hints}`, {
            schema: z.object({ items: z.array(enrichmentOut.extend({ word: text })) }), timeout_secs: 240,
          });
          const values = items.flatMap(({ word, ...data }) => missing.includes(word) ? [{ word, data: JSON.stringify(data), createdAt: Date.now() }] : []);
          if (values.length) {
            await db.insert(enrichment).values(values).onConflictDoNothing();
            Object.assign(results, await cached(db, missing));
            for (const { word, ...data } of items) if (missing.includes(word)) results[word] ??= data;
          }
        } catch {
          return { results, failed: unique.filter(word => !results[word]) };
        }
      }
      return { results, failed: unique.filter(word => !results[word]) };
    },
  }),

  toggleFavorite: defineAction({
    description: "切换单词的收藏状态并保留已有学习进度。",
    request: wordRequest, response: z.object({ word: text, favorite: z.boolean() }),
    async handler(ctx, { word }) {
      requireWord(word);
      const [row] = await database(ctx).insert(progress).values({ word, favorite: true })
        .onConflictDoUpdate({ target: progress.word, set: { favorite: sql`1 - ${progress.favorite}` } }).returning();
      ctx.invalidateQueries();
      return { word, favorite: row!.favorite };
    },
  }),

  setWordMastered: defineAction({
    description: "将单词标为已掌握或安排明天重新学习。",
    request: wordRequest.extend({ mastered: z.boolean() }), response: stateOut,
    async handler(ctx, { word, mastered }) {
      requireWord(word);
      const now = Date.now();
      const today = day(now);
      const changes = { stage: mastered ? 5 : 2, dueDate: shift(today, mastered ? 60 : 1), masteredAt: mastered ? now : null, lastSeenAt: now };
      const [row] = await database(ctx).insert(progress).values({ word, ...changes, reps: 1, firstSeenAt: now })
        .onConflictDoUpdate({ target: progress.word, set: { ...changes, reps: sql`max(1, ${progress.reps})`, firstSeenAt: sql`coalesce(${progress.firstSeenAt}, ${now})` } }).returning();
      ctx.invalidateQueries();
      return { word, stage: changes.stage, dueDate: changes.dueDate, status: statusOf(row, today) };
    },
  }),

  updateSettings: defineAction({
    description: "更新每轮词数、朗读口音、语速或自动朗读偏好。",
    request: settingsPatch, response: settingsOut,
    async handler(ctx, args) {
      const db = database(ctx);
      const values = Object.entries(args).map(([key, value]) => ({ key, value: JSON.stringify(value) }));
      if (values.length) await db.insert(settings).values(values).onConflictDoUpdate({ target: settings.key, set: { value: sql`excluded.value` } });
      ctx.invalidateQueries();
      return preferences(db);
    },
  }),

  generateReading: defineAction({
    description: "用近期学习的词汇生成一篇分级双语短文和三道理解题。",
    request: z.object({ topic: text.trim().min(1).max(100), level: tier }), response: readingOut,
    async handler(ctx, { topic, level }) {
      const db = database(ctx);
      const recent = await db.select().from(progress).where(isNotNull(progress.lastSeenAt)).orderBy(desc(progress.lastSeenAt));
      const targets = new Set(recent.filter(row => {
        const entry = WORD_MAP.get(row.word);
        return entry && Math.abs(entry.tier - level) <= 1;
      }).slice(0, 8).map(row => row.word));
      const core = WORDS.filter(entry => entry.tier === 1);
      const offset = Math.floor(Date.parse(day()) / 86400000) * 8;
      for (let index = 0; targets.size < 8; index++) targets.add(core[(offset + index) % core.length]!.word);
      let content: z.infer<typeof readingContent>;
      try {
        content = await ctx.inference.complete(`Write a coherent IELTS/TOEFL passage in 180–260 English words about ${JSON.stringify(topic)} at ${["core", "intermediate", "advanced"][level - 1]} level. Naturally use these exact words: ${[...targets].join(", ")}. List these words in vocab with contextual Chinese meanings. Include a title and faithful Chinese translations of title and passage. Write three distinct bilingual comprehension questions with four English options and exactly one correct answer each. Use zero-based answerIndex and explain the textual evidence in Chinese.`, { schema: readingContent, timeout_secs: 240 });
      } catch {
        throw new Error("短文生成失败，请稍后重试。");
      }
      const [row] = await db.insert(readings).values({ ...content, topic, vocab: JSON.stringify(content.vocab), questions: JSON.stringify(content.questions), createdAt: Date.now() }).returning();
      ctx.invalidateQueries();
      return loadReading(db, row!.id);
    },
  }),

  listReadings: defineAction({
    description: "列出最近十篇阅读短文和答题成绩。",
    request: z.object({}), response: z.array(z.object({ id: count, topic: text, titleEn: text, titleZh: text, createdAt: count, score: count.nullable(), totalQuestions: count })),
    async handler(ctx) {
      const rows = await database(ctx).select().from(readings).orderBy(desc(readings.createdAt)).limit(10);
      return rows.map(({ id, topic, titleEn, titleZh, createdAt, score, questions }) => {
        let totalQuestions = 3;
        try { totalQuestions = readingContent.shape.questions.parse(JSON.parse(questions)).length; } catch {}
        return { id, topic, titleEn, titleZh, createdAt, score, totalQuestions };
      });
    },
  }),

  getReading: defineAction({
    description: "打开指定短文及上次保存的答案。",
    request: readingId, response: readingOut,
    async handler(ctx, { id }) { return loadReading(database(ctx), id); },
  }),

  submitReading: defineAction({
    description: "提交三道阅读题的答案并保存得分。",
    request: readingId.extend({ answers }), response: z.object({ score: count, correct: z.array(z.boolean()) }),
    async handler(ctx, { id, answers }) {
      const db = database(ctx);
      const reading = await loadReading(db, id);
      const correct = reading.questions.map((question, index) => question.answerIndex === answers[index]);
      const score = correct.filter(Boolean).length;
      await db.update(readings).set({ answers: JSON.stringify(answers), score }).where(eq(readings.id, id));
      ctx.invalidateQueries();
      return { score, correct };
    },
  }),

  completeDialogue: defineAction({
    description: "记录一次日常对话练习并返回累计完成次数。",
    request: z.object({ sceneId: text.trim().min(1) }), response: z.object({ sceneId: text, completions: count }),
    async handler(ctx, { sceneId }) {
      const lastCompletedAt = Date.now();
      const [row] = await database(ctx).insert(dialogueProgress).values({ sceneId, completions: 1, lastCompletedAt })
        .onConflictDoUpdate({ target: dialogueProgress.sceneId, set: { completions: sql`${dialogueProgress.completions} + 1`, lastCompletedAt } }).returning();
      ctx.invalidateQueries();
      return { sceneId, completions: row!.completions };
    },
  }),

  resetProgress: defineAction({
    description: "清空单词进度、收藏、轮次、对话和阅读记录，保留偏好与词汇详解。",
    request: z.object({}), response: z.object({ ok: z.literal(true) }),
    async handler(ctx) {
      const db = database(ctx);
      await db.batch([db.delete(progress), db.delete(sessions), db.delete(dialogueProgress), db.delete(readings)]);
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
