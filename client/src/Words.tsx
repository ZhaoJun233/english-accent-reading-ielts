import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { api, type ApiRequest } from "./api";
import { numeric, records, strings, text } from "./data";
import { Chips, Favorite, Heading, Loading, Notice, Speaker, number, statuses, tiers, useLearning } from "./ui";

type Filters = Pick<Required<ApiRequest<typeof api, "listWords">>, "tier" | "exam" | "status">;
const initial: Filters = { tier: 0, exam: "all", status: "all" };

export function Words() {
  const { openWord } = useLearning();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(input.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [input]);
  const args = { ...filters, query, page, pageSize: 20 };
  const words = useQuery({ queryKey: ["words", args], queryFn: () => api.listWords(args) });
  const data = words.data;
  function filter(patch: Partial<Filters>) { setFilters({ ...filters, ...patch }); setPage(1); }
  function go(next: number) {
    setPage(next);
    try { start.current?.scrollIntoView?.({ block: "start" }); } catch {}
  }
  const current = numeric(data?.page ?? page, page);
  const pages = numeric(data?.pageCount ?? current, current);
  return <div className="stack">
    <Heading icon={BookOpen} zh="单词本" en="Words" page/>
    <section className="card stack filters">
      <div className="search row"><Search size={22}/><input aria-label="搜索单词或中文释义" placeholder="搜索单词或中文释义" type="text" inputMode="search" value={input} onChange={event => setInput(event.target.value)}/>
        {input && <button className="icon" aria-label="清空搜索" onClick={() => setInput("")}><X size={20}/></button>}</div>
      <div><b>分级 <small>Tier</small></b><Chips label="分级" options={[[0, "全部"], [1, "核心高频"], [2, "常用"], [3, "进阶"]]} value={filters.tier} change={tier => filter({ tier })}/></div>
      <div><b>考试 <small>Exam</small></b><Chips label="考试" options={[["all", "全部"], ["ielts", "雅思 IELTS"], ["toefl", "托福 TOEFL"]]} value={filters.exam} change={exam => filter({ exam })}/></div>
      <div><b>状态 <small>Status</small></b><Chips label="状态" options={[["all", "全部"], ["new", "未学"], ["learning", "学习中"], ["due", "到期"], ["mastered", "已掌握"], ["favorite", "收藏"]]} value={filters.status} change={status => filter({ status })}/></div>
    </section>
    <div className="list-anchor" ref={start}>{data && <b>共 {number(data.total)} 词 <small>Results</small></b>}</div>
    {words.isPending ? <Loading/> : !data ? <Notice error="词库加载失败" retry={() => void words.refetch()}/> : !data.total ?
      <div className="card stack center-text"><h2>没有匹配的单词</h2><button className="soft" onClick={() => { setInput(""); filter(initial); }}>清除筛选 Clear filters</button></div> : <>
      <div className="card divided word-list">{records(data.items).filter(word => text(word.word)).map(word => <div key={word.word} className="row word-row">
        <button className="word-link grow" onClick={() => openWord(word.word)}>
          <span className="row wrap"><strong lang="en">{word.word}</strong><span className="ipa">{text(word.phonetic)}</span></span>
          <span className="gloss">{strings(word.pos).join(" ")} {strings(word.definitionsZh)[0]?.replace(/^[a-z]+\.\s*/i, "")}</span>
          <span className="row"><span className="badge violet">{tiers[word.tier]}</span><span className={`badge ${word.status}`}>{text(statuses[word.status])}</span></span>
        </button><Favorite word={word}/><Speaker text={word.word}/>
      </div>)}</div>
      <div className="row spread pagination"><button className="soft" disabled={current === 1} onClick={() => go(current - 1)}><ChevronLeft size={18}/>上一页</button>
        <small>第 {current} / {pages} 页 · 共 {number(data.total)} 词</small>
        <button className="soft" disabled={current === pages} onClick={() => go(current + 1)}>下一页<ChevronRight size={18}/></button></div>
    </>}
  </div>;
}
