import * as T from 'three'
import {MeshSurfaceSampler} from 'three/examples/jsm/math/MeshSurfaceSampler.js'
// Only displaced crystals are drawn. The resting surface stays clear.
export function grains(mesh,count){
 const sampler=new MeshSurfaceSampler(mesh).build(),p=new T.Vector3(),n=new T.Vector3()
 const seeds=Array.from({length:count},()=>{
  sampler.sample(p,n)
  return {home:p.clone(),normal:n.clone(),delta:new T.Vector3(),velocity:new T.Vector3(),size:.0013+Math.random()*.0034,phase:Math.random()*6.28}
 })
 const ice=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshPhongMaterial({shininess:75,specular:0xffffff}),count)
 ice.frustumCulled=false;ice.count=0;ice.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.add(ice)
 const matrix=new T.Matrix4(),color=new T.Color(),dir=new T.Vector3(),touch=new T.Vector3()
 return (hit,dt,t)=>{
  if(!hit&&!ice.count)return
  if(hit)mesh.worldToLocal(touch.copy(hit))
  let j=0
  for(const s of seeds){
   const {home,delta,velocity,normal,phase}=s
   const d=hit?home.distanceTo(touch):1
   if(d>.105&&delta.lengthSq()+velocity.lengthSq()<1e-7)continue
   const force=Math.max(0,1-d/.105)**2
   if(force){
    dir.copy(home).sub(touch).normalize().addScaledVector(normal,1.1)
    dir.x+=.36*Math.sin(phase+t*2+home.y*43);dir.y+=.35*Math.cos(phase+t*2+home.x*37)
    velocity.addScaledVector(dir,force*dt*18)
   }
   velocity.addScaledVector(delta,-105*dt).multiplyScalar(Math.exp(-10*dt))
   delta.addScaledVector(velocity,dt)
   const size=s.size*Math.min(1,delta.length()*90)
   if(size<.00005)continue
   matrix.makeScale(size,size,size).setPosition(p.copy(home).add(delta))
   ice.setMatrixAt(j,matrix);ice.setColorAt(j++,color.setHex(phase<1.6?0x287dee:phase<4?0x92dbff:0xf8ffff))
  }
  ice.count=j;ice.instanceMatrix.needsUpdate=true;if(ice.instanceColor)ice.instanceColor.needsUpdate=true
 }
}
