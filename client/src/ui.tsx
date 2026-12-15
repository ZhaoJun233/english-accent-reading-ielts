import { Component, createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Check, Ear, Heart, Layers3, LoaderCircle, Mic, RefreshCw, Square, Volume2, X, type LucideIcon } from "lucide-react";
import { api, withTimeout, type ApiResponse } from "./api";
import { numeric, records, strings, text } from "./data";
import { checkSupported, recordingSupported, speak, stopSpeaking, ttsSupported, useRecorder, useSpeechCheck, type SpeakerRole } from "./speech";

export type HomeData = ApiResponse<typeof api, "getHome">;
export type Word = ApiResponse<typeof api, "getWord">["word"];
export type Details = NonNullable<ApiResponse<typeof api, "getWord">["enrichment"]>;
export const Learning = createContext<{ home: HomeData; openWord: (word: string) => void } | null>(null);
export const useLearning = () => useContext(Learning)!;
export const tiers = ["全部", "核心高频", "常用", "进阶"];
export const tierEnglish = ["All", "Core", "Common", "Advanced"];
export const statuses = { new: "未学", learning: "学习中", due: "到期", mastered: "已掌握" };
export const number = (value: number) => numeric(value).toLocaleString("en-US");
export function dateLabel(time: number) {
  try { return new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "short", day: "numeric" }).format(time); }
  catch { return "—"; }
}

export class ErrorBoundary extends Component<{ children: ReactNode; close?: () => void; root?: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    const { children, close, root } = this.props;
    if (!this.state.failed) return children;
    const message = <div className="notice" role="alert">页面暂时无法显示，请重试。
      <button className="soft" onClick={() => this.setState({ failed: false })}>重试 Retry</button>
      {close && <button className="soft" onClick={close}>关闭</button>}
      {root && <button className="soft" onClick={() => window.location.reload()}>重新加载</button>}
    </div>;
    if (close) return <Modal title="页面暂时无法显示" close={close} sheet>{message}</Modal>;
    return root ? <main className="shell">{message}</main> : message;
  }
}

export function Heading({ icon: Icon, zh, en, page = false }: { icon: LucideIcon; zh: string; en: string; page?: boolean }) {
  const Title = page ? "h1" : "h2";
  return <Title className="heading"><Icon size={page ? 34 : 27} strokeWidth={3}/>{zh}<small>{en}</small></Title>;
}

export function Loading({ children = "加载中… Loading" }: { children?: ReactNode }) {
  return <div className="loading" role="status"><LoaderCircle size={20} className="spin"/>{children}</div>;
}

export function Notice({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  return <div role="alert" className="notice">{typeof error === "string" ? error : "操作失败，请稍后再试。"}
    {retry && <button className="soft" onClick={retry}><RefreshCw size={16}/>重试 Retry</button>}
  </div>;
}

export function Modal({ title, close, children, sheet = false }: { title: string; close: () => void; children: ReactNode; sheet?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.hasAttribute("open")) {
      try {
        if (typeof dialog.showModal === "function") dialog.showModal();
      } catch {}
      if (!dialog.hasAttribute("open")) {
        dialog.setAttribute("open", "");
        dialog.setAttribute("data-fallback", "");
      }
    }
    return () => {
      try { if (dialog.open) dialog.close?.(); } catch {}
      dialog.removeAttribute("open");
      dialog.removeAttribute("data-fallback");
      stopSpeaking();
    };
  }, []);
  return <dialog ref={ref} aria-label={title} className={sheet ? "sheet" : "overlay"} onCancel={event => { event.preventDefault(); close(); }}>
    {children}
  </dialog>;
}

export function Confirm({ title, text, action, cancel, confirm, pending, error }: {
  title: string; text: string; action: string; cancel: () => void; confirm: () => void; pending?: boolean; error?: unknown;
}) {
  return <ErrorBoundary close={cancel}><Modal title={title} close={() => { if (!pending) cancel(); }} sheet>
    <div className="stack"><h2>{title}</h2><p>{text}</p><Notice error={error}/>
      <div className="row equal"><button disabled={pending} className="soft" onClick={cancel}>取消 Cancel</button>
        <button disabled={pending} className="danger" onClick={confirm}>{action}</button></div>
    </div>
  </Modal></ErrorBoundary>;
}

export function Chips<Value extends string | number>({ label, options, value, change, disabled }: {
  label: string; options: readonly (readonly [Value, string])[]; value: Value; change: (value: Value) => void; disabled?: boolean;
}) {
  return <div className="chips" role="group" aria-label={label}>{options.map(([key, name]) =>
    <button key={key} disabled={disabled} aria-pressed={value === key} onClick={() => change(key)}>{name}</button>)}</div>;
}

export function ProgressRing({ learned, total }: { learned: number; total: number }) {
  const percent = learned / Math.max(total, 1) * 100;
  return <div className="progress-ring" role="img" aria-label={`已学 ${learned} / ${total}`}>
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>
      {percent > 0 && <circle cx="50" cy="50" r="44" pathLength="100" strokeDasharray={`${percent} 100`}/>}</svg>
    <strong>{percent > 0 && percent < 1 ? "<1" : Math.floor(percent)}<small>%</small></strong>
  </div>;
}

export function TierProgress() {
  const { home } = useLearning();
  return <section className="card stack tier-card"><Heading icon={Layers3} zh="分级进度" en="Progress"/>
    {home.tiers.map(({ tier, learned, total }) => <div key={tier} className={`tier tier-${tier}`}>
      <div className="row spread"><b>{tiers[tier]} <small>{tierEnglish[tier]}</small></b><span>{number(learned)} / {number(total)}</span></div>
      <div className="track"><div style={{ width: `${total > 0 ? 100 * learned / total : 0}%` }}/></div>
    </div>)}
  </section>;
}

export function Speaker({ text: value, accent, label, speaker, castSeed }: { text: string; accent?: "us" | "uk"; label?: string; speaker?: SpeakerRole; castSeed?: string }) {
  const { home: { settings } } = useLearning();
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const phrase = text(value);
  if (!phrase) return null;
  if (!ttsSupported) return label ? <small>此设备不支持朗读</small> : null;
  function toggle() {
    if (playing) { stopSpeaking(); return; }
    setFailed(false);
    setPlaying(true);
    const reset = () => setPlaying(false);
    speak(phrase, { ...settings, accent: accent ?? settings.accent, speaker, castSeed }, reset, () => { reset(); setFailed(true); }, reset);
  }
  return <span className="audio-button"><button className={label ? "soft" : "icon sound"}
    aria-label={playing ? "停止朗读" : `朗读 ${label ?? ""} ${phrase.slice(0, 75)}`} onClick={toggle}>
    {playing ? <Square size={17} fill="currentColor"/> : <Volume2 size={label ? 24 : 20} strokeWidth={2.6}/>}
    {playing && label ? "停止 Stop" : label}</button>{failed && <small role="alert">朗读不可用</small>}</span>;
}

export function Repeat({ text, check = false }: { text: string; check?: boolean }) {
  const recorder = useRecorder();
  const { home } = useLearning();
  const recognition = useSpeechCheck(text, home.settings.accent);
  const recording = recorder.state === "recording";
  const busy = recorder.state !== "idle";
  return <div className="repeat">
    <div className="row wrap center">
      {recordingSupported && !recorder.denied && <button className={recording ? "danger" : "purple"} disabled={recognition.listening || (busy && !recording)}
        onClick={recording ? recorder.stop : recorder.start} aria-label={`${recording ? "停止录音" : "录音跟读"} ${text}`}>
        {recording ? <Square size={17} fill="currentColor"/> : <Mic size={19}/>}{recording ? "停止 Stop" : busy ? "请稍候…" : recorder.audioUrl ? "重录 Retry" : "录音跟读 Record"}</button>}
      {check && checkSupported && <button className="soft" disabled={busy || recognition.listening} onClick={recognition.start}><AudioLines size={20}/>{recognition.listening ? "正在听…" : "语音识别 Check"}</button>}
    </div>
    {!recordingSupported && check && <small>此设备无法录音，请大声跟读并自行对比。</small>}
    {recorder.audioUrl && <div className="row center wrap"><audio controls src={recorder.audioUrl} aria-label="我的录音" onPlay={stopSpeaking}/><Speaker text={text} label="听原音"/></div>}
    {recognition.transcript && <p role="status">识别结果 {recognition.transcript} · 词语匹配 {recognition.score}%</p>}
    <Notice error={recorder.error || recognition.error}/>
  </div>;
}

export function Favorite({ word, changed }: { word: Word; changed?: (value: boolean) => void }) {
  const client = useQueryClient();
  const toggle = useMutation({ mutationFn: () => api.toggleFavorite({ word: word.word }), onSuccess: result => {
    changed?.(result.favorite);
    void client.invalidateQueries({ queryKey: ["word", word.word] });
    void client.invalidateQueries({ queryKey: ["words"] });
    void client.invalidateQueries({ queryKey: ["home"] });
  } });
  return <div><button className={`icon ${word.favorite ? "loved" : ""}`} aria-pressed={word.favorite} aria-label={`${word.favorite ? "取消收藏" : "收藏"} ${word.word}`}
    disabled={toggle.isPending} onClick={() => toggle.mutate()}><Heart size={21} fill={word.favorite ? "currentColor" : "none"}/></button>
    <Notice error={toggle.error && "收藏失败"}/></div>;
}

export function Pronunciation({ word, details }: { word: Word; details?: Details | null }) {
  const name = text(word.word);
  return <div className="pronunciation">
    <h1 lang="en" style={{ fontSize: `clamp(30px, ${Math.min(13, 139 / Math.max(1, name.length))}vw, 56px)` }}>{name}</h1>
    <p className="ipa">{details && (text(details.phoneticUs) || text(details.phoneticUk)) ? `US ${text(details.phoneticUs)}  ·  UK ${text(details.phoneticUk)}` : text(word.phonetic) || "基础词库暂无音标"}</p>
    {ttsSupported ? <div className="row center"><Speaker text={name} accent="us" label="美音 US"/><Speaker text={name} accent="uk" label="英音 UK"/></div>
      : <small>此设备不支持朗读，请参考音标和发音提示练习。</small>}
  </div>;
}

export function Meaning({ word, details, failed, retry, favoriteChanged }: {
  word: Word; details?: Details | null; failed: boolean; retry: () => void; favoriteChanged?: (value: boolean) => void;
}) {
  const sameRoot = strings(details?.sameRoot ?? []);
  const confusables = records(details?.confusables ?? []);
  const forms = records(word.forms);
  return <div className="meaning stack">
    <section className="card stack">
      <div className="row spread"><div className="row wrap"><span className="badge violet">{tiers[word.tier]}</span>
        {strings(word.tags).map(tag => <span className="badge" key={tag}>{tag.toUpperCase()}</span>)}</div>
        <Favorite word={word} changed={favoriteChanged}/></div>
      <div><h2>释义 <small>Definitions · {strings(word.pos).join(" ")}</small></h2>
        {strings(word.definitionsZh).map((line, index) => <p key={index}>{line}</p>)}</div>
      <div>{strings(word.definitionsEn).map((line, index) => <p className="muted" lang="en" key={index}>{line}</p>)}</div>
      {!details && (failed ? <Notice error="详解暂时不可用" retry={retry}/> : <Loading>例句与搭配生成中…</Loading>)}
    </section>
    {details && <>
      <section className="tip"><Heading icon={Ear} zh="发音提示" en="Pronunciation"/><p>{text(details.pronunciationTipZh)}</p></section>
      <section className="card stack"><h2>义项与例句 <small>Examples</small></h2>
        {records(details.senses).map((sense, index) => <div className="sense" key={index}>
          <b>{index + 1}. {text(sense.pos)} {text(sense.zh)}</b><p>{text(sense.en)}</p>
          <div className="example"><div className="row spread"><strong lang="en">{text(sense.exampleEn)}</strong><Speaker text={sense.exampleEn}/></div>
            <p className="muted">{text(sense.exampleZh)}</p></div></div>)}
      </section>
      <section className="card stack"><h2>常用搭配 <small>Collocations</small></h2>
        <div className="row wrap">{strings(details.collocations).map(item => <span className={ttsSupported ? "badge with-audio" : "badge"} key={item}>{item}<Speaker text={item.split(/[（(]/)[0] ?? item}/></span>)}</div>
        <h2>词根词缀 <small>Word family</small></h2><p>{text(details.rootAffixZh)}</p>
        {sameRoot.length > 0 && <div><b>同根词</b>{sameRoot.map(item => <div className="row spread" key={item}>{item}<Speaker text={item.split(/[（(]/)[0] ?? item}/></div>)}</div>}
        {confusables.length > 0 && <div><h2>易混词 <small>Confusables</small></h2>{confusables.map(item => <div className="row" key={item.word}><b>{text(item.word)}</b><Speaker text={item.word}/><span>{text(item.noteZh)}</span></div>)}</div>}
      </section>
    </>}
    {forms.length > 0 && <section className="card stack"><h2>词形变化 <small>Forms</small></h2><div className="row wrap">{forms.map(({ label, value }) =>
      <span key={text(label)+text(value)} className={ttsSupported ? "badge with-audio" : "badge"}>{text(label)} · {text(value)}<Speaker text={value}/></span>)}</div></section>}
  </div>;
}

export function WordDetail({ name, close }: { name: string; close: () => void }) {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["word", name], queryFn: () => api.getWord({ word: name }) });
  const data = text(query.data?.word?.word) ? query.data : undefined;
  const more = useQuery({ queryKey: ["enrichment", name], enabled: !!data && !data.enrichment, staleTime: Infinity, retry: false,
    queryFn: async () => {
      const result = (await withTimeout(() => api.enrichWords({ words: [name] }))).results?.[name];
      if (!result) throw new Error("暂时无法生成详解");
      return result;
    },
  });
  const mastered = data?.word.status === "mastered";
  const update = useMutation({ mutationFn: () => api.setWordMastered({ word: name, mastered: !mastered }),
    onSuccess: async () => { await Promise.all(["word", "words", "home"].map(key => client.invalidateQueries({ queryKey: [key] }))); },
  });
  const details = data?.enrichment ?? more.data;
  return <Modal title="单词详解" close={close}>
    <div className="overlay-content stack">
      <div className="toolbar row spread"><h2>单词详解 <small>Word details</small></h2><button className="icon" aria-label="关闭单词详解" onClick={close}><X/></button></div>
      {query.isPending ? <Loading/> : data ? <>
        <section className="card stack center-text"><Pronunciation word={data.word} details={details}/><Repeat text={name} check/>
          <button className="soft" disabled={update.isPending} onClick={() => update.mutate()}>{mastered ? <RefreshCw size={19}/> : <Check size={19}/>}{mastered ? "重新学习 Relearn" : "标为已掌握 Mark mastered"}</button>
          <Notice error={update.error}/></section>
        <Meaning word={data.word} details={details} failed={more.isError} retry={() => void more.refetch()}/>
      </> : <Notice error="无法获取这个单词" retry={() => void query.refetch()}/>}
    </div>
  </Modal>;
}
