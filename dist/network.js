import {facts,similarities} from './knowledge.js'
import {skills} from './skills.js'
const $=id=>document.getElementById(id)
export function network(initial,visit,signal){
 const root=$('network')
 let active=initial,technology=''
 root.innerHTML='<div class="graphIntro"><div class="kicker">Project connections</div><h2>Stack & metrics</h2><p>Choose a skill to inspect its benchmark. Select a technology to find related work.</p><div id="metrics"></div></div><div id="graph"><svg aria-hidden="true" viewBox="0 0 500 420"></svg><div id="vertices"></div></div>'
 function update(){
  const f=facts[active],s=skills[active]
  const related=technology?facts.map(x=>x.stack.includes(technology)):similarities[active].map(x=>x>.045)
  $('metrics').innerHTML='<strong>'+f.metric+'</strong><p>'+f.caption+'</p><div class="chips">'+f.stack.map(x=>'<button aria-pressed="'+(x===technology)+'">'+x+'</button>').join('')+'</div><button class="under openCase">Explore '+s.project+'</button>'
  $('metrics').querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{technology=technology===b.textContent?'':b.textContent;update();[...root.querySelectorAll('.chips button')].find(x=>x.textContent===b.textContent)?.focus({preventScroll:true})})
  root.querySelector('.openCase').onclick=()=>visit(active)
  const points=[[250,45],[405,113],[418,242],[340,362],[158,362],[81,242],[99,113]]
  const svg=root.querySelector('svg')
  svg.innerHTML='<defs><radialGradient id="halo"><stop stop-color="#237eff" stop-opacity=".55"/><stop offset="1" stop-color="#237eff" stop-opacity="0"/></radialGradient></defs><circle cx="250" cy="210" r="112" fill="url(#halo)"/>'
  for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){
   const shared=facts[i].stack.filter(x=>facts[j].stack.includes(x))
   if(!shared.length)continue
   const on=technology?shared.includes(technology):i===active||j===active
   const [x,y]=points[i],[a,b]=points[j]
   svg.insertAdjacentHTML('beforeend','<path class="'+(on?'lit':'')+'" d="M'+x+' '+y+' Q250 210 '+a+' '+b+'" stroke-width="'+(.6+shared.length*.45)+'"/>')
  }
  $('vertices').innerHTML=skills.map((s,i)=>'<button style="left:'+points[i][0]/5+'%;top:'+points[i][1]/4.2+'%" aria-pressed="'+(i===active)+'" class="'+(related[i]?'related':'')+'">'+s.name+'</button>').join('')+'<span>'+(technology||s.project)+'</span>'
  Array.from($('vertices').querySelectorAll('button')).forEach((b,i)=>b.onclick=()=>{active=i;if(!facts[i].stack.includes(technology))technology='';signal(i);update();$('vertices').querySelectorAll('button')[i].focus({preventScroll:true})})
 }
 update()
}
