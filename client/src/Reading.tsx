import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, Check, ChevronRight, History, Languages, Newspaper, Sparkles, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { Chips, Heading, Loading, Modal, Notice, Speaker, dateLabel, useLearning } from "./ui";

const topics = ["科技 Technology", "环境 Environment", "教育 Education", "健康 Health", "城市生活 City Life", "旅行 Travel", "工作 Work", "文化 Culture"];
type Article = ApiResponse<typeof api, "getReading">;

function Passage({ article }: { article: Article }) {
  const [translated, setTranslated] = useState(false);
  const [selected, setSelected] = useState<number[]>(article.answers ?? [-1, -1, -1]);
  const client = useQueryClient();
  const { openWord } = useLearning();
  const targets = new Set(article.vocab.map(item => item.word.toLowerCase()));
  const submit = useMutation({ mutationFn: () => api.submitReading({ id: article.id, answers: selected }),
    onSuccess: result => {
      client.setQueryData(["reading", article.id], { ...article, score: result.score, answers: selected });
      void client.invalidateQueries({ queryKey: ["readings"] });
    },
  });
  const score = submit.data?.score ?? article.score;
  const graded = score !== null;
  return <>
    <section className="card stack">
      <div><span className="badge violet">{article.topic}</span><h1 lang="en">{article.titleEn}</h1><p>{article.titleZh}</p></div>
      <div className="row spread wrap"><Speaker text={article.passageEn} label="朗读全文 Listen"/>
        <button className="link" onClick={() => setTranslated(!translated)}><Languages size={19}/>{translated ? "隐藏译文" : "显示译文"}</button></div>
      <p className="passage" lang="en">{article.passageEn.split(/(\b[a-z]+\b)/gi).map((part, index) => targets.has(part.toLowerCase()) ? <mark key={index}>{part}</mark> : part)}</p>
      {translated && <p className="translation">{article.passageZh}</p>}
    </section>
    <section className="card stack"><h2>重点词汇 <small>Vocabulary</small></h2>
      <div className="divided">{article.vocab.map(item => <div className="row spread vocab" key={item.word}>
        {item.inBook ? <button className="link" onClick={() => openWord(item.word.toLowerCase())}>{item.word}</button> : <b>{item.word}</b>}
        <span className="grow">{item.zh}</span><Speaker text={item.word}/>
      </div>)}</div>
    </section>
    <Heading icon={BookMarked} zh="阅读理解" en="Quiz"/>
    {article.questions.map((question, index) => {
      const answer = article.answers?.[index] ?? selected[index];
      const correct = answer === question.answerIndex;
      return <section className="card stack" key={index}>
        <div><h3>{index + 1}. {question.questionEn}</h3><p className="muted">{question.questionZh}</p></div>
        {question.options.map((option, optionIndex) => {
          const chosen = answer === optionIndex;
          const right = graded && optionIndex === question.answerIndex;
          return <button key={optionIndex} className={`option ${right ? "right" : chosen ? graded ? "wrong" : "chosen" : ""}`}
            disabled={graded || submit.isPending} aria-pressed={chosen} onClick={() => setSelected(current => current.map((value, key) => key === index ? optionIndex : value))}>
            <b>{"ABCD"[optionIndex]}</b><span className="grow">{option}</span>{right ? <Check/> : graded && chosen ? <X/> : null}</button>;
        })}
        {graded && <p><b>{correct ? "回答正确" : `正确选项 ${"ABCD"[question.answerIndex]}`} · 解析 </b>{question.explanationZh}</p>}
      </section>;
    })}
    <Notice error={submit.error}/>
    {graded ? <h2 role="status" className="card center-text">得分 Score · {score} / 3</h2> : <button className="primary huge" disabled={submit.isPending || selected.includes(-1)} onClick={() => submit.mutate()}>提交答案 Submit · {selected.filter(value => value >= 0).length} / 3</button>}
  </>;
}

function Reader({ id, close }: { id: number; close: () => void }) {
  const article = useQuery({ queryKey: ["reading", id], queryFn: () => api.getReading({ id }) });
  return <Modal title="阅读短文" close={close}><div className="overlay-content stack">
    <div className="toolbar row spread"><Heading icon={Newspaper} zh="阅读短文" en="Reading"/><button className="icon" onClick={close} aria-label="关闭短文"><X/></button></div>
    {article.isPending ? <Loading/> : article.data ? <Passage article={article.data}/> : <Notice error="短文加载失败" retry={() => void article.refetch()}/>}
  </div></Modal>;
}

export function Reading() {
  const [topic, setTopic] = useState(topics[0]!);
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [id, setId] = useState<number>();
  const client = useQueryClient();
  const history = useQuery({ queryKey: ["readings"], queryFn: () => api.listReadings({}) });
  const generate = useMutation({ mutationFn: () => api.generateReading({ topic, level }),
    onSuccess: article => {
      client.setQueryData(["reading", article.id], article);
      setId(article.id);
      void client.invalidateQueries({ queryKey: ["readings"] });
    },
  });
  return <div className="stack">
    <Heading icon={Newspaper} zh="阅读" en="Reading" page/>
    <section className="card stack"><h2>选择话题 <small>Topic</small></h2>
      <Chips label="话题" value={topic} options={topics.map(name => [name, name] as const)} change={setTopic} disabled={generate.isPending}/>
      <h2>阅读难度 <small>Level</small></h2>
      <Chips label="阅读难度" value={level} options={[[1, "核心 Core"], [2, "常用 Common"], [3, "进阶 Advanced"]]} change={setLevel} disabled={generate.isPending}/>
      <button className="primary huge" disabled={generate.isPending} onClick={() => generate.mutate()}><Sparkles/>生成新短文 Generate</button>
      {generate.isPending && <Loading>正在为你写短文，约需半分钟…</Loading>}
      <Notice error={generate.error && "短文生成失败，请稍后重试。"}/>
    </section>
    <Heading icon={History} zh="阅读记录" en="History"/>
    {history.isPending ? <Loading/> : !history.data ? <Notice error="无法加载阅读记录" retry={() => void history.refetch()}/> :
      <section className="card divided">{history.data.length ? history.data.map(item =>
        <button key={item.id} className="history-row" onClick={() => setId(item.id)}>
          <span className="grow"><strong>{item.titleEn}</strong><span>{item.titleZh}</span><small>{item.topic} · {dateLabel(item.createdAt)}</small></span>
          <span className="badge">{item.score === null ? "待答题" : `${item.score} / ${item.totalQuestions}`}</span><ChevronRight size={20}/>
        </button>) : <p className="muted center-text">还没有阅读记录。选择话题，生成第一篇短文吧！</p>}</section>}
    {id && <Reader id={id} close={() => setId(undefined)}/>}
  </div>;
}
