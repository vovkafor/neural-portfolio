import {skills} from './skills.js'
import {retrieve,promptFor,vectors,ground} from './knowledge.js'
const $=id=>document.getElementById(id)
export const stats={engine:'Local TF–IDF',rate:null,dimensions:vectors[0].length,matches:[],terms:[]}
export function initGuide({visit,preview,onChange}){
 const panel=$('guide'),form=$('question'),input=$('query'),answer=$('answer'),sources=$('sources'),status=$('engine'),load=$('loadModel')
 let engine=null,kind='',job=0,abort=null,previous='',loading=false
 const setStatus=s=>{status.textContent=s}
 function close(){onChange(false);panel.hidden=true;document.body.classList.remove('asking');$('ask').setAttribute('aria-expanded','false');$('ask').focus({preventScroll:true})}
 $('ask').onclick=()=>{if(!panel.hidden)return close();panel.hidden=false;document.body.classList.add('asking');$('ask').setAttribute('aria-expanded','true');input.focus({preventScroll:true});onChange(true)}
 $('dismiss').onclick=close
 panel.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();close()}}
 panel.querySelectorAll('[data-query]').forEach(b=>b.onclick=()=>{input.value=b.dataset.query;form.requestSubmit()})
 async function detect(){
  if(['localhost','127.0.0.1'].includes(location.hostname)){
   try{const r=await fetch('/api/model');if(r.ok&&(await r.json()).model==='qwen2.5:1.5b'){kind='ollama';stats.engine='Ollama · Qwen 1.5B';load.hidden=true;setStatus(stats.engine);return}}catch{}
  }
  try{if(globalThis.LanguageModel&&await LanguageModel.availability()!=='unavailable'){kind='native';load.textContent='Enable browser AI';load.title='Your browser may download an on-device language model.';return}}catch{}
  if(!navigator.gpu){load.hidden=true;setStatus('Local project search · Language model unavailable on this device')}
 }
 detect()
 load.onclick=async()=>{
  if(loading)return
  loading=true;load.disabled=true
  try{
   if(kind==='native'){
    setStatus('Preparing the browser model…');engine=await LanguageModel.create();stats.engine='Browser language model'
   }else{
    setStatus('Loading Qwen on this device…')
    const {CreateMLCEngine}=await import('./vendor/llm.js')
    const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('No WebGPU adapter');const precision=adapter.features.has('shader-f16')?'q4f16_1':'q4f32_1'
    engine=await CreateMLCEngine('Qwen2.5-0.5B-Instruct-'+precision+'-MLC',{initProgressCallback:r=>setStatus(r.text.slice(0,120))},{context_window_size:2048})
    kind='webgpu';stats.engine='WebGPU · Qwen 0.5B'
   }
   load.hidden=true;setStatus(stats.engine)
   if(previous){input.value=previous;form.requestSubmit()}
  }catch{engine=null;setStatus('Model unavailable. Local project search is ready.');load.disabled=false}
  finally{loading=false}
 }
 async function generate(messages,signal,id){
  let text='',tokens=0,start=performance.now()
  function chunk(s){if(id!==job)return;text+=s;stats.stream=text.slice(-85);onChange()}
  if(kind==='ollama'){
   const r=await fetch('/api/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages}),signal})
   if(!r.ok)throw Error('Local model offline')
   let buf=''
   for await(const block of r.body.pipeThrough(new TextDecoderStream())){
    const lines=(buf+block).split('\n');buf=lines.pop()
    for(const line of lines.filter(Boolean)){const data=JSON.parse(line);if(data.error)throw Error('Inference failed');chunk(data.message?.content||'');if(id===job&&data.done&&data.eval_duration)stats.rate=data.eval_count*1e9/data.eval_duration}
   }
  }else if(kind==='native'){
   const session=await engine.clone()
   try{for await(const s of session.promptStreaming(messages.map(m=>m.content).join('\n'),{signal}))chunk(s)}finally{session.destroy()}
  }else{
   const stream=await engine.chat.completions.create({messages,stream:true,stream_options:{include_usage:true},temperature:.08,max_tokens:165})
   for await(const part of stream){if(id!==job)break;chunk(part.choices[0]?.delta?.content||'');if(part.usage)tokens=part.usage.completion_tokens}
   if(id===job&&tokens)stats.rate=tokens*1000/(performance.now()-start)
  }
  if(!text.trim())throw Error('Empty generation');return text
 }
 form.onsubmit=async e=>{
  e.preventDefault();const q=input.value.trim();if(!q)return
  previous=q;const id=++job;abort?.abort();abort=new AbortController()
  const result=retrieve(q);stats.terms=result.matched;stats.rate=null;stats.stream=''
  function show(result,move){
  stats.matches=result.ids
  sources.replaceChildren();answer.textContent=result.answer
  for(const i of result.ids){
   const b=document.createElement('button');b.textContent=skills[i].name+' · '+skills[i].project
   b.onclick=()=>{close();visit(i)};sources.append(b)
  }
  if(move&&result.ids.length)preview(result.ids[0],result.ids)
  onChange()
  }
  show(result,true)
  if(result.lead||(!engine&&kind!=='ollama')){
   if(!loading)setStatus('Local project search · '+result.ids.length+' matches')
   return
  }
  setStatus(stats.engine+' · Generating on device…')
  try{
   const raw=await generate(promptFor(q,result),abort.signal,id)
   if(id!==job)return
   const chosen=ground(raw,result)
   show(chosen,chosen.ids[0]!==result.ids[0])
   setStatus(stats.engine+' · Selected verified project notes')
  }
  catch{if(id===job){answer.textContent=result.answer;setStatus('Showing local project evidence · Model selection unavailable')}}
 }
}
