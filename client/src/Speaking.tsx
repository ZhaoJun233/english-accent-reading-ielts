import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Ear, Languages, MessagesSquare, Mic, Play, Square, X } from "lucide-react";
import { api } from "./api";
import { drills, scenes, type Role, type Scene } from "./dialogues";
import { Chips, ErrorBoundary, Heading, Modal, Notice, Repeat, Speaker, useLearning } from "./ui";
import { numeric } from "./data";
import { speak, stopSpeaking, ttsSupported, useVoiceCast, type CastMember } from "./speech";

const castLabel = (member: CastMember, fallback: string) => member.voice
  ? `${member.voice.name.replace(/^(Microsoft|Google)\s+/i, "").split(/\s*[(（-]/)[0]}${member.gender === "female" ? " · 女声" : member.gender === "male" ? " · 男声" : ""}`
  : fallback;

function Dialogue({ scene, close }: { scene: Scene; close: () => void }) {
  const { home: { settings, dialogueCompletions } } = useLearning();
  const client = useQueryClient();
  const [translated, setTranslated] = useState(true);
  const [role, setRole] = useState<Role | "both">("both");
  const [shown, setShown] = useState<number[]>([]);
  const [playing, setPlaying] = useState(-1);
  const [turn, setTurn] = useState(0);
  const [error, setError] = useState("");
  const bubbles = useRef<(HTMLDivElement | null)[]>([]);
  const complete = useMutation({ mutationFn: () => api.completeDialogue({ sceneId: scene.id }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["home"] }),
  });
  const count = complete.data?.completions ?? numeric(dialogueCompletions?.[scene.id] ?? 0);
  const cast = useVoiceCast(settings.accent, scene.id);
  function play(index: number, all: boolean) {
    const line = scene.lines[index];
    stopSpeaking();
    setError("");
    if (!line) { setPlaying(-1); return; }
    setPlaying(index);
    speak(line.en, { ...settings, speaker: line.speaker, castSeed: scene.id, pauseAfterMs: all ? 430 : 0 }, () => {
      if (all) play(index + 1, true);
      else { setPlaying(-1); setTurn(index + 1); }
    }, () => { setPlaying(-1); setError("暂时无法朗读，请查看文字练习。"); }, () => setPlaying(-1));
  }
  function advance(index: number, side: Role | "both") {
    setTurn(index);
    if (side !== "both" && ttsSupported && scene.lines[index] && scene.lines[index]?.speaker !== side) play(index, false);
  }
  function choose(side: Role | "both") {
    stopSpeaking();
    setRole(side);
    setShown([]);
    advance(0, side);
  }
  useEffect(() => {
    const index = playing >= 0 ? playing : role === "both" ? -1 : turn;
    try { bubbles.current[index]?.scrollIntoView?.({ block: "nearest" }); } catch {}
  }, [playing, turn, role]);
  const active = scene.lines[turn];
  return <Modal title={scene.titleZh} close={close}>
    <div className="overlay-content stack">
      <div className="toolbar row spread"><Heading icon={scene.icon} zh={scene.titleZh} en={scene.titleEn}/><button className="icon" aria-label="关闭对话" onClick={close}><X/></button></div>
      <section className="card stack">
        <div className="row wrap spread"><span className="badge violet">{scene.level} · 已完成 {count} 次</span>
          <button className="link" onClick={() => setTranslated(!translated)}><Languages size={19}/>{translated ? "隐藏译文" : "显示译文"}</button></div>
        <Chips label="角色扮演 Role-play" value={role} options={[["both", "听对话 Listen"], ["A", "扮演 A"], ["B", "扮演 B"]]} change={choose}/>
        {ttsSupported && <small>音色 Cast：A {castLabel(cast.A, "高音")} · B {castLabel(cast.B, "低音")}{!cast.distinct && "（系统语音不足，用音调区分）"}</small>}
        {role === "both" && (ttsSupported ? <button className="primary" onClick={() => playing >= 0 ? stopSpeaking() : play(0, true)}>
          {playing >= 0 ? <><Square size={16}/>停止 Stop</> : <><Play size={18} fill="currentColor"/>播放全部 Play all</>}</button> : <small>此设备不支持朗读，请对照台词练习。</small>)}
        {role !== "both" && <small>请大声读出你的台词。点击模糊的气泡可查看对方台词。</small>}
        <Notice error={error}/>
      </section>
      {scene.lines.map((line, index) => {
        const hidden = role !== "both" && role !== line.speaker && !shown.includes(index);
        const current = playing === index || (role !== "both" && turn === index);
        return <div key={index} ref={node => { bubbles.current[index] = node; }} className={`bubble side-${line.speaker} ${current ? "current" : ""}`}>
          <div className="row spread"><b>{line.speaker}{role === line.speaker && " · 我 You"}</b><Speaker text={line.en} speaker={line.speaker} castSeed={scene.id}/></div>
          {hidden ? <button className="blurred" aria-label={`显示第 ${index + 1} 句`} onClick={() => setShown([...shown, index])}><span>{line.en}</span><b>点击查看 Tap</b></button>
            : <><strong lang="en">{line.en}</strong>{translated && <p>{line.zh}</p>}</>}
        </div>;
      })}
      {role !== "both" && <div className="role-control"><button className="primary" disabled={playing >= 0} onClick={() => active ? advance(turn + 1, role) : choose(role)}>
        {playing >= 0 ? "对方正在说…" : !active ? "再练一次 Replay" : active.speaker === role ? "我读完了 Next" : "下一句 Next"}<ChevronRight size={19}/></button></div>}
      <section className="card stack"><h2>重点短语 <small>Key phrases</small></h2>
        {scene.keyPhrases.map(phrase => <div className="phrase" key={phrase.en}>
          <div className="row spread"><div><strong>{phrase.en}</strong><p>{phrase.zh}</p></div><Speaker text={phrase.en}/></div>
          <Repeat text={phrase.en}/></div>)}
      </section>
      <Notice error={complete.error}/>
      <button className="primary huge" disabled={complete.isPending || complete.isSuccess} onClick={() => complete.mutate()}><Check/>{complete.isSuccess ? `已完成 ${count} 次 · Completed` : "完成本场景 Finish"}</button>
      {complete.isSuccess && <button className="soft" onClick={close}>返回口语 Speaking</button>}
    </div>
  </Modal>;
}

export function Speaking({ initial }: { initial?: Scene }) {
  const { home } = useLearning();
  const [scene, setScene] = useState(initial);
  const [index, setIndex] = useState(0);
  const drill = drills[index]!;
  function next(step: number) { stopSpeaking(); setIndex((index + step + drills.length) % drills.length); }
  return <div className="stack">
    <Heading icon={Mic} zh="口语" en="Speaking" page/>
    <section className="card stack">
      <div className="row spread"><Heading icon={Ear} zh="发音小课" en="Pronunciation"/><small>{index + 1} / {drills.length}</small></div>
      <div className="row spread drill"><button className="icon" aria-label="上一个发音" onClick={() => next(-1)}><ChevronLeft/></button>
        <div className="center-text"><div className="row wrap center"><strong>{drill.text}</strong><Speaker text={drill.text}/></div><span className="ipa">美音 US {drill.ipa}</span></div>
        <button className="icon" aria-label="下一个发音" onClick={() => next(1)}><ChevronRight/></button></div>
      <p className="tip">{drill.tip}</p><Repeat key={drill.text} text={drill.text} check/>
    </section>
    <Heading icon={MessagesSquare} zh="日常对话" en="Daily dialogues"/>
    <div className="scene-grid">{scenes.map(item => <button key={item.id} className="card scene" onClick={() => { stopSpeaking(); setScene(item); }}>
      <span className="row spread"><span className="tile"><item.icon size={27} strokeWidth={2.6}/></span><small>{item.level}</small></span>
      <b>{item.titleZh}</b><small>{item.titleEn}</small>
      {!!numeric(home.dialogueCompletions?.[item.id] ?? 0) && <span className="row completed"><CheckCircle2 size={16}/>已完成 {home.dialogueCompletions[item.id]} 次</span>}
    </button>)}</div>
    {scene && <ErrorBoundary key={scene.id} close={() => setScene(undefined)}><Dialogue scene={scene} close={() => setScene(undefined)}/></ErrorBoundary>}
  </div>;
}
