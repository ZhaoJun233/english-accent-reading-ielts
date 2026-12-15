import type { api, ApiResponse } from "./api";

type Home = ApiResponse<typeof api, "getHome">;
export const text = (value: unknown) => typeof value === "string" ? value : "";
export const numeric = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
export const strings = (value: string[]) => Array.isArray(value) ? value.filter(item => typeof item === "string") : [];
export function records<Item extends object>(value: Item[]): Item[] {
  return Array.isArray(value) ? value.filter(item => item && typeof item === "object" && !Array.isArray(item)) : [];
}

export function normalizeHome(home: Home): Home {
  const settings = home?.settings;
  const stats = home?.stats;
  const completions = home?.dialogueCompletions;
  return {
    settings: {
      roundSize: [10, 15, 20, 30].includes(settings?.roundSize) ? settings.roundSize : 20,
      accent: settings?.accent === "uk" ? "uk" : "us",
      rate: settings?.rate >= 0.7 && settings.rate <= 1.2 ? numeric(settings.rate, 0.95) : 0.95,
      autoplay: typeof settings?.autoplay === "boolean" ? settings.autoplay : true,
    },
    stats: {
      total: numeric(stats?.total), learned: numeric(stats?.learned), mastered: numeric(stats?.mastered),
      streakDays: numeric(stats?.streakDays), todayWords: numeric(stats?.todayWords), todayRounds: numeric(stats?.todayRounds),
      totalRounds: numeric(stats?.totalRounds), dueToday: numeric(stats?.dueToday), newRemaining: numeric(stats?.newRemaining), favorites: numeric(stats?.favorites),
    },
    dialogueCompletions: completions && typeof completions === "object" && !Array.isArray(completions)
      ? Object.fromEntries(Object.entries(completions).map(([key, value]) => [key, numeric(value)])) : {},
    tiers: records(home?.tiers).map(item => ({ ...item, total: numeric(item.total), learned: numeric(item.learned), mastered: numeric(item.mastered) })),
    last7Days: records(home?.last7Days).map(item => ({ date: text(item.date), words: numeric(item.words) })),
    recentSessions: records(home?.recentSessions).map(item => ({ ...item, id: numeric(item.id), finishedAt: numeric(item.finishedAt),
      total: numeric(item.total), remembered: numeric(item.remembered), forgotten: numeric(item.forgotten) })),
  };
}
