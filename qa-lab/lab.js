import {checkout,fixtureAssistant,evaluateReply,evalCases} from "./domain.js";
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let report=null;
const check=(condition,detail)=>{if(!condition)throw Error(detail);return detail};
$("run").onclick=async()=>{
 const regression=$("scenario").value==="1",start=performance.now(),results=[];
 $("run").disabled=$("scenario").disabled=$("export").disabled=true;$("results").replaceChildren();$("passed").textContent=$("failed").textContent="0";$("duration").textContent="—";$("status").textContent="Running…";
 async function run(id,name,fn){const t=performance.now();let status="pass",detail;try{detail=await fn()}catch(e){status="fail";detail=e.message}const row={id,name,status,detail,ms:Math.round(performance.now()-t)};results.push(row);const li=document.createElement("li");for(const [tag,value,cls] of [["span",id,""],["span",name,""],["strong",status.toUpperCase(),status],["small",detail,""]]){const n=document.createElement(tag);n.textContent=value;n.className=cls;li.append(n)}$("results").append(li);$("passed").textContent=results.filter(r=>r.status==="pass").length;$("failed").textContent=results.filter(r=>r.status==="fail").length;await sleep(100)}
 try{
 const frame=$("fixture");const ready=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("Fixture timed out")),5000);frame.addEventListener("load",()=>{clearTimeout(timeout);resolve()},{once:true})});frame.src="./shop.html?regression="+Number(regression)+"&run="+Date.now();await ready;
 await run("UI-01","Empty cart guard",()=>check(frame.contentDocument.querySelector("#checkout").disabled,"Checkout disabled for empty cart"));
 await run("UI-02","Checkout journey",async()=>{const doc=frame.contentDocument;for(const label of ["Add Keyboard","Add Mouse"]){[...doc.querySelectorAll("button")].find(b=>b.textContent===label).click();await sleep(100)}doc.querySelector("#checkout").click();const actual=doc.querySelector("#total").textContent;return check(actual==="€128.00","Expected €128.00 · actual "+actual)});
 await run("API-01","Checkout service contract",()=>{const v=checkout([{id:"keyboard",quantity:1},{id:"mouse",quantity:1}],regression);return check(v.total===12800,"Expected 12800 cents · actual "+v.total)});
 await run("API-02","Invalid input rejection",()=>{try{checkout([{id:"mouse",quantity:-1}],regression)}catch{return "Negative quantity rejected"}throw Error("Invalid quantity accepted")});
 for(const c of evalCases)await run(c.id,c.question,()=>{const reply=fixtureAssistant(c.question,regression),scores=evaluateReply(reply,c);return check(Object.values(scores).every(Boolean),JSON.stringify(scores)+" · "+reply.answer)});
 }catch(e){await run("RUN","Runner setup",()=>{throw e})}
 const elapsed=Math.round(performance.now()-start),blocked=results.some(r=>r.status==="fail");report={mode:regression?"regression":"baseline",release:blocked?"BLOCKED":"PASSED",elapsedMs:elapsed,results};$("duration").textContent=elapsed+" ms";$("status").textContent=blocked?"Release blocked — investigate failed checks":"Release gate passed";$("status").className=blocked?"fail":"pass";$("run").disabled=$("scenario").disabled=$("export").disabled=false;
};
$("export").onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="quality-gate-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
