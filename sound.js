// Quiet, opt-in synthesis. No audio is fetched or started on page load.
export function ambience(){
 let ctx,master,enabled=false
 function voice(hz,vol,pan){
  const osc=ctx.createOscillator(),gain=ctx.createGain(),stereo=ctx.createStereoPanner()
  osc.frequency.value=hz;gain.gain.value=vol;stereo.pan.value=pan
  osc.connect(gain).connect(stereo).connect(master);osc.start()
  return gain
 }
 let layers=[],last=-1
 return {
  async toggle(){
   if(!ctx){
    ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
    layers=[voice(44,.14,-.3),voice(55,.067,.35),voice(84,.031,.22),voice(137,.010,-.58)]
   }
   await ctx.resume();enabled=!enabled
   master.gain.setTargetAtTime(enabled?.46:0,ctx.currentTime,.12)
   return enabled
  },
  glass(n){
   if(!enabled||ctx.currentTime-last<.12)return
   last=ctx.currentTime
   const hz=[523.25,659.25,783.99,987.77,880,587.33,739.99][n%7]
   for(const [ratio,volume,tail] of [[1,.053,.95],[2.006,.013,.64],[3.91,.005,.31]]){
    const osc=ctx.createOscillator(),g=ctx.createGain(),pan=ctx.createStereoPanner()
    pan.pan.value=Math.sin(n*3.7)*.6;osc.frequency.value=hz*ratio
    g.gain.setValueAtTime(.00001,last);g.gain.exponentialRampToValueAtTime(volume,last+.012)
    g.gain.exponentialRampToValueAtTime(.00001,last+tail)
    osc.connect(g).connect(pan).connect(master);osc.start();osc.stop(last+tail+.01)
   }
  },
  ping(n){
   if(!enabled)return
   const time=ctx.currentTime,hz=[330,440,554.37,659.25,493.88,415.3,369.99,660,554.37,880][n]
   const osc=ctx.createOscillator(),g=ctx.createGain()
   osc.frequency.value=hz;g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(.08,time+.05);g.gain.exponentialRampToValueAtTime(.0001,time+1.7)
   osc.connect(g).connect(master);osc.start();osc.stop(time+1.8)
   layers[3].gain.setTargetAtTime(n>1&&n<9?.04:.014,time,.45)
  },
  ice(closing){
   if(!enabled)return
   const time=ctx.currentTime
   const duration=closing?.34:.86
   const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate)
   const samples=noise.getChannelData(0)
   let tail=0
   for(let i=0;i<samples.length;i++){
    const t=i/samples.length
    tail=.87*tail+.13*(Math.random()*2-1)
    const crack=Math.pow(Math.max(0,Math.sin(t*34)),13)
    samples[i]=(tail*.72+(Math.random()*2-1)*crack*.34)*Math.exp(-t*5.1)
   }
   const fracture=ctx.createBufferSource(), lowpass=ctx.createBiquadFilter(), level=ctx.createGain()
   fracture.buffer=noise;lowpass.type='lowpass';lowpass.frequency.value=closing?1100:1700
   level.gain.value=closing?.26:.37
   fracture.connect(lowpass).connect(level).connect(master);fracture.start(time)
   const sub=ctx.createOscillator(), bass=ctx.createGain()
   sub.frequency.setValueAtTime(closing?78:63,time)
   sub.frequency.exponentialRampToValueAtTime(31,time+duration)
   bass.gain.setValueAtTime(.0001,time);bass.gain.exponentialRampToValueAtTime(.16,time+.026)
   bass.gain.exponentialRampToValueAtTime(.0001,time+duration)
   sub.connect(bass).connect(master);sub.start(time);sub.stop(time+duration+.01)
  },
  visibility(){if(ctx)document.hidden?ctx.suspend():enabled&&ctx.resume()}
 }
}
