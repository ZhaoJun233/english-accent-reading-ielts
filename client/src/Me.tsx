import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, ChartColumn, Check, CircleUserRound, Clock3, Flame, Heart, History, Medal, Settings2, Trash2 } from "lucide-react";
import { api, type ApiRequest } from "./api";
import { numeric, text } from "./data";
import { Chips, Confirm, Heading, Notice, TierProgress, number, useLearning, type HomeData } from "./ui";

export function Settings({ full = false }: { full?: boolean }) {
  const { home: { settings } } = useLearning();
  const client = useQueryClient();
  const [rate, setRate] = useState<number>();
  const speed = numeric(rate ?? settings.rate, 0.95);
  const update = useMutation({
    mutationFn: (patch: ApiRequest<typeof api, "updateSettings">) => api.updateSettings(patch),
    onSuccess: next => client.setQueryData<HomeData>(["home"], current => current && { ...current, settings: next }),
    onSettled: () => setRate(undefined),
  });
  const saveRate = () => { if (rate !== undefined && rate !== settings.rate) update.mutate({ rate }); };
  return <section className="card stack settings">
    <Heading icon={Settings2} zh={full ? "学习设置" : "快捷设置"} en={full ? "Settings" : "Quick settings"}/>
    <div className="row spread wrap"><b>每轮词数 <small>Words</small></b>
      <Chips label="每轮词数" options={[[10, "10"], [15, "15"], [20, "20"], [30, "30"]]} value={settings.roundSize} change={roundSize => update.mutate({ roundSize })} disabled={update.isPending}/></div>
    <div className="row spread wrap"><b>口音 <small>Accent</small></b>
      <Chips label="口音" options={[["us", "美音 US"], ["uk", "英音 UK"]]} value={settings.accent} change={accent => update.mutate({ accent })} disabled={update.isPending}/></div>
    {full && <>
      <label><span className="row spread"><b>语速 <small>Speed</small></b><strong>{speed.toFixed(2)}×</strong></span>
        <input aria-label="朗读语速" type="range" min="0.7" max="1.2" step="0.05" value={speed} disabled={update.isPending}
          onChange={event => setRate(event.target.valueAsNumber)} onPointerUp={saveRate} onBlur={saveRate} onKeyUp={saveRate}/></label>
      <div className="row spread"><b>自动朗读 <small>Autoplay</small></b>
        <button className="switch" role="switch" aria-label="自动朗读" aria-checked={settings.autoplay} disabled={update.isPending}
          onClick={() => update.mutate({ autoplay: !settings.autoplay })}><span>{settings.autoplay && <Check size={16}/>}</span></button></div>
    </>}
    <Notice error={update.error && "设置保存失败，请重试。"}/>
  </section>;
}

export function Me() {
  const { home: { stats, last7Days } } = useLearning();
  const [confirm, setConfirm] = useState(false);
  const client = useQueryClient();
  const reset = useMutation({ mutationFn: () => api.resetProgress({}), onSuccess: async () => {
    client.removeQueries({ type: "inactive", predicate: query => query.queryKey[0] !== "enrichment" });
    await client.invalidateQueries({ queryKey: ["home"] });
    setConfirm(false);
  } });
  const items = [
    [BookOpenCheck, "已学", "Learned", stats.learned], [Medal, "已掌握", "Mastered", stats.mastered],
    [Clock3, "到期", "Due", stats.dueToday], [Heart, "收藏", "Favorites", stats.favorites],
    [Flame, "连续天数", "Streak", stats.streakDays], [History, "累计轮次", "Rounds", stats.totalRounds],
  ] as const;
  const max = Math.max(1, ...last7Days.map(item => item.words));
  return <div className="stack">
    <Heading icon={CircleUserRound} zh="我的" en="Me" page/>
    <section className="card stats-grid">{items.map(([Icon, zh, en, value]) => <div key={zh}>
      <Icon size={25} strokeWidth={2.6}/><strong>{number(value)}</strong><b>{zh}</b><small>{en}</small>
    </div>)}</section>
    <div className="two-columns"><TierProgress/>
      <section className="card stack"><Heading icon={ChartColumn} zh="近七天词数" en="Last 7 days"/>
        <div className="weekly">{last7Days.map(item => <div key={item.date}>
          <b>{item.words}</b><div className="bar" style={{ height: `${Math.max(3, item.words / max * 86)}px` }}/><small>{text(item.date).slice(5).replace("-", "/")}</small>
        </div>)}</div>
      </section></div>
    <Settings full/>
    <button className="reset" onClick={() => { reset.reset(); setConfirm(true); }}><Trash2 size={18}/>重置学习进度 Reset progress</button>
    {reset.isSuccess && <p role="status" className="center-text">学习进度已重置。</p>}
    <small className="center-text">回声英语 Echo · {number(stats.total)} 词 · 词库来源 ECDICT (MIT)</small>
    {confirm && <Confirm title="重置学习进度？" text="将永久清除单词进度、收藏、学习轮次、对话完成记录和阅读短文及成绩。学习设置和词汇详解会保留。" action="确认重置 Reset" pending={reset.isPending} error={reset.error} cancel={() => setConfirm(false)} confirm={() => reset.mutate()}/>}
  </div>;
}
