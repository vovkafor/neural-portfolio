import http from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {checkout,fixtureAssistant} from "./public/domain.js";
const files={"/":"index.html","/index.html":"index.html","/shop.html":"shop.html","/domain.js":"domain.js","/lab.js":"lab.js","/style.css":"style.css"};
const types={html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8"};
const response=(res,code,body)=>{res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(body))};
async function body(req){let size=0,parts=[];for await(const chunk of req){size+=chunk.length;if(size>16384)throw new Error("Request too large");parts.push(chunk)}return JSON.parse(Buffer.concat(parts))}
export function createServer({regression=false}={}){
 return http.createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  try{
   if(req.method==="GET"&&files[path]){const file=files[path];res.writeHead(200,{"Content-Type":types[file.split(".").at(-1)],"X-Content-Type-Options":"nosniff"});res.end(await readFile(new URL("public/"+file,import.meta.url)));return}
   if(req.method==="POST"&&path==="/api/checkout"){const data=await body(req);return response(res,200,checkout(data.items,regression))}
   if(req.method==="POST"&&path==="/api/assistant"){const data=await body(req);if(typeof data.question!=="string"||data.question.length>2000)throw new Error("Invalid question");return response(res,200,fixtureAssistant(data.question,regression))}
   return response(res,404,{error:"Not found"})
  }catch(e){return response(res,400,{error:"Invalid request"})}
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url))createServer({regression:process.argv.includes("--regression")}).listen(4179,"127.0.0.1",()=>console.log("Quality Gate Lab: http://127.0.0.1:4179"));
