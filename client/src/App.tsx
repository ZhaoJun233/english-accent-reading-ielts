import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, BookOpen, CalendarDays, ChevronRight, CircleUserRound, Flame, GraduationCap, History, MessagesSquare, Newspaper, PartyPopper, Play, Target } from "lucide-react";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { api } from "./api";
import { normalizeHome } from "./data";
import { scenes, type Scene } from "./dialogues";
import { Mascot } from "./Mascot";
import { Me, Settings } from "./Me";
import { Reading } from "./Reading";
import { Speaking } from "./Speaking";
import { Study, type Round } from "./Study";
import { Words } from "./Words";
import { stopSpeaking } from "./speech";
import { ErrorBoundary, Heading, Learning, Loading, Notice, ProgressRing, TierProgress, WordDetail, dateLabel, number, useLearning } from "./ui";

const tabs = [
  ["学习", "Learn", GraduationCap], ["单词本", "Words", BookOpen], ["口语", "Speaking", MessagesSquare],
  ["阅读", "Reading", Newspaper], ["我的", "Me", CircleUserRound],
] as const;
type Tab = (typeof tabs)[number][1];

function Learn({ start, pending, error, practice }: { start: () => void; pending: boolean; error: unknown; practice: (scene: Scene) => void }) {
  const { home: { stats, recentSessions, settings: { roundSize }, last7Days } } = useLearning();
  const fresh = Math.min(stats.newRemaining, roundSize - Math.min(stats.dueToday, Math.floor(roundSize * 0.45)));
  const due = Math.min(stats.dueToday, roundSize - fresh);
  const parsed = Date.parse(last7Days[last7Days.length - 1]?.date ?? "");
  const today = Number.isFinite(parsed) && parsed >= 0 ? parsed : Date.now();
  const scene = scenes[Math.floor(today / 86400000) % scenes.length]!;
  return <div className="stack home">
    <header className="row spread brand"><span className="logo"><AudioLines size={27} strokeWidth={3.2}/></span>
      <span className="row date"><CalendarDays size={17}/>{dateLabel(today)}</span></header>
    <section className="hero">
      <Mascot/>
      <div className="hero-copy"><span className="streak"><Flame size={17} fill="currentColor"/>连续打卡 {stats.streakDays} 天</span>
        <h1>今天也开口说英语！</h1><p lang="en">Speak out loud today</p></div>
      <div className="hero-stats">
        {[[stats.learned, "已学", "Learned"], [stats.mastered, "已掌握", "Mastered"], [stats.streakDays, "连续天数", "Streak"]].map(([value, zh, en]) =>
          <div key={zh}><strong>{value}</strong><span>{zh} <small>{en}</small></span></div>)}
      </div>
    </section>
    <div className="dashboard">
      <section className="card round stack">
        <div className="row spread"><Heading icon={Target} zh="今日学习" en="Daily round"/><span className="badge">{roundSize} 词 / 轮</span></div>
        {fresh + due ? <>
          <div className="row round-info"><ProgressRing learned={stats.learned} total={stats.total}/>
            <div><div className="book-count"><strong>{number(stats.learned)}</strong> / {number(stats.total)} 词</div>
              <p>本轮混合：<b>{fresh}</b> 个新词 + <b>{due}</b> 个到期复习<span>（穿插进行）</span></p></div>
          </div>
          <button className="primary huge" disabled={pending} onClick={start}><Play size={22} fill="currentColor"/>{pending ? "准备中…" : "开始学习 Start"}</button>
          <Notice error={error && "本轮加载失败，请重新开始。"}/>
        </> : <div className="caught-up"><PartyPopper size={44}/><b>今天的任务都完成了！</b><small>All caught up!</small></div>}
      </section>
      <TierProgress/>
      <Settings/>
      <button className="card teaser" onClick={() => practice(scene)}>
        <span className="teaser-icon"><scene.icon size={35} strokeWidth={2.6}/></span>
        <span className="grow"><span className="kicker">每日对话 · Daily dialogue</span><strong>{scene.titleZh}</strong><small>{scene.titleEn}</small></span>
        <span className="arrow"><ChevronRight size={23}/></span>
      </button>
    </div>
    {recentSessions.length > 0 && <section className="card stack"><Heading icon={History} zh="最近学习" en="Recent rounds"/>
      <div className="divided">{recentSessions.map(session => <div className="row spread recent" key={session.id}>
        <b>{dateLabel(session.finishedAt)} · {session.total} 词</b><small>记住 {session.remembered} · 没记住 {session.forgotten}</small>
      </div>)}</div></section>}
  </div>;
}

export function App() {
  const client = useQueryClient();
  const home = useQuery({ queryKey: ["home"], queryFn: () => api.getHome({}), select: normalizeHome, refetchInterval: 60000 });
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!home.isPending || slow) return;
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [home.isPending, slow]);
  async function retryHome() {
    setSlow(false);
    await client.cancelQueries({ queryKey: ["home"], exact: true });
    await home.refetch();
  }
  const [tab, setTab] = useState<Tab>("Learn");
  const [scene, setScene] = useState<Scene>();
  const [round, setRound] = useState<Round>();
  const [word, setWord] = useState<string>();
  const start = useMutation({ mutationFn: () => api.startRound({}), onSuccess: setRound });
  useEffect(() => { document.documentElement.lang = "zh-CN"; return stopSpeaking; }, []);
  function navigate(next: Tab, daily?: Scene) {
    stopSpeaking();
    setScene(daily);
    setTab(next);
    try { document.querySelector("[data-generated-space-root]")?.scrollTo?.({ top: 0 }); } catch {}
  }
  function closeRound() { setRound(undefined); start.reset(); void client.invalidateQueries({ queryKey: ["home"] }); }
  if (!home.data) return <main className="shell">{home.isPending && !slow ? <Loading>正在准备词库… Loading</Loading> :
    <Notice error={home.isPending ? "网络较慢，学习数据仍在加载，请稍候或重试。" : "学习数据加载失败"} retry={retryHome}/>}</main>;
  return <Learning.Provider value={{ home: home.data, openWord: name => { stopSpeaking(); setWord(name); } }}>
    <SafeAreaTopScrim/>
    <main className={`shell ${tab === "Learn" ? "wide" : ""}`}>
      <ErrorBoundary key={tab}>
        {tab === "Learn" && <Learn start={() => start.mutate()} pending={start.isPending} error={start.error} practice={daily => navigate("Speaking", daily)}/>}
        {tab === "Words" && <Words/>}
        {tab === "Speaking" && <Speaking initial={scene}/>}
        {tab === "Reading" && <Reading/>}
        {tab === "Me" && <Me/>}
      </ErrorBoundary>
    </main>
    <nav className="bottom-nav fixed pb-safe" aria-label="主导航"><div>{tabs.map(([zh, en, Icon]) =>
      <button key={en} disabled={start.isPending} aria-current={tab === en ? "page" : undefined} onClick={() => navigate(en)}>
        <span><Icon size={29} strokeWidth={3} fill={["Learn","Words","Speaking"].includes(en) ? "currentColor" : "none"}/></span><b>{zh}</b><small>{en}</small>
      </button>)}</div></nav>
    {round && <ErrorBoundary key={round.sessionId} close={closeRound}>
      <Study round={round} restart={() => start.mutate()} starting={start.isPending} startError={start.error} close={closeRound}/>
    </ErrorBoundary>}
    {word && <ErrorBoundary key={word} close={() => setWord(undefined)}><WordDetail name={word} close={() => setWord(undefined)}/></ErrorBoundary>}
  </Learning.Provider>;
}
