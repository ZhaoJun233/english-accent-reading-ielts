import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CircleCheckBig, PartyPopper, Play, X } from "lucide-react";
import { api, withTimeout, type ApiRequest, type ApiResponse } from "./api";
import { records, text } from "./data";
import { speak, stopSpeaking } from "./speech";
import { Confirm, Loading, Meaning, Modal, Notice, Pronunciation, Repeat, Speaker, useLearning, type Details } from "./ui";

export type Round = ApiResponse<typeof api, "startRound">;
type Card = Round["queue"][number] & { retry?: boolean };
type Grade = ApiRequest<typeof api, "gradeWord">["grade"];
const grades = [["again", "没记住", "Again"], ["hard", "模糊", "Hard"], ["good", "记住了", "Good"], ["easy", "太简单", "Easy"]] as const;

function usePrefetch(cards: Card[]) {
  const client = useQueryClient();
  const [details, setDetails] = useState<Record<string, Details | null>>({});
  async function fetchBatch(words: string[]) {
    const response = await withTimeout(() => api.enrichWords({ words })).catch(() => null);
    const updates: Record<string, Details | null> = {};
    for (const word of words) {
      const result = response?.results?.[word] ?? null;
      updates[word] = result;
      if (result) client.setQueryData(["enrichment", word], result);
    }
    setDetails(current => ({ ...current, ...updates }));
  }
  useEffect(() => {
    let stopped = false;
    const words = cards.filter(card => !card.enrichment).map(card => card.word.word);
    const timer = setTimeout(async () => {
      while (!stopped && words.length) await fetchBatch(words.splice(0, 4));
    }, 0);
    return () => { stopped = true; clearTimeout(timer); };
  }, [cards]);
  function retry(word: string) {
    setDetails(current => { const next = { ...current }; delete next[word]; return next; });
    void fetchBatch([word]);
  }
  return { details, retry };
}

export function Study({ round, close, restart, starting, startError }: {
  round: Round; close: () => void; restart: () => void; starting: boolean; startError: unknown;
}) {
  const { home: { settings }, openWord } = useLearning();
  const client = useQueryClient();
  const [cards] = useState(() => records(round.queue).filter(card => text(card.word?.word)));
  const [queue, setQueue] = useState<Card[]>(cards);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [forgotten, setForgotten] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const prefetch = usePrefetch(cards);
  const top = useRef<HTMLDivElement>(null);
  const card = queue[position];
  const name = card?.word.word;
  const details = card?.enrichment ?? (name ? prefetch.details[name] : undefined);
  const finish = useMutation({
    mutationFn: (missed: number) => api.finishSession({ sessionId: round.sessionId, total: cards.length,
      remembered: cards.length - missed, forgotten: missed,
      newCount: cards.filter(card => card.kind === "new").length, reviewCount: cards.filter(card => card.kind === "review").length }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["home"] }),
  });
  const grade = useMutation({
    mutationFn: async (choice: Grade) => {
      if (!card) return;
      const defer = choice === "again" && !card.retry;
      if (defer) setQueue(current => [...current, { ...card, retry: true }]);
      else {
        const final = card.retry && choice !== "again" ? "hard" : choice;
        await api.gradeWord({ word: card.word.word, grade: final });
        const missed = final === "again" ? [...forgotten, card.word.word] : forgotten;
        setForgotten(missed);
        if (position + 1 === queue.length) finish.mutate(missed.length);
      }
      setRevealed(false);
      setPosition(position + 1);
    },
  });
  useEffect(() => {
    try { top.current?.closest("dialog")?.scrollTo?.({ top: 0 }); } catch {}
    if (name && settings.autoplay) speak(name, settings);
    return stopSpeaking;
  }, [position, name, settings.autoplay, settings.accent, settings.rate]);

  const exit = () => {
    if (grade.isPending || finish.isPending || starting) return;
    if (!card) close();
    else { stopSpeaking(); setConfirm(true); }
  };
  return <Modal title="学习单词" close={exit}>
    <div className="overlay-content study stack" ref={top}>
      <div className="toolbar row"><button className="icon" aria-label="关闭学习" onClick={exit} disabled={grade.isPending || finish.isPending || starting}><X/></button>
        <div className="grow"><div className="row spread"><b>已完成 {position} · 剩余 {queue.length - position}</b><small>{position} / {queue.length}</small></div>
          <div className="track"><div style={{ width: `${100 * position / Math.max(1, queue.length)}%` }}/></div></div></div>
      {card && name ? <>
        <section className="card recall stack center-text" key={position}>
          <div><span className={`badge ${card.retry ? "coral" : card.kind === "new" ? "violet" : "review"}`}>
            {card.retry ? "轮末再现 Again" : card.kind === "new" ? "新词 New" : "复习 Review"}</span></div>
          <Pronunciation word={card.word} details={details}/>
          <div><b>先大声读出来，再想意思</b><p className="muted">Say it out loud, then recall</p></div>
          <Repeat text={name} check/>
        </section>
        {!revealed ? <button className="primary huge" onClick={() => setRevealed(true)}>显示释义 Show meaning <ArrowRight/></button> : <>
          <Meaning word={{ ...card.word, favorite: favorites[name] ?? card.word.favorite }} details={details}
            favoriteChanged={value => setFavorites(current => ({ ...current, [name]: value }))}
            failed={details === null} retry={() => prefetch.retry(name)}/>
          <div className="grade-bar pb-safe"><Notice error={grade.error && "进度保存失败，请重新评分。"}/>
            <div className="row equal">{grades.map(([choice, zh, en]) => <button key={choice} className={choice} onClick={() => grade.mutate(choice)} disabled={grade.isPending}>{zh}<small>{en}</small></button>)}</div>
          </div>
        </>}
      </> : <section className="card stack center-text summary">
        {cards.length ? <>
          <CircleCheckBig size={72}/><h1>本轮完成！<small>Round complete</small></h1>
          <div className="row equal"><div>记住了 Remembered<strong>{cards.length - forgotten.length}</strong></div><div>没记住 Forgotten<strong>{forgotten.length}</strong></div></div>
          {forgotten.map(word => <div className="row spread" key={word}><button className="link grow" onClick={() => openWord(word)}>{word}</button><Speaker text={word}/></div>)}
          {finish.isPending && <Loading>正在保存本轮记录…</Loading>}
          <Notice error={finish.error && "本轮记录保存失败"} retry={() => finish.mutate(forgotten.length)}/>
          {finish.isSuccess && <button className="primary" disabled={starting} onClick={restart}><Play size={18} fill="currentColor"/>{starting ? "准备中…" : "再来一轮 One more round"}</button>}
          <Notice error={startError}/>
        </> : <><PartyPopper size={72}/><h1>今天的任务都完成了！</h1><p>All caught up!</p></>}
        <button className="soft" disabled={finish.isPending || starting} onClick={close}>完成 Done</button>
      </section>}
    </div>
    {confirm && <Confirm title="中途退出？" text="已完成的会保存，尚未最终评分的词不会计入。" action="退出 Exit" cancel={() => setConfirm(false)} confirm={close}/>}
  </Modal>;
}
