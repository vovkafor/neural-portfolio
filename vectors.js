import {embedding} from './particles.js'
import {skills} from './skills.js'
import {facts} from './knowledge.js'
export function vectorOverlay(visit){
 const root=document.createElement('div');root.id='clusters';root.hidden=true
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const note=document.createElement('div');note.id='clusterNote';root.append(svg,note)
 document.getElementById('stage').append(root)
 let active=-1
 const centers=embedding(),buttons=skills.map((s,i)=>{
  const b=document.createElement('button');b.setAttribute('aria-label','Inspect '+s.name);b.title=s.name
  b.onpointerenter=e=>{if(e.pointerType==='mouse')active=i}
  b.onfocus=()=>{if(b.matches(':focus-visible'))active=i}
  b.onclick=()=>{if(active===i)visit(i);else active=i}
  root.append(b);return b
 })
 const rotate=(a,b,r)=>[a*Math.cos(r)+b*Math.sin(r),-a*Math.sin(r)+b*Math.cos(r)]
 return ({w,h,t,pointer:[mx,my],compact},show)=>{
  root.hidden=!show;if(!show){active=-1;return}
  const size=Math.min(.55*h,.82*w)
  const pts=centers.map(([x,y,z],i)=>{
   ;[x,z]=rotate(.54*x,.36*z,mx*.27+.13*Math.sin(t*.43))
   ;[y,z]=rotate(.39*y,z,my*.18+.08*Math.cos(t*.39))
   let u=.5+x*size/w/(1+z*.45),v=(compact?.34:.325)+y*size/h/(1+z*.45)
   const dx=(mx+1)/2-u,dy=(my+1)/2-v,pull=.52*Math.exp(-(dx*dx+dy*dy)*48)
   const a=(u+dx*pull)*w,b=(v+dy*pull)*h
   buttons[i].style.left=a+'px';buttons[i].style.top=b+'px';buttons[i].classList.toggle('chosen',active===i)
   return [a,b]
  })
  note.hidden=active<0
  if(active<0){svg.replaceChildren();return}
  const [x,y]=pts[active],links=[]
  pts.forEach(([a,b],i)=>{
   if(i===active)return
   const shared=facts[i].stack.filter(s=>s!=='Python'&&facts[active].stack.includes(s))
   if(shared.length)links.push('<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'"/>')
  })
  svg.innerHTML=links.join('')
  note.textContent=skills[active].name+' · '+facts[active].stack.slice(1,3).join(' / ')
  note.style.left=Math.min(w-145,Math.max(145,x))+'px';note.style.top=Math.max(110,y-51)+'px'
 }
}
