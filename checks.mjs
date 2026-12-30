import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {skills} from './dist/skills.js'
import {smooth} from './dist/world.js'
test('seven unique skill routes and valid map points',()=>{
 assert.equal(skills.length,7)
 assert.equal(new Set(skills.map(s=>s.id)).size,7)
 for(const s of skills){
  assert.ok(s.point.every(n=>n>0&&n<1))
  assert.match(s.repo,/^[a-z0-9-]+(?:\/tree\/main\/[a-z0-9-]+)?$/)
  assert.ok(s.text&&s.proof&&s.project&&s.tech)
  if(s.demo?.startsWith('assets/'))assert.ok(statSync('dist/'+s.demo).size>0)
 }
})
test('local page assets and document are present',()=>{
 const html=readFileSync('dist/index.html','utf8')
 for(const [,url] of html.matchAll(/(?:href|src)="([^"#]+)"/g))if(!url.includes(':'))assert.ok(statSync('dist/'+url.split('?')[0]).size>0)
 for(const name of ['brain','land','inside'])assert.equal(readFileSync('dist/assets/'+name+'.webp').toString('ascii',8,12),'WEBP')
 assert.equal(readFileSync('dist/assets/Volodymyr-Formanchuk-CV.pdf').toString('ascii',0,4),'%PDF')
})
test('scene interpolation clamps and reaches its midpoint',()=>{
 assert.deepEqual([-1,0,.5,1,2].map(t=>smooth(0,1,t)),[0,0,.5,1,1])
})
import {retrieve,ground,similarities,facts} from './dist/knowledge.js'
import {embedding} from './dist/particles.js'
import {MeshoptDecoder} from 'meshoptimizer'
test('Russian and English questions select agents and retrieval',()=>{
 for(const q of ['Покажи опыт с RAG и локальными агентами','Show me RAG and local agents']){
  assert.deepEqual(new Set(retrieve(q).ids),new Set([0,1]))
 }
 assert.equal(retrieve('LoRA').ids[0],2)
 assert.deepEqual(retrieve('unrelated pineapple').ids,[])
})
test('leadership questions state the evidence limit',()=>{
 assert.match(retrieve('Подходит ли он на роль Lead AI Engineer?').answer,/подтвердить нельзя/)
 assert.match(retrieve('Lead experience').answer,/cannot establish/)
})
test('the model can order evidence, but cannot insert unsupported claims or links',()=>{
 const r=retrieve('RAG and local agents')
 const out=ground('{"ids":[1,4,999,0],"focus":"metrics","text":"invented claim"}',r)
 assert.deepEqual(out.ids,[1,0]);assert.doesNotMatch(out.answer,/invented claim/)
 assert.match(out.answer,/93.2%/)
 assert.throws(()=>ground('anything',r))
})
test('project vector coordinates and similarity matrix are finite and symmetric',()=>{
 const e=embedding();assert.equal(e.length,skills.length);assert.equal(facts.length,skills.length)
 e.forEach(row=>assert.ok(row.length===3&&row.every(Number.isFinite)))
 similarities.forEach((row,i)=>row.forEach((v,j)=>assert.ok(Math.abs(v-similarities[j][i])<1e-9)))
})
test('compressed geometry decodes and every triangle references existing vertices',async()=>{
 await MeshoptDecoder.ready
 const raw=readFileSync('dist/assets/cortex.mesh'),nv=raw.readUInt32LE(),ni=raw.readUInt32LE(4),size=raw.readUInt32LE(8)
 const v=new Uint8Array(nv*8),idx=new Uint32Array(ni)
 MeshoptDecoder.decodeVertexBuffer(v,nv,8,raw.subarray(12,12+size))
 MeshoptDecoder.decodeIndexBuffer(new Uint8Array(idx.buffer),ni,4,raw.subarray(12+size))
 assert.ok(idx.every(i=>i<nv));assert.equal(ni%3,0);assert.ok(nv>10000)
 assert.equal(readFileSync('dist/assets/inside.ktx2').subarray(1,7).toString(),'KTX 20')
})
import {partition} from './tools/regions.mjs'
test('a cut preserves surface area and both fragments have matching internal walls',()=>{
 const cells=partition([[-1,-1,.3],[1,-1,.3],[1,1,.3],[-1,1,.3]],[0,1,2,0,2,3],[[-.5,0],[.5,0]])
 for(const c of cells){
  assert.ok(c.cut.length>0&&c.cut.every(p=>p[0]===0))
  let area=0
  for(let j=0;j<c.skin.length;j+=3){
   const [a,b,d]=c.skin.slice(j,j+3)
   area+=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2
  }
  assert.equal(area,4)
 }
 assert.deepEqual(cells[0].cut.map(String).sort().filter((x,i,a)=>a.indexOf(x)===i),[...new Set(cells[1].cut.map(String))].sort())
})

import {Vector3} from 'three'
import {createCameraTrack} from './tools/camera.js'

test('the camera travels forward and keeps the target ahead throughout the scroll', () => {
  for (const aspect of [.40, .46, .85, 1.77, 2.33]) {
    const track = createCameraTrack(skills.length, aspect)
    const eye = new Vector3(), target = new Vector3()
    let previousDepth = Infinity
    for (let step = 0; step <= 1600; step++) {
      track.sample(step / 200, eye, target)
      assert.ok(eye.z <= previousDepth + 1e-8)
      assert.ok(eye.z > target.z + 1)
      previousDepth = eye.z
    }
    for (let i = 0; i < skills.length; i++) {
      track.sample(i + 1, eye, target)
      assert.deepEqual(target.toArray(), track.crystals[i].toArray())
    }
  }
})

import {Matrix4} from 'three'
import {contactParticles} from './tools/exhibits.js'
test('contact beads stay within the physical chamber including their radius',()=>{
 const old=globalThis.window
 globalThis.window={innerWidth:320}
 try{
  for(const height of [-3,3]){
   const form=(_,n)=>Array.from({length:n},()=>({point:new Vector3(3,height,3),normal:new Vector3(0,1,0),depth:1}))
   const mesh=contactParticles('test',{form})
   mesh.animate('test',1,[],.016,0,true,1)
   const matrix=new Matrix4()
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const [x,y,z]=matrix.elements.slice(12,15),r=matrix.elements[0]*1.04
    assert.ok(y*1.04+.046-r>-.399,'bead below deck')
    assert.ok(y*1.04+.046+r<.63,'bead above crown')
    assert.ok(Math.hypot(x,z)*1.04+r<.697,'bead beyond wall')
   }
   mesh.geometry.dispose();mesh.material.dispose()
  }
 }finally{if(old===undefined)delete globalThis.window;else globalThis.window=old}
})
