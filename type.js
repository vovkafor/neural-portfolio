// A reusable distance-field display for the active skill. The semantic title
// stays in the document for selection, assistive tech and non-WebGL browsers.
let canvas,gl,program,texture,frame=0
function init(){
 canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true')
 gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true})
 if(!gl)return
 program=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;void main(){vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=a;gl_Position=vec4(2.*a.x-1.,1.-2.*a.y,0.,1.);}`],[gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 uv;out vec4 color;uniform sampler2D field;uniform float progress;
 void main(){
  float row=floor(uv.y*26.);
  float offset=step(.83,fract(sin(row*71.+floor(progress*13.))*844.))*(1.-progress)*.04;
  float d=texture(field,uv+vec2(offset,0.)).r-.5;
  float edge=max(fwidth(d)*.6,.018);
  float alpha=smoothstep(-edge,edge,d);
  vec3 rgb=mix(vec3(.22,.72,1.),vec3(.97,.99,1.),smoothstep(uv.x-.28,uv.x+.12,progress*1.2));
  color=vec4(rgb*alpha,alpha);
 }`]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(program,s)
 }
 gl.linkProgram(program);gl.useProgram(program);texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
}
function distance(alpha,w,h,inside){
 const d=new Float32Array(w*h)
 for(let i=0;i<d.length;i++)d[i]=(alpha[i*4+3]>127)===inside?0:100
 for(const dir of [1,-1])for(let i=dir>0?0:d.length-1;i>=0&&i<d.length;i+=dir){
  const j=i-dir*w
  d[i]=Math.min(d[i],(d[i-dir]??100)+1,(d[j]??100)+1,(d[j-dir]??100)+1.414,(d[j+dir]??100)+1.414)
 }
 return d
}
export function titleField(el,still){
 if(!canvas)init()
 if(!gl||!el)return
 cancelAnimationFrame(frame);canvas.remove();el.classList.remove('sdf')
 const style=getComputedStyle(el),size=parseFloat(style.fontSize),box=el.getBoundingClientRect()
 if(box.height>size*1.35||box.width<20)return
 const scale=2.5,w=Math.ceil((box.width+14)*scale),h=Math.ceil((box.height+20)*scale)
 const source=document.createElement('canvas');source.width=canvas.width=w;source.height=canvas.height=h
 const c=source.getContext('2d');c.scale(scale,scale);c.font=style.fontWeight+' '+size+'px Arial';c.letterSpacing=style.letterSpacing;c.textBaseline='middle'
 c.fillText(el.textContent,7,box.height/2+10)
 const a=c.getImageData(0,0,w,h).data,inner=distance(a,w,h,true),outer=distance(a,w,h,false)
 const data=new Uint8Array(w*h)
 for(let i=0;i<data.length;i++)data[i]=Math.max(0,Math.min(255,128+(outer[i]-inner[i])*17))
 gl.viewport(0,0,w,h);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,data)
 el.append(canvas);el.classList.add('sdf')
 const start=performance.now(),loc=gl.getUniformLocation(program,'progress')
 function paint(now){const p=still?1:Math.min(1,(now-start)/470);gl.uniform1f(loc,p);gl.drawArrays(gl.TRIANGLES,0,3);if(p<1)frame=requestAnimationFrame(paint)}
 paint(start)
}
const timers=new WeakMap()
export function decode(el,still){
 if(still||!el||timers.has(el))return
 const text=el.textContent,chars='01∑+/<>×#',start=performance.now()
 const width=el.getBoundingClientRect().width
 el.style.minWidth=width+'px';el.setAttribute('aria-label',text)
 const timer=setInterval(()=>{
  const n=(performance.now()-start)/360
  el.textContent=[...text].map((c,i)=>c===' '||i<text.length*n?c:chars[Math.floor(Math.random()*chars.length)]).join('')
  if(n>=1){clearInterval(timer);el.textContent=text;el.style.minWidth='';timers.delete(el)}
 },32);timers.set(el,timer)
}
