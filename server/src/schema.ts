import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const counter = (name: string) => integer(name).notNull().default(0);

export const progress = sqliteTable("progress", {
  word: text("word").primaryKey(),
  stage: counter("stage"),
  dueDate: text("due_date"),
  lapses: counter("lapses"),
  reps: counter("reps"),
  favorite: integer("favorite", { mode: "boolean" }).notNull().default(false),
  firstSeenAt: integer("first_seen_at"),
  lastSeenAt: integer("last_seen_at"),
  masteredAt: integer("mastered_at"),
});

export const enrichment = sqliteTable("enrichment", {
  word: text("word").primaryKey(),
  data: text("data").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
  total: counter("total"),
  remembered: counter("remembered"),
  forgotten: counter("forgotten"),
  newCount: counter("new_count"),
  reviewCount: counter("review_count"),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const readings = sqliteTable("readings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  topic: text("topic").notNull(),
  titleEn: text("title_en").notNull(),
  titleZh: text("title_zh").notNull(),
  passageEn: text("passage_en").notNull(),
  passageZh: text("passage_zh").notNull(),
  vocab: text("vocab").notNull(),
  questions: text("questions").notNull(),
  answers: text("answers"),
  score: integer("score"),
  createdAt: integer("created_at").notNull(),
});

export const dialogueProgress = sqliteTable("dialogue_progress", {
  sceneId: text("scene_id").primaryKey(),
  completions: counter("completions"),
  lastCompletedAt: integer("last_completed_at"),
});
