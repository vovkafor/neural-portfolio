import {skills} from './skills.js?v=28'
import {ambience} from './sound.js?v=32'
import {initGuide} from './guide.js'
const $=id=>document.getElementById(id),audio=ambience()
const contacts = [
 {key:'linkedin', name:'LinkedIn', url:'https://www.linkedin.com/in/volodymyr-formanchuk-296994382/'},
 {key:'github', name:'GitHub', url:'https://github.com/vovkafor'},
 {key:'telegram', name:'Telegram', url:'https://t.me/vovaforma'},
 {key:'whatsapp', name:'WhatsApp', url:'https://wa.me/qr/QRXW5NULZNKSD1?s=p'},
 {key:'email', name:'Email', url:'mailto:vovaformanchuk@icloud.com'},
 {key:'resume', name:'Résumé', url:'assets/Volodymyr-Formanchuk-CV.pdf'}
]
let detailsActive=false
let id=-1,fallback=false,contactIndex=0,contactDirection=1

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const progress=()=>Math.min(8,Math.max(0,8*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))
const route=i=>skills[i]?.id||(i===7?'contact':'monolith')
function go(i,instant=false){
 detailsActive=false
 $('menu').close();$('detail').close()
 if(!$('guide').hidden)$('dismiss').click()
 history.replaceState(null,'','#'+route(i))
 scrollTo({top:(i+1)/8*(document.documentElement.scrollHeight-innerHeight),behavior:instant||reduced?'instant':'smooth'})
}
function link(label,i){const b=document.createElement('button');b.textContent=label;b.onclick=()=>go(i);$('list').append(b)}
link('Ice monolith',-1);skills.forEach((s,i)=>link(s.name,i));link('Contact',7)
function chooseContact(index, direction = 1) {
 const next = (index + contacts.length) % contacts.length
 if(next !== contactIndex)audio.shatter(direction)
 contactIndex = next
 contactDirection = direction
 const {name, url} = contacts[contactIndex]
 $('contact-link').href = url
 $('contact-link').textContent = name
}
$('contact-prev').onclick=()=>chooseContact(contactIndex - 1, -1)
$('contact-next').onclick=()=>chooseContact(contactIndex + 1, 1)
chooseContact(0)
function closeCrystal(){
 const detail=$('detail')
 detailsActive=false
 detail.classList.add('closing')
 if(fallback||reduced)detail.close()
}
$('detail').addEventListener('cancel',event=>{event.preventDefault();closeCrystal()})
$('detail').addEventListener('click',event=>{if(event.target===$('detail'))closeCrystal()})
function explore(){
 const s=skills[id],detail=$('detail')
 if(!s||detail.open)return
 const links='<a target="_blank" rel="noopener" href="https://github.com/vovkafor/'+s.repo+'">View on GitHub</a>'
   +(s.related?' <a target="_blank" rel="noopener" href="'+s.related+'">Routine Studio</a>':'')
   +(s.demo?' <a target="_blank" rel="noopener" href="'+s.demo+'">'+s.action+'</a>':'')
 detail.innerHTML='<article class="project-story"><button id="return" type="button" aria-label="Close project">×</button><h1 id="project-title">'+s.name+'</h1><p>'+s.text+'</p><small>'+s.tech+'</small><h2>'+s.project+'</h2><p>'+s.proof+'</p><nav aria-label="Project links">'+links+'</nav></article>'

 detail.setAttribute('aria-labelledby','project-title')
 detail.classList.remove('closing')
 $('return').onclick=closeCrystal
 detailsActive=true
 detail.showModal()
 audio.glass(id)
}
function unfold(value){
 const detail=$('detail')
 if(!detail.open)return
 detail.style.setProperty('--reveal',String(Math.min(1,Math.max(0,(value-.32)/.46))))
 if(!detailsActive && value<.025)detail.close()
}
function frame(q,entry,flash=0,exit=0){
 const next=Math.round(q)-1
 if(next!==id){id=next;audio.ping(id+1);if($('detail').open){detailsActive=false;$('detail').close()}}
 const home=id===-1,s=skills[id],opacity=Math.max(0,1-Math.abs(q-Math.round(q))*2)
 document.documentElement.style.setProperty('--fog',entry)
 document.documentElement.style.setProperty('--passage',flash)
 document.documentElement.style.setProperty('--chamber',exit)
 document.documentElement.style.setProperty('--alpha',opacity)
 $('credit').hidden=$('manifest').hidden=!home
 document.body.classList.toggle('at-monolith',q<.33)
 $('caption').hidden=$('explore').hidden=!s||(!fallback&&q<.88)
 $('contacts').hidden=id!==7
 if(s&&$('caption').dataset.id!==s.id){$('caption').dataset.id=s.id;$('caption').textContent=s.name; $('explore').textContent='Explore project'; $('explore').setAttribute('aria-label','Explore '+s.name+' project')}
}
$('home').onclick=()=>go(-1);$('explore').onclick=explore
$('menuButton').onclick=()=>$('menu').showModal();$('close').onclick=()=>$('menu').close()
$('sound').onclick=async()=>{
 const button=$('sound')
 button.disabled=true
 try {
  const on=await audio.toggle()
  button.textContent=on?'◁  Sound: On':'◁× Sound: Off'
  button.setAttribute('aria-pressed',String(on))
 } finally {
  button.disabled=false
 }
}
document.onvisibilitychange=()=>audio.visibility()
window.onkeydown=e=>{
 if(document.querySelector('dialog[open]')||!$('guide').hidden)return
 if(id===7 && ['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  const direction = e.key === 'ArrowRight' ? 1 : -1
  chooseContact(contactIndex + direction, direction)
  return
 }
 if(['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();go(e.key==='Home'?-1:e.key==='End'?7:Math.max(-1,Math.min(7,id+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1))))}
}
initGuide({visit:go,preview:()=>{},onChange(){}})
$('ask').onclick=((toggle)=>()=>{$('menu').close();toggle()} )($('ask').onclick)
function routeFromHash(){const h=location.hash.slice(1);go(h==='contact'?7:skills.findIndex(s=>s.id===h),true)}
if(location.hash)routeFromHash()
window.onhashchange=routeFromHash
frame(progress(),0)
addEventListener('scrollend',()=>history.replaceState(null,'','#'+route(Math.round(progress())-1)))
addEventListener('scroll',()=>{if(fallback)frame(progress(),Math.min(progress(),1));boot(1,'Portfolio ready')})
function boot(progress, stage) {
 const loader = $('scene-loading')
 loader.style.setProperty('--load', progress)
 $('loading-stage').textContent = stage
 if (progress >= 1) {
  loader.classList.add('loaded')
  loader.setAttribute('aria-hidden','true')
 }
}
try {
 boot(.22,'Loading scene')
 await (await import('./vendor/scene.js?v=33')).start($('space'),skills,{
  index:()=>id,progress,frame,boot,explore,
  contactShape:()=>contacts[contactIndex].key,contactDirection:()=>contactDirection,open:()=>detailsActive,
  intro:value=>{
    document.documentElement.style.setProperty('--opening',value)
    document.body.classList.toggle('opening-scene',value<.999)
  },
  unfold,
  iceSound: close=>audio.ice(close),
  grainSound: (strength, pan)=>audio.grains(strength, pan)
 })
} catch(e) {
 console.error(e)
 fallback=true
 document.body.classList.remove('opening-scene')
 document.body.classList.add('fallback')
 frame(progress(),Math.min(progress(),1))
 boot(1,'Portfolio ready')
}
