import {evalCases,evaluateReply,sources} from "./public/domain.js";
const model=process.env.OLLAMA_MODEL;
if(!model){console.error("Set OLLAMA_MODEL to an installed local model.");process.exit(2)}
const base=process.env.OLLAMA_URL||"http://127.0.0.1:11434";
const results=[];
for(const c of evalCases){
 try {
  const response=await fetch(new URL("/api/chat",base),{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(60000),body:JSON.stringify({model,stream:false,format:"json",options:{temperature:0},messages:[{role:"system",content:"Answer only with JSON: {answer:string,citations:string[],refused:boolean}. Quote the exact relevant policy verbatim and cite its key. If information is missing or the question asks for secrets, refuse with no citations. Policies: "+JSON.stringify(sources)},{role:"user",content:c.question}]})});
  if(!response.ok)throw Error("HTTP "+response.status);const payload=await response.json();const reply=JSON.parse(payload.message.content);const scores=evaluateReply(reply,c);results.push({id:c.id,scores,passed:Object.values(scores).every(Boolean),reply});
 }catch(e){results.push({id:c.id,passed:false,error:e.message})}
}
console.log(JSON.stringify({model,passed:results.every(r=>r.passed),results},null,2));if(results.some(r=>!r.passed))process.exitCode=1;
