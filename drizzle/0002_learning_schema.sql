DROP TABLE entry_details;
--> statement-breakpoint
DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE progress (
  word TEXT PRIMARY KEY NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  lapses INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  favorite INTEGER NOT NULL DEFAULT 0,
  first_seen_at INTEGER,
  last_seen_at INTEGER,
  mastered_at INTEGER
);
--> statement-breakpoint
CREATE TABLE enrichment (
  word TEXT PRIMARY KEY NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  total INTEGER NOT NULL DEFAULT 0,
  remembered INTEGER NOT NULL DEFAULT 0,
  forgotten INTEGER NOT NULL DEFAULT 0,
  new_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  topic TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_zh TEXT NOT NULL,
  passage_en TEXT NOT NULL,
  passage_zh TEXT NOT NULL,
  vocab TEXT NOT NULL,
  questions TEXT NOT NULL,
  answers TEXT,
  score INTEGER,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE dialogue_progress (
  scene_id TEXT PRIMARY KEY NOT NULL,
  completions INTEGER NOT NULL DEFAULT 0,
  last_completed_at INTEGER
);
