# 英语口音 & 阅读 & 雅思 · English Accent, Reading & IELTS

手机优先、中英双语的英语学习应用：新词与到期复习混在同一轮里学（没有单独的复习模式），口语发音优先，覆盖日常对话与雅思/托福词汇。

A mobile-first, bilingual (Chinese/English) English-learning app. New words and due reviews are mixed into a single study round — there is no separate review mode to procrastinate on. Speaking comes first, with everyday dialogues and an IELTS/TOEFL wordbook.

## 功能 Features

- **混合学习轮 Mixed study rounds** — 一轮里穿插新词与到期复习；没记住的词在本轮末尾再出现一次。间隔重复按阶段推进（1 / 3 / 7 / 15 / 30 / 60 天）。New words and due reviews are interleaved in one round; forgotten words reappear once at the end of the round. Spaced repetition follows a 1/3/7/15/30/60-day ladder.
- **雅思/托福单词本 IELTS/TOEFL wordbook** — 5,500 词，按核心高频 / 常用 / 进阶三级分级；可搜索、按考试与学习状态筛选、分页浏览。5,500 words in three tiers (Core / Common / Advanced), searchable, filterable by exam and learning status, paginated.
- **词条详解 Word details** — 音标（美/英）、词性、中英文释义、多义词每个义项单独的双语例句、常用搭配、词根词缀、同根词、易混词，以及发音提示（重音位置、哑音字母，如 *knowledge* 的 k、*mortgage* 的 t）。详解首次打开时生成并缓存。US/UK IPA, part of speech, bilingual definitions, a separate bilingual example per sense, collocations, roots & affixes, same-root words, confusables, and pronunciation tips (stress, silent letters). Details are generated on first open and cached.
- **口语 Speaking** — 12 个日常对话场景（打招呼、咖啡馆、问路、购物、酒店、看医生、打电话、工作会议、闲聊、天气、旅行、约计划），逐句朗读、角色扮演遮挡一侧、跟读录音对比，浏览器支持时可用语音识别检查。分角色对话时 A、B 分配不同的系统语音（如女声/男声），同一人物全程音色一致，设备语音不足时用音调与语速区分；朗读按句型调整语调与停顿（疑问上扬、感叹加重、逗号换气），减少机械感。12 everyday dialogue scenes with per-line playback, role-play mode, record-and-compare shadowing, and optional speech-recognition checks where the browser supports them. In dialogues, characters A and B are cast with different system voices (e.g. female/male) and keep their voice for the whole scene, falling back to pitch/pace separation when the device offers only one voice; speech is shaped clause by clause — questions lift, exclamations brighten, commas breathe — instead of one flat monotone.
- **阅读 Reading** — 用近期学过的词生成分级双语短文，附 3 道理解题与中文解析。Graded bilingual passages built from recently studied words, with three comprehension questions and Chinese explanations.
- **进度与偏好 Progress & settings** — 连续打卡天数、过去七天记录、分级进度；每轮词数、美/英口音、语速、自动朗读可调。Streaks, last-7-days activity, per-tier progress; round size, US/UK accent, speech rate, and autoplay are configurable.
- **界面 UI** — 手机优先，中英双语，高饱和蓝色主色 + 紫色点缀，大而粗的图标。Mobile-first bilingual UI, saturated blue with violet accents, big chunky icons.

## 技术栈 Tech stack

- React 19 + TypeScript + Tailwind CSS v4（客户端 client）
- 类型化服务端动作 Typed server actions + Drizzle ORM + SQLite（`server/src/actions.ts`、`server/src/schema.ts`、`drizzle/`）
- 浏览器 Web Speech API 做朗读与识别（无需联网）Browser Web Speech APIs for TTS and recognition (works offline)
- 本应用是 [Muse](https://muse.ai) 的 TypeScript Space，依赖 `@hatch/space-sdk` 运行时（动作、数据库、模型推理）。This app is a TypeScript Space for Muse and depends on the `@hatch/space-sdk` runtime (actions, database, model inference).

## 本地运行 Running locally

需要 [Bun](https://bun.sh) ≥ 1.3 与 Muse Spaces 运行时（`@hatch/space-sdk` 目前随 Muse 分发，不在 npm 上公开；没有它时可以阅读源码、跑类型检查需先补齐该包）。

Requires [Bun](https://bun.sh) ≥ 1.3 and the Muse Spaces runtime (`@hatch/space-sdk` ships with Muse and is not published on npm yet; without it you can still read the source).

```bash
bun install
bun run typecheck   # client + server 类型检查
bun run build       # 构建 server actions 与 client bundle
```

在 Muse 中运行时，数据库（学习进度、详解缓存、阅读记录）由运行时管理，不在本仓库内。When running inside Muse, the database (progress, cached word details, readings) is managed by the runtime and is not part of this repository.

## 数据来源 Data source

单词基础数据（词形、音标、释义、考试标签、词频）来自开源英汉词典 **ECDICT**（[skywind3000/ECDICT](https://github.com/skywind3000/ECDICT)，MIT 协议）：从带 IELTS/TOEFL 标签的词条中按考试覆盖、Collins 星级、词频等排序取 5,500 词，清洗后打包为 `server/src/words.json`。词条详解与阅读短文由模型按需生成并缓存。

Base word data (headwords, phonetics, definitions, exam tags, frequency) comes from the open English–Chinese dictionary **ECDICT** ([skywind3000/ECDICT](https://github.com/skywind3000/ECDICT), MIT License): 5,500 entries selected from IELTS/TOEFL-tagged words ranked by exam coverage, Collins stars, and frequency, cleaned and bundled as `server/src/words.json`. Word details and reading passages are model-generated on demand and cached.

更完整的来源与处理说明见 [`DATA-PLAN.md`](./DATA-PLAN.md)。See [`DATA-PLAN.md`](./DATA-PLAN.md) for full provenance and processing notes.

## 协议 License

[MIT](./LICENSE) © 2026 ZhaoJun233。单词数据 ECDICT 同为 MIT 协议，见上。Word data from ECDICT is also MIT-licensed, as noted above.
