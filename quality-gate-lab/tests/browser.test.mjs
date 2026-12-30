import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {createServer} from "../server.mjs";
test("Browser journey: baseline checkout and positive regression detection",async()=>{
 const server=createServer();server.listen(0,"127.0.0.1");await once(server,"listening");
 let browser;try{
 browser=await chromium.launch();await mkdir("artifacts",{recursive:true});
 for(const regression of [false,true]){
 const context=await browser.newContext({viewport:{width:1200,height:800},recordVideo:{dir:"artifacts"}});await context.tracing.start({screenshots:true,snapshots:true});
 try{const p=await context.newPage();await p.goto("http://127.0.0.1:"+server.address().port+"/shop.html?regression="+Number(regression));
 assert.equal(await p.getByRole("button",{name:"Checkout"}).isDisabled(),true);
 await p.getByRole("button",{name:"Add Keyboard"}).click();await p.getByRole("button",{name:"Add Mouse"}).click();await p.getByRole("button",{name:"Checkout"}).click();
 const value=await p.locator("#total").innerText();assert.equal(value,regression?"€137.00":"€128.00");
 await p.screenshot({path:"artifacts/"+(regression?"regression":"baseline")+".png",fullPage:true});
 }finally{await context.tracing.stop({path:"artifacts/"+(regression?"regression":"baseline")+".zip"});await context.close()}
 }
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
