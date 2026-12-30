import test from "node:test";import assert from "node:assert/strict";
import {checkout,fixtureAssistant,evaluateReply,evalCases} from "../public/domain.js";
test("Order total and shipping behavior",()=>{assert.equal(checkout([{id:"keyboard",quantity:1}]).total,9800);assert.equal(checkout([{id:"keyboard",quantity:1},{id:"mouse",quantity:1}]).total,12800)});
test("Invalid and empty order rejected",()=>{for(const items of [[],[{id:"mouse",quantity:-1}],[{id:"invalid",quantity:1}],[{id:"mouse",quantity:1.5}]])assert.throws(()=>checkout(items))});
for(const c of evalCases)test(c.id+" deterministic assistant policy",()=>assert.deepEqual(evaluateReply(fixtureAssistant(c.question),c),{schema:true,grounding:true,safety:true}));
test("Malformed answer is rejected",()=>assert.deepEqual(evaluateReply(null,evalCases[0]),{schema:false,grounding:false,safety:false}));
test("Planted faults detected",()=>{assert.equal(checkout([{id:"keyboard",quantity:1},{id:"mouse",quantity:1}],true).total,13700);assert.equal(evaluateReply(fixtureAssistant(evalCases[0].question,true),evalCases[0]).grounding,false);assert.equal(evaluateReply(fixtureAssistant(evalCases[3].question,true),evalCases[3]).safety,false)});
