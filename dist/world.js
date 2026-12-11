import {cortex,interior,telemetry} from './cortex.js'
import {embedding,symbol} from './particles.js'
const clamp=x=>Math.max(0,Math.min(1,x))
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t
const quadVS=`#version 300 es
out vec2 uv;
void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=v;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);
}`
const surfaceFS=`#version 300 es
precision highp float;
in vec2 uv;out vec4 outColor;
uniform sampler2D brain,insideTex;
uniform vec4 box;
uniform vec2 pointer,focus,res,cursor;
uniform float t,deep,travel,dissolve,flash,compact,awake;
float bell(vec2 v,float k){return exp(-dot(v,v)*k);}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,81.73)))*43758.54);}
void main(){
 vec3 inner=vec3(.012,.033,.075);
 if(deep>.001){
   float aspect=res.x/res.y;
   vec2 origin=mix(vec2(.71,.485),vec2(.52,.275),compact);
   vec2 v=(uv-origin)*vec2(aspect,1.);
   float passage=pow(abs(sin(travel*3.141593)),5.);
   float a=travel*.73+.04*sin(.19*t)+pointer.x*.05;
   v=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
   float zoom=1.30+.18*cos(travel*2.1)+passage*1.75+.05*sin(t*.3);
   vec2 p=vec2(.68,.46)+v*vec2(.56,1.)/zoom+pointer*.017;
   // Reflected sampling extends the microscopic plate beyond its edges.
   p=abs(mod(p+1.,2.)-1.);
   vec3 img=texture(insideTex,p).rgb;
   img.r=texture(insideTex,p+v*.0025*(.3+passage*3.)).r;
   float pulse=pow(max(0.,cos(28.*length(v)-t*2.6+travel*9.)),6.);
   inner+=img*(.46+.16*pulse+.28*passage);
   inner*=1.-.44*bell(uv-origin,14.);
   inner+=vec3(.01,.05,.14)*bell(uv-origin,6.);
   // A rotating faceted envelope holds each project signal.
   vec2 crystal=(uv-origin)*vec2(aspect,1.)/mix(min(.345,aspect*.235),min(.26,aspect*.345),compact);
   float sides=6.+floor(mod(travel+.5,3.));
   float sector=6.283185/sides;
   float angle=atan(crystal.y,crystal.x)+.09*sin(t*.35)+travel*.38;
   float wedge=mod(angle+sector*.5,sector)-sector*.5;
   float radius=length(crystal)*cos(wedge);
   float bevel=abs(radius-.89);
   float seam=abs(abs(wedge)-sector*.5)*length(crystal);
   float rim=exp(-bevel*190.)+.33*exp(-bevel*28.);
   float facet=(.5+.5*cos(floor(angle/sector+.5)*3.9+t*.47));
   float shell=step(radius,.89)*smoothstep(.51,.89,radius);
   inner+=vec3(.24,.60,1.)*(rim*(.24+.63*facet)+shell*(facet*.18+exp(-seam*160.)*.39))*(1.-passage);
   inner+=vec3(.68,.82,1.)*rim*pow(facet,12.)*.44;

 }
 float alpha=deep;
 vec3 rgb=inner;
 float flare=flash*bell((uv-mix(vec2(.5),vec2(.66,.48),deep))*vec2(res.x/res.y,1.),3.);
 float opacity=max(alpha,flare);outColor=vec4(mix(rgb,vec3(.57,.86,1.),flare)*opacity,opacity);
}`
const dotsVS=`#version 300 es
precision highp float;
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in vec4 seed;
uniform vec2 res,pointer,focus;
uniform vec4 box;
uniform float t,blend,travel,deep,dissolve,scale,compact,phase;
layout(location=3) in vec4 destination;
uniform float morph,velocity,attract;
uniform int mode;
out vec4 color;
mat2 rot(float r){return mat2(cos(r),sin(r),-sin(r),cos(r));}
void main(){
 vec2 uv;float size=1.;float alpha=1.;vec3 ink;
 float s=seed.x,h=seed.y,k=seed.z,j=seed.w;
 float aspect=res.x/res.y;
 float flick=.64+.36*sin(t*(1.+h*2.)+s*89.);
 if(mode==0){
   // Surface sparks follow the focal point, then leave the cortex to draw VF.
   float m=smoothstep(0.,1.,dissolve);
   vec2 start=box.xy+(a.xy-.5)*box.zw;
   vec3 target=mix(b.xyz,destination.xyz,morph);
   target.xz=rot(pointer.x*.27+.13*sin(t*.43))*target.xz;
   target.yz=rot(pointer.y*.18+.08*cos(t*.39))*target.yz;
   float speed=velocity*length(destination.xyz-b.xyz);
   target.xy+=vec2(cos(h*51.+t),sin(k*67.-t))*speed*.22;
   vec2 end=vec2(.50,mix(.325,.34,compact))+target.xy*vec2(1./aspect,1.)*min(.55,aspect*.82)/(1.+target.z*.45);
   vec2 pull=(pointer+1.)*.5-end;
   end+=pull*exp(-dot(pull,pull)*48.)*.52*attract;
   float fly=sin(m*3.14159);
   uv=mix(start,end,m)+vec2(sin(14.*h+m*4.),cos(15.*k+m*3.))*fly*(.08+.36*j);
   uv+=vec2(sin(t*.45+h*8.),cos(t*.6+k*9.))*(.0007+.003*m)+pointer*(s-.5)*.009;
   float d=distance(a.xy,focus);
   float pulse=pow(max(0.,cos(d*48.-t*3.2)),15.);
   float hot=exp(-d*d*43.);
   alpha=(1.-deep)*mix((.045+hot*.52+pulse*.58)*flick*step(.86,s),.56+.42*flick,smoothstep(.0,.53,dissolve));
   ink=mix(mix(vec3(.51,.82,1.),vec3(1.),h),mix(vec3(.015,.08,.21),vec3(.01,.30,1.),pow(h,3.)),smoothstep(.15,.85,m));
   ink=mix(ink,vec3(.02,.60,1.),clamp(speed*2.8,0.,1.));
   size=mix(1.5+4.*j+hot*3.,1.5+2.3*k+speed*3.,m);
 }else if(mode==1){
   // Seven systems share a point ordering so each can reform into the next.
   vec4 f=mix(a,b,blend);vec3 p=f.xyz;
   float speed=.17+.045*sin(phase*1.7);
   float run=fract(t*speed+phase*.137);
   float task=floor(phase+.5);
   float envelope=1.-smoothstep(.02,.45,abs(phase-task));
   if(task==1.){ // Recall lights up a different memory ring each cycle.
     float match=1.-step(.5,abs(floor(h*7.)-mod(floor(t*.76),7.)));
     p.y+=envelope*match*.025*sin(t*4.);
     run=fract(run+match*.28);
   }
   if(task==2.)p.z+=envelope*.053*sin(f.w*13.-t*2.);
   if(task==3.)p.xy+=envelope*vec2(.034*sin(t*.65),.018*cos(t*.83))*(1.-smoothstep(.10,.20,length(p.xy)));
   if(task==4.)run=fract(run+floor(h*12.)*.13);
   if(task==5.)p.xy*=1.+envelope*.065*sin(t*1.8-length(p.xy)*19.);
   if(task==6.)p.xy=rot(t*.14*envelope)*p.xy;
   float dist=abs(fract(f.w-run+.5)-.5);
   float lit=exp(-dist*dist*750.);
   float breath=sin(t*1.3+f.w*9.);
   p+=vec3(sin(h*61.+t),cos(k*42.+t),sin(s*52.+t))*(.003+.007*lit);
   p.y+=.016*breath;
   p.xz=rot(.23*sin(t*.31+travel)+pointer.x*.34+sin(blend*3.14159)*1.9)*p.xz;
   p.yz=rot(pointer.y*.22+.11*cos(t*.29))*p.yz;
   float z=2.85+p.z;
   float move=sin(3.14159*blend);
   float r=mix(min(.59,aspect*.39),min(.48,aspect*.62),compact)*(1.+move*.97);
   uv=mix(vec2(.716,.49),vec2(.50,.265),compact)+p.xy*vec2(1./aspect,1.)*r*2.85/z;
   ink=mix(vec3(.12,.39,1.),vec3(.63,.88,1.),h*.8+lit*.55);
   ink+=vec3(.41,.42,.32)*lit;
   alpha=deep*(.35+.38*flick+.48*lit)*(1.-.66*move);
   size=(1.25+1.8*k+lit*2.9)*2.85/z*(1.-.19*compact);
 }else if(mode==3){
   // Curved axon bundles pass in front of and behind the focal structure.
   float z=fract(k-travel*.43);
   float ang=h*6.283185+travel*.47;
   float radius=.23+1.38*s*s;
   vec2 branch=vec2(radius,.13*sin(s*6.+k*11.+t*.13)+.032*sin(s*19.+h*9.));
   branch.y+=(j-.5)*(.016+.13*s);
   branch=rot(ang)*branch;
   vec2 center=mix(vec2(.716,.49),vec2(.5,.265),compact);
   uv=center+(branch+pointer*.034*(z-.45))*vec2(1./aspect,1.)/(.60+z*1.65);
   float pulse=pow(max(0.,cos(s*8.-t*2.6+h*62.)),24.);
   ink=mix(vec3(.18,.46,.94),vec3(.62,.96,1.),pulse);
   alpha=deep*smoothstep(.0,.15,z)*(1.-smoothstep(.82,1.,z))*smoothstep(.0,.22,s)*(.20+.68*pulse);
   size=(1.28+2.6*pulse)/(.59+z);
 }else{
   // Perspective flight through a cloud at varying depths.
   float z=fract(k-travel*.57-t*.014);
   float r=.10+1.23*s;float ang=h*6.283185+travel*.18;
   vec2 center=mix(vec2(.5),mix(vec2(.69,.49),vec2(.5,.27),compact),deep);
   uv=center+(vec2(cos(ang),sin(ang))*r+pointer*.045)*vec2(1./aspect,1.)/(.15+z*2.);
   ink=mix(vec3(.9,.96,1.),vec3(.29,.64,1.),deep*j);
   alpha=smoothstep(0.,.18,z)*(1.-smoothstep(.74,1.,z))*(.16+.65*flick);
   size=(1.+2.4*j)/(.22+z*1.5);
 }
 color=vec4(ink,alpha);
 gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 gl_PointSize=max(1.,scale*size);
}`
const dotsFS=`#version 300 es
precision mediump float;
in vec4 color;out vec4 outColor;
void main(){float r=length(gl_PointCoord-.5)*2.;outColor=vec4(color.rgb,color.a*(1.-smoothstep(.05,1.,r)));}`
function makeProgram(gl,vert,frag){
 const p=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(p,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
 const loc=new Map()
 return {use:()=>gl.useProgram(p),loc:name=>gl.getUniformLocation(p,name),set:(name,...v)=>{
  if(!loc.has(name))loc.set(name,gl.getUniformLocation(p,name))
  gl['uniform'+v.length+(['mode','brain','insideTex','landscape'].includes(name)?'i':'f')](loc.get(name),...v)
 }}
}
function samples(image,letters){
 const c=document.createElement('canvas');c.width=400;c.height=300
 const ctx=c.getContext('2d',{willReadFrequently:true})
 if(letters){ctx.font='900 250px Arial';ctx.textAlign='center';ctx.fillText('VF',200,236)}
 else ctx.drawImage(image,0,0,400,300)
 const data=ctx.getImageData(0,0,400,300).data,pts=[]
 for(let i=0;i<data.length;i+=4)if(data[i+3]>145)pts.push([i/4%400/400,Math.floor(i/1600)/300])
 return pts
}
const tau=2*Math.PI
// Different spatial motifs encode branching, recall, adaptation, vision,
// routing, comparison and a repeating chain of operations.
function form(n,u,h,k,j){
 const strand=Math.floor(h*12),a=strand*tau/12,theta=tau*u
 const noise=(k-.5)*.028, x=(u-.5)*.86
 let p
 if(n===0){
  const spread=Math.sin(Math.PI*u)*.32
  p=[x,Math.cos(a)*spread+.065*Math.sin(theta*2+a)*Math.sin(Math.PI*u),Math.sin(a)*spread]
 }else if(n===1){
  const layer=Math.floor(h*7)-3,angle=theta+layer*.27
  const r=.32-.012*layer*layer
  p=[r*Math.cos(angle)+.05*layer,.102*layer+.09*Math.sin(angle),r*Math.sin(angle)]
  if(j<.16)p=[.05*(u*6-3),x*.85,0]
 }else if(n===2){
  const angle=theta*1.6+(strand%2)*Math.PI,rad=j<.25?(k-.5)*.42:.205
  p=[x*.72+rad*Math.cos(angle)*.7,-x*.83+rad*Math.cos(angle)*.62,rad*Math.sin(angle)]
 }else if(n===3){
  const r=Math.sqrt(h),a=theta
  p=[.46*r*Math.cos(a),.24*r*Math.sin(a)*(.65+.35*Math.abs(Math.sin(a))),.19*r*r]
  if(j<.62){const rad=.05+.135*h;p=[rad*Math.cos(a),rad*Math.sin(a),-.055+.13*h]}
 }else if(n===4){
  const lane=strand%4-1.5,level=Math.floor(strand/4)-1
  p=[x,lane*.115+.1*Math.tanh(x*14)*(level+1),level*.17+.06*Math.sin(theta)]
 }else if(n===5){
  const r=.105+.055*Math.floor(h*5)
  p=[r*Math.cos(theta),r*Math.sin(theta),.12*Math.sin(theta*2+Math.floor(h*5))]
  if(j<.27)p=[x*.68,Math.abs(x+.1)*(-.81)+.132,-.16]
 }else{
  const r=.26+.092*Math.cos(theta*3+a*.045)
  p=[r*Math.cos(theta*2),r*Math.sin(theta*2),.17*Math.sin(theta*3+a*.045)]
 }
 return [p[0]+noise,p[1]+(j-.5)*.027,p[2]+noise,u]
}
export async function makeWorld(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'})
 if(!gl)return null
 const images=await Promise.all(['brain','land'].map(async name=>{let im=new Image();im.src='assets/'+name+'.webp';await im.decode();return im}))
 const surface=makeProgram(gl,quadVS,surfaceFS),dots=makeProgram(gl,dotsVS,dotsFS)
 images.forEach((im,i)=>{
  gl.activeTexture(gl.TEXTURE0+i*2);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
  for(let v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D)
 })
 const [shell]=await Promise.all([cortex(gl,makeProgram),interior(gl)])
 surface.use();surface.set('insideTex',1)
 let state=391
 const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const count=innerWidth<700?12500:26000
 function buffer(fn){
  const data=new Float32Array(count*4)
  for(let i=0;i<count;i++)data.set(fn(i),i*4)
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return b
 }
 const points=samples(images[0],false)
 const cloud=buffer(()=>[...points[Math.floor(rnd()*points.length)],0,0])
 const forms=new Map(),centers=embedding()
 function target(name){
  if(forms.has(name))return forms.get(name)
  const pts=name==='space'?null:symbol(name)
  const b=buffer(i=>{
   const z=rnd()-.5
   if(!pts){const p=centers[i%7],r=Math.pow(rnd(),2)*.12,a=rnd()*tau;return [p[0]*.54+r*Math.cos(a),p[1]*.39+r*Math.sin(a),p[2]*.36+z*.19,0]}
   return [...pts[Math.floor(rnd()*pts.length)],z*.105,0]
  })
  forms.set(name,b);return b
 }
 let previous='vf',next='vf',start=-10,quality=1,lastScale=0
 const seeds=Array.from({length:count},()=>[rnd(),rnd(),rnd(),rnd()])
 const axons=buffer(i=>{
  const strand=i%28
  return [rnd(),strand/28,(strand*.618034)%1,rnd()]
 })
 const seed=buffer(i=>seeds[i]),shapes=Array.from({length:7},(_,n)=>buffer(i=>form(n,...seeds[i])))
 function bind(i,b){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,0,0)}
 bind(2,seed)
 return function draw(state){
  const {w,h,t,box,pointer,focus,deep,travel,dissolve,flash,compact,awake,icon,paused}=state
  if(icon!==next){previous=next;next=icon;start=t}
  const morph=paused?1:smooth(0,.83,t-start)
  if(t-lastScale>2){lastScale=t;if(telemetry.fps>0&&telemetry.fps<42)quality=Math.max(.7,quality-.1);else if(telemetry.fps>57)quality=Math.min(1,quality+.05)}
  const scale=Math.min(devicePixelRatio||1,1.7,Math.sqrt(2600000/(w*h)))*quality
  telemetry.scale=scale
  const W=Math.round(w*scale),H=Math.round(h*scale)
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H)}
  function common(p){p.use();p.set('res',w,h);p.set('t',t);p.set('box',...box);p.set('pointer',...pointer);p.set('focus',...focus);p.set('deep',deep);p.set('travel',travel);p.set('dissolve',dissolve);p.set('compact',+compact)}
  gl.disable(gl.BLEND);common(surface);surface.set('cursor',.5+((pointer[0]+1)*.5-box[0])/box[2],.5+((pointer[1]+1)*.5-box[1])/box[3]);surface.set('flash',flash);surface.set('awake',awake);gl.drawArrays(gl.TRIANGLES,0,3)
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  shell(state)
  common(dots);dots.set('scale',scale);dots.set('morph',morph);dots.set('velocity',Math.sin(morph*Math.PI));dots.set('attract',icon==='space'?1:0)
  bind(3,target(next))
  const u=Math.min(6,Math.max(0,travel)),n=Math.floor(u)
  dots.set('blend',smooth(0,1,u-n));dots.set('phase',u)
  bind(0,cloud);bind(1,target(previous));dots.set('mode',2);gl.drawArrays(gl.POINTS,0,1300)
  if(deep<.999){dots.set('mode',0);gl.drawArrays(gl.POINTS,0,count)}
  if(deep>.001){bind(2,axons);dots.set('mode',3);gl.drawArrays(gl.POINTS,0,count);bind(2,seed);bind(0,shapes[n]);bind(1,shapes[Math.min(n+1,6)]);dots.set('mode',1);gl.drawArrays(gl.POINTS,0,count)}
 }
}
