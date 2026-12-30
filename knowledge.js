import {skills} from './skills.js'
export const facts=[
 {terms:'agent agents planning orchestration tools browser approval recovery агент планирован оркестрац браузер подтвержден восстанов',stack:['Python','Playwright','Qwen','Local inference','Evaluation'],metric:'40 / 40',caption:'Held-out synthetic browser tasks completed in each of three configurations.',ru:'Локальный агент планирует работу в браузере, запрашивает подтверждение и проверяет изменения. После прерывания он восстановил операцию без повторной записи.'},
 {terms:'rag retrieval search knowledge citations memory embeddings rerank bm25 vector documents поиск памят документ цитат источник эмбеддинг ретрив',stack:['Python','RAG','BM25','Reranking','Local inference','Evaluation'],metric:'93.2%',caption:'Hit@1 after reranking, up from 84.1% on the synthetic benchmark.',ru:'Ops RAG находит нужную версию инструкции и приводит точную цитату. Переранжирование повысило Hit@1 с 84,1% до 93,2% на тестовом наборе.'},
 {terms:'tuning finetuning fine lora training adaptation extraction обучен дообуч адаптац извлечен',stack:['Python','Qwen','LoRA','Local inference','Evaluation'],metric:'40 / 40',caption:'Correct extractions with LoRA on held-out synthetic examples. Rules also scored 40, the base model scored 8.',ru:'Для извлечения данных адаптер LoRA и правила дали 40 верных ответов из 40, базовая модель — 8. Проверка проведена на отложенных синтетических примерах.'},
 {terms:'vision visual figma design layout screenshots copy frontend qa тестирован макет дизайн зрени визуаль скриншот',stack:['Python','Playwright','Figma','Evaluation'],metric:'4 → 0',caption:'Planted differences before and after fixing the demo page, including a 52 px shift.',ru:'Design QA Review сверяет макет Figma, текст и сайт. В демо он находит четыре расхождения и создаёт тесты Playwright.'},
 {terms:'infrastructure privacy private queue inference routing budget docker ollama reliability cloud deployment инфраструкт приватн очеред инференс маршрутиз бюджет отказ',stack:['Python','Docker','Ollama','Local inference','Queues'],metric:'200',caption:'Jobs processed in a synthetic queue benchmark. The demo also covers timeouts, retries and worker crashes.',ru:'Private Inference Pipeline выбирает локальную или внешнюю модель по бюджету и правилам приватности. В демо проверены повторные попытки и восстановление после сбоя.'},
 {terms:'evaluation eval regression quality testing release github actions ci benchmark gates оценк качеств регресси релиз метрик проверк',stack:['Python','GitHub Actions','RAG','Evaluation'],metric:'3 / 3',caption:'Deliberate regressions caught across ten synthetic release scenarios.',ru:'LLM Release Gate сравнивает версии модели, промпта и поиска. Проверка обнаружила все три намеренные регрессии в десяти тестовых сценариях.'},
 {terms:'automation quality testing playwright api ai regression checkout browser автоматиз тестирован регрессия qa',stack:['Playwright','Node.js','REST API','AI Evaluation','GitHub Actions'],metric:'Executable demo',caption:'Browser checkout, API contracts and deterministic assistant evaluation with planted regressions.',ru:'Quality Gate Lab проверяет браузерный checkout, API-контракт и AI-ответы. В демонстрации есть намеренно внесённые регрессии.'}
]
const words=s=>(s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>1)
const corpus=facts.map((f,i)=>new Set(words(f.terms+' '+f.stack.join(' ')+' '+skills[i].project+' '+skills[i].name)))
const vocab=[...new Set(corpus.flatMap(x=>[...x]))]
const idf=vocab.map(t=>1+Math.log(8/(1+corpus.filter(x=>x.has(t)).length)))
const norm=v=>Math.hypot(...v)||1
const unit=v=>{const d=norm(v);return v.map(x=>x/d)}
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
export const vectors=corpus.map(row=>unit(vocab.map((t,i)=>row.has(t)?idf[i]:0)))
export const similarities=vectors.map(a=>vectors.map(b=>dot(a,b)))
export function retrieve(q){
 const tokens=words(q),ru=/[а-яё]/i.test(q),lead=/\blead\b|лид[а-я]*|руковод|управлен.*команд/i.test(q)
 const matched=vocab.map((term,i)=>tokens.some(t=>t===term||(/[а-я]/i.test(term)&&t.startsWith(term))||(term.length>=5&&t===term+'s'))?idf[i]:0)
 const query=unit(matched)
 // Prefer explicit skill names over incidental technology mentions in other cases.
 const direct=[/\bagents?\b|агент/i,/\brag\b|retrieval|поиск/i,/lora|fine.?tun|дообуч/i,/figma|vision|зрени/i,/infrastructure|infra\b|инфраструкт/i,/evaluation|evals?\b|оценк/i,/automation|автоматиз/i]
 const scores=vectors.map((v,i)=>({i,score:dot(v,query)+(direct[i].test(q)?1:0)})).sort((a,b)=>b.score-a.score)
 let ids=scores.filter(x=>x.score>.001&&x.score>=scores[0].score*.25).slice(0,3).map(x=>x.i)
 if(/локальн.*агент|local (workflow )?agents?/i.test(q)&&!ids.includes(0))ids.unshift(0)
 if(lead&&!direct.some(re=>re.test(q)))ids=[0,4,5]
 const caveat=lead?(ru?'Проекты подтверждают инженерный опыт. В резюме нет данных о руководстве командой или найме, поэтому уровень Lead по этим материалам подтвердить нельзя.':'The projects show hands-on engineering. The CV does not document team management or hiring, so it cannot establish Lead-level experience on its own.'):''
 const answer=ids.length?[caveat,...ids.slice(0,2).map(i=>ru?facts[i].ru:skills[i].text+' '+facts[i].metric+' — '+facts[i].caption)].filter(Boolean).join('\n\n'):(ru?'В портфолио нет точного совпадения. Попробуйте «RAG», «локальные агенты», «LoRA» или «автоматизация».':'I couldn’t match that to a documented project. Try retrieval, local agents, LoRA, visual QA or automation.')
 return {ids,answer,ru,lead,scores,tokens:tokens.length,matched:vocab.filter((_,i)=>matched[i])}
}
// The model chooses evidence and presentation. All visible claims are sourced.
export function promptFor(q,result){
 const catalog=skills.map((s,i)=>i+' '+s.name+' / '+s.project+' / '+facts[i].stack.join(', ')+' / '+s.text).join('\n')
 return [{role:'system',content:'Route a portfolio question to the projects below. Return ONLY JSON {"ids":[0,1],"focus":"overview"}. Choose up to three relevant numeric IDs. Use an empty array for unrelated questions. Focus must be overview, metrics, or stack. Prefer metrics for tests or results, stack for tools or languages. Never invent IDs.\n'+catalog+'\nSearch candidates: '+result.ids.join(', ')},{role:'user',content:q}]
}
export function ground(text,result){
 const raw=JSON.parse(text.match(/\{[^{}]*\}/)?.[0]||'null')
 if(!Array.isArray(raw?.ids)||!['overview','metrics','stack'].includes(raw.focus))throw Error('Invalid evidence selection')
 const candidates=[...new Set(raw.ids.filter(i=>Number.isInteger(i)&&skills[i]))]
 const ids=result.ids.length?[...new Set([...candidates.filter(i=>result.ids.includes(i)),...result.ids])].slice(0,3):candidates.slice(0,3)
 if(!ids.length)return result
 const answer=ids.map(i=>{
  const f=facts[i],s=skills[i]
  let body=result.ru?f.ru:s.text+' '+s.proof
  if(raw.focus==='metrics')body=result.ru?f.ru:f.metric+' — '+f.caption
  if(raw.focus==='stack')body=f.stack.join(' · ')+'\n'+(result.ru?f.ru:s.text)
  return body.startsWith(s.project+' ')?body:s.project+'\n'+body
 }).join('\n\n')
 return {...result,ids,answer,focus:raw.focus}
}
