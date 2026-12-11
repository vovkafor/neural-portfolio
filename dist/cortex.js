import {BufferGeometry,BufferAttribute,MeshoptDecoder,OrthographicCamera,Matrix4,Euler,Vector3} from './vendor/core.js'
import {skills} from './skills.js'
export const telemetry={triangles:0,texture:'WebP',fps:0,scale:1}
export let projected=null
export async function interior(gl){
 const ext=name=>gl.getExtension(name)
 let loader
 try{
  const {KTX2Loader}=await import('./vendor/core.js')
  loader=new KTX2Loader().setTranscoderPath('vendor/').setWorkerLimit(1)
  loader.detectSupport({extensions:{has:n=>!!ext(n),get:ext}})
  const tex=await loader.loadAsync('assets/inside.ktx2')
  const formats=new Set(gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS))
  if(!formats.has(tex.format))throw Error('No native compressed format')
  gl.activeTexture(gl.TEXTURE1)
  const target=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,target)
  tex.mipmaps.forEach((m,i)=>gl.compressedTexImage2D(gl.TEXTURE_2D,i,tex.format,m.width,m.height,0,m.data))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  telemetry.texture='KTX2'
 }catch{
  const im=new Image();im.src='assets/inside.webp';await im.decode()
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D)
 }finally{loader?.dispose()}
}
const vert=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
uniform mat4 mvp,rotation;
uniform vec4 box;
out vec2 uv,screen;
out vec3 N;
void main(){
 uv=vec2(pos.x+.5,.5-pos.y/.75);
 vec4 p=mvp*vec4(pos,1.);
 screen=box.xy+vec2(p.x,-p.y)*box.zw*.5;
 gl_Position=vec4(screen*vec2(2.,-2.)+vec2(-1.,1.),p.z,1.);
 N=mat3(rotation)*normal;
}`
const frag=`#version 300 es
precision highp float;
in vec2 uv,screen;in vec3 N;out vec4 color;
uniform sampler2D brain,landscape;
uniform vec2 focus,cursor,res;
uniform float t,fade,scatter,scan,energy;
uniform vec2 nodes[7];uniform float hits[7];
float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,81.73)))*43758.54);}
float grid(vec2 p){
 vec2 d=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.001));
 return 1.-min(1.,min(d.x,d.y));
}
void main(){
 vec3 n=normalize(N);vec4 src=texture(brain,uv);
 if(src.a<.09)discard;
 float fresnel=.035+.965*pow(1.-abs(n.z),4.);
 vec3 ray=refract(vec3(0.,0.,-1.),n,1./1.49);
 vec2 offset=ray.xy*vec2(.12,-.15);
 float aspect=res.x/res.y;
 vec2 sky=(screen-.5)*min(vec2(1.),vec2(aspect/1.777,1.777/aspect))+.5+offset;
 vec2 fringe=n.xy*(.0005+.003*fresnel);
 vec3 glass=vec3(texture(landscape,sky+fringe).r,texture(landscape,sky).g,texture(landscape,sky-fringe).b);
 vec3 base=vec3(texture(brain,uv+fringe).r,src.g,texture(brain,uv-fringe).b);
 float lum=dot(base,vec3(.21,.71,.08)),blue=max(0.,base.b-base.r);
 float d=length((uv-focus)*vec2(1.,.75));
 float wave=pow(max(0.,cos(45.*d-t*3.2)),10.);
 float local=exp(-d*d*55.);
 float nearMouse=exp(-dot(screen-cursor,screen-cursor)*110.);
 float hit=0.;
 for(int i=0;i<7;i++){vec2 v=uv-nodes[i];hit+=hits[i]*exp(-dot(v,v)*104.);}
 float fire=local*(.62+.24*sin(t*2.7)+.62*wave)+hit*.56;
 vec3 rgb=mix(vec3(lum*.84,lum*.97,lum*1.12),base,clamp(.25+local*1.6+hit,0.,1.));
 rgb=mix(rgb,glass,.07+.12*(1.-abs(n.z)));
 vec3 light=normalize(vec3(sin(t*.34)*.44,-.55,.82));
 float spec=pow(max(dot(n,light),0.),58.);
 rgb+=vec3(.80,.92,1.)*(fresnel*.56+spec*.39);
 float thread=smoothstep(.59,.92,lum);
 rgb=mix(rgb,vec3(.012,.14,1.),min(.55,fire*.61*(1.-thread)));
 rgb+=vec3(.015,.38,.98)*(fire*(blue+thread*.73)+wave*blue*.3+nearMouse*(.13+thread*.7));
 rgb+=vec3(.26,.68,1.)*exp(-d*d*1800.)*(.7+.3*sin(4.*t));
 if(scan>.001){
  vec2 lattice=uv*vec2(64.,48.);
  float wire=max(grid(lattice),.54*grid(vec2(lattice.x-lattice.y,lattice.y)));
  float sweep=exp(-85.*pow(abs(uv.y-fract(t*.15)),2.));
  vec3 x=vec3(.015,.055,.115)+vec3(.15,.68,.99)*(wire*.63+thread*.53+fresnel+sweep*.45);
  x+=vec3(.21,.71,1.)*fire;
  rgb=mix(rgb,x,scan);
 }
 float grain=hash(floor(uv*vec2(910.,683.)));
 float a=src.a*fade*(1.-smoothstep(grain*.45,grain*.45+.55,scatter));
 color=vec4(rgb,a);
}`
export async function cortex(gl,program){
 const [raw]=await Promise.all([fetch('assets/cortex.mesh').then(r=>r.arrayBuffer()),MeshoptDecoder.ready])
 const [nv,ni,vs]=new Uint32Array(raw,0,3),v=new Uint16Array(nv*4),f=new Uint32Array(ni)
 MeshoptDecoder.decodeVertexBuffer(new Uint8Array(v.buffer),nv,8,new Uint8Array(raw,12,vs))
 MeshoptDecoder.decodeIndexBuffer(new Uint8Array(f.buffer),ni,4,new Uint8Array(raw,12+vs))
 const pos=new Float32Array(nv*3)
 for(let i=0;i<nv;i++)pos.set([v[i*4]/65535-.5,(.5-v[i*4+1]/65535)*.75,(v[i*4+2]-32768)/65535],3*i)
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(pos,3)).setIndex(new BufferAttribute(f,1))
 geo.computeVertexNormals();telemetry.triangles=ni/3
 const anchors=skills.map(({point:[x,y]})=>{
  let best=Infinity,pt=new Vector3()
  for(let i=0;i<nv;i++){const d=(pos[i*3]+.5-x)**2+(.5-pos[i*3+1]/.75-y)**2
   if(pos[i*3+2]>=0&&d<best){best=d;pt.fromArray(pos,3*i)}}
  return pt
 })
 const vao=gl.createVertexArray();gl.bindVertexArray(vao)
 for(const [i,data] of [pos,geo.attributes.normal.array].entries()){
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,f,gl.STATIC_DRAW);gl.bindVertexArray(null)
 const p=program(gl,vert,frag);p.use();p.set('brain',0);p.set('landscape',2)
 gl.uniform2fv(p.loc('nodes[0]'),skills.flatMap(s=>s.point))
 const camera=new OrthographicCamera(-.5,.5,.375,-.375,.01,10),rot=new Matrix4(),mvp=new Matrix4()
 camera.position.z=2;camera.updateMatrixWorld()
 return ({t,box,pointer,focus,deep,dissolve,w,h,scan,hits,turn})=>{
  rot.makeRotationFromEuler(new Euler(pointer[1]*.10+.024*Math.cos(t*.34),pointer[0]*.17+.05*Math.sin(t*.29)+turn,.012*Math.sin(t*.44)))
  mvp.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(rot)
  projected=anchors.map(a=>{const v=a.clone().applyMatrix4(mvp);return [.5+v.x*.5,.5-v.y*.5]})
  if(deep>=.999||dissolve>=.999)return
  gl.bindVertexArray(vao);p.use();gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.uniformMatrix4fv(p.loc('mvp'),false,mvp.elements);gl.uniformMatrix4fv(p.loc('rotation'),false,rot.elements)
  gl.uniform1fv(p.loc('hits[0]'),hits)
  p.set('res',w,h);p.set('box',...box);p.set('t',t);p.set('focus',...focus);p.set('cursor',(pointer[0]+1)/2,(pointer[1]+1)/2)
  p.set('fade',1-deep);p.set('scatter',dissolve);p.set('scan',scan)
  gl.drawElements(gl.TRIANGLES,ni,gl.UNSIGNED_INT,0)
  gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)
 }
}
