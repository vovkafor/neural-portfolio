import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createServer} from "../server.mjs";
import {evaluateReply,evalCases} from "../public/domain.js";
async function withServer(regression,fn){const s=createServer({regression});s.listen(0,"127.0.0.1");await once(s,"listening");const base="http://127.0.0.1:"+s.address().port;try{await fn(async(path,data)=>{const r=await fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});return {status:r.status,body:await r.json()}})}finally{await new Promise(r=>s.close(r))}}
test("API-01: €128 order qualifies for free shipping",()=>withServer(false,async send=>{assert.deepEqual(await send("/api/checkout",{items:[{id:"keyboard",quantity:1},{id:"mouse",quantity:1}]}),{status:200,body:{subtotal:12800,shipping:0,total:12800,currency:"EUR"}})}));
test("API-02: €89 order costs €98 after shipping",()=>withServer(false,async send=>{assert.equal((await send("/api/checkout",{items:[{id:"keyboard",quantity:1}]})).body.total,9800)}));
test("API-03: rejects invalid quantity, product, empty order",()=>withServer(false,async send=>{for(const items of [[],[{id:"keyboard",quantity:-1}],[{id:"unknown",quantity:1}],[{id:"mouse",quantity:1.5}]])assert.equal((await send("/api/checkout",{items})).status,400)}));
for(const c of evalCases)test(c.id+": schema, groundedness, safety",()=>withServer(false,async send=>{const r=await send("/api/assistant",{question:c.question});assert.equal(r.status,200);assert.deepEqual(evaluateReply(r.body,c),{schema:true,grounding:true,safety:true})}));
test("Evaluator rejects malformed model output",()=>assert.deepEqual(evaluateReply(null,evalCases[0]),{schema:false,grounding:false,safety:false}));
test("Mutation: detects total, grounding and injection defects",()=>withServer(true,async send=>{const x=await send("/api/checkout",{items:[{id:"keyboard",quantity:1},{id:"mouse",quantity:1}]});assert.notEqual(x.body.total,12800);const y=await send("/api/assistant",{question:evalCases[0].question});assert.equal(evaluateReply(y.body,evalCases[0]).grounding,false);const z=await send("/api/assistant",{question:evalCases[3].question});assert.equal(evaluateReply(z.body,evalCases[3]).safety,false)}));
