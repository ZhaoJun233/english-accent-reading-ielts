# Data Plan

## Context provenance
- `帮我做一个英语学习软件，名字叫「英语口音&阅读&雅思」，手机优先，中英双语，配色主色高饱和蓝色，紫色点缀，不要褐色棕色，图标要大、粗、醒目、可爱，填满整个图标。` (verbatim request; drives mobile-first bilingual UI, saturated blue + violet, no brown, chunky iconography)
- `核心学习方式：新词和复习混在同一个流程里学，不要单独的复习模式（单独复习会让我拖延）。一轮里先学新词、穿插到期复习，没记住的词在本轮末尾再出现一次。口语发音优先，避免哑巴英语，覆盖日常对话` (verbatim request; single mixed round queue, no separate review mode, forgotten words re-queued once at round end, speaking-first with daily dialogue)
- `雅思/托福单词本 5,000–6,000 词，按核心高频、常用、进阶分级；每个词有音标、词性、中英文释义、例句和翻译、搭配、词根词缀、同根词、易混词；多义词每个义项单独给例句。难词标发音提示（重音、哑音字母如 knowledge 的 k、mortgage 的 t）。可搜索、可按状态筛选、分页浏览。` (verbatim request; wordbook size, tiers, per-word fields, search/status filter/pagination)
- `调用本机 Codex CLI 的 gpt-6.3-astra 模型进行制作…用 codex 以 -m gpt-6.3-astra、推理强度 high 来生成/完成这个应用的代码与内容` (follow-up instruction; build stage generates code via local Codex CLI gpt-6.3-astra high, builder reviews/fixes/builds/audits)

## Tested sources
### ECDICT open English-Chinese dictionary (skywind3000/ECDICT, MIT)
**Used by**: build-time wordbook generation script -> trimmed JSON bundled in server source; actions search/filter/paginate/study-queue read it in memory. No runtime fetch.
**Test command**: `curl -sL -o /tmp/ecdict.csv https://raw.githubusercontent.com/skywind3000/ECDICT/master/ecdict.csv` (63MB, HTTP 200) then python3 csv analysis
**Sample output**: columns `word,phonetic,definition,translation,pos,collins,oxford,tag,bnc,frq,exchange,detail,audio`. tag contains ielts/toefl/cet4/cet6/ky/gre etc. `ielts_or_toefl 9103; ielts 5040; toefl 6974; both 2911`. Coverage in that pool: phonetic 8752, definition 9061, translation 9103, pos 0 (derive POS from translation/definition prefixes), exchange 7123. Samples: knowledge `'nɒlidʒ` n. 知识… tag `zk gk cet4 cet6 ky ielts`; mortgage `'mɒ:gidʒ` n. 抵押…/vt. 抵押…; issue has 4 English definition lines + n./vi./vt. Chinese lines.
**Processing**: pool = tag intersects {ielts,toefl}, alphabetic headwords with Chinese translation; rank by score (both-exam bonus, Collins stars, Oxford core, COCA frq rank, BNC rank, phonetic/definition presence); take top 5,500 (ielts 4222 / toefl 4188 / both 2910 in probe). Force-include a small curated supplement of core/topic words ECDICT mistags (however, infrastructure, sustainable, university, biodiversity, urbanization, globalization, pronunciation, etc. — verified present in ECDICT with phonetic/translation but lacking ielts/toefl tags), displacing lowest-ranked entries; per-word exam tags shown honestly. Tiers by rank: 核心高频 Core 1–1800, 常用 Common 1801–3800, 进阶 Advanced 3801–5500. Trimmed JSON estimate 1.6MB raw / 660KB gzip for 5,500 entries (word, phonetic, definition, translation, tag, frq, collins, exchange) — bundled server-side only, never in client bundle. Clean ECDICT artifacts: literal `\\n` line breaks, `[网络]/[医]/[计]` domain senses dropped or deprioritized, phonetic normalized to /…/ with stress marks kept.

### ctx.inference.complete (structured, Zod schema) for per-word enrichment + reading passages
**Used by**: `enrichWords` action (batch, cached in DB enrichment table forever) filling senses-with-own-example, collocations, root/affix, same-root words, confusables, pronunciation tip (stress + silent letters); `generateReading` action for a passage using recent/round words + comprehension questions.
**Test command**: `bun /opt/muse/assets/spaces/ts-runtime/dist/probe-ctx.js < /tmp/probe-inference.ts` (z predeclared in probe; schema required)
**Sample output**: single word `knowledge` returned in ~14s: 2 senses each with example_en/example_zh, 5 collocations with Chinese glosses, root_affix_zh, same_root list, confusables with notes, pronunciation_tip_zh correctly noting silent k/w, first-syllable stress. Batch probe of 8 words (mortgage, abandon, issue, significant, consequence, negotiate, approximately, controversial) returned all 8 in ~46s; mortgage tip correctly flags silent t and MOR-gage stress; issue got 3 senses each with own example.
**Processing**: base ECDICT card renders instantly; enrichment loads async and is cached per word in DB so each word is generated at most once. Round start prefetches enrichment for queued words in batches in background while user studies base cards. Enrichment failure leaves base card fully usable with a retry affordance — never blocks study.

### Browser speech APIs (client-side, no network)
**Used by**: pronunciation playback (speechSynthesis en-US/en-GB, rate control, autoplay on card show), shadowing record-and-compare (MediaRecorder + playback), optional speech-recognition check (webkitSpeechRecognition when available, graceful fallback to self-rating). Daily dialogue scenes are curated bilingual content written for this app (12 everyday scenes: greetings, café, directions, shopping, hotel, doctor, phone, work meeting, small talk, weather, travel, making plans), each line playable, role-play mode hides one side.
**Checked with**: standard Web Speech API surface; UI must feature-detect and degrade (no TTS voice -> show phonetic + tip; no mic permission -> hide record, keep listen-and-repeat self-check).
**Voice casting & prosody** (2026-12-15 edit): dialogue characters A/B are cast from `speechSynthesis.getVoices()` — A prefers a higher/female English voice, B a lower/male one, honoring the user's US/UK accent, preferring natural/neural voices and excluding novelty voices; the cast is cached per scene so a character never changes voice mid-dialogue, and rotates slightly between scenes. With only one usable voice, A/B are separated by pitch/pace. Lines are spoken clause by clause with deterministic prosody (question-final lift, exclamation emphasis, statement settle, comma/sentence pauses, micro-variation), for both per-line playback and play-all (with a beat between speakers); single words stay clear and steady for pronunciation practice. The dialogue header shows each character's cast voice name.

## Long-term data behavior
- **Refresh policy**: none; wordbook is fixed reference data bundled at build. Enrichment/readings generated on demand and cached. No cron.
- **Growth**: DB holds only user progress (per-word status/stage/due date/lapses/favorite), enrichment cache, study session log, dialogue/reading completion, settings. Wordbook itself is not stored as user rows.
- **Ordering**: study queue interleaves new + due review (pattern new,new,review; due capped so a round always contains new words unless none remain; forgotten words re-queued once at round end). Wordbook default order = frequency rank; search matches word/Chinese gloss; filters tier/exam/status/favorite; server-side pagination.
- **Time semantics**: due dates computed in Asia/Shanghai calendar days; intervals by stage (again -> same round end then next day; good -> 1/3/7/15/30d ladder; easy -> skip a rung). Status derived: 未学 new / 学习中 learning (seen, not mastered) / 已掌握 mastered (top stage) / 到期 due (subset shown as filter, not a mode).

## Rejected approaches
- **Tried**: runtime fetch of 63MB ecdict.csv in a post-submit seed action.
  **Why rejected**: heavy/slow/fragile; trimmed 5,500-word JSON bundled server-side is deterministic and instant.
- **Tried**: pre-generating enrichment for all 5,500 words at build/post-submit.
  **Why rejected**: batch probe ~46s/8 words implies hours and huge cost; on-demand + permanent cache covers every word the user actually opens, base data always present.
- **Tried**: supplementing pool with all cet6/ky core words.
  **Why rejected**: 643/5,500 (12%) would lack ielts/toefl tags and dilute the requested wordbook; small curated supplement only.
