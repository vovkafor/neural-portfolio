import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {noise} from './winter.js'
import {contactParticles} from './exhibits.js'
import {neuronForm} from './neuron-form.js'
import {neuronLight} from './neuron-light.js'
import {iceFracture} from './ice-fracture.js'
import {formationSparks} from './monolith-intro.js'

const ease = T.MathUtils.smoothstep
const size = 1.32

export function iceMonolith(root, optics) {
  const neurons=contactParticles('neurons',{form:neuronForm,contained:true})
  root.add(neurons)
  const state={backdrop:optics.backdrop,bufferSize:optics.bufferSize}
  function ice(geometry, origin = new T.Vector3()) {
    const surface = new T.Mesh(geometry,new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {...state, fade:{value:1}, transmission:{value:1},freeze:{value:1}, extent:{value:new T.Vector3().setScalar(size/2)},origin:{value:origin}},
      vertexShader:`
        varying vec3 p, eye, N;
        uniform vec3 origin;
        void main(){
          p=position+origin;
          eye=(modelViewMatrix*vec4(position,1.)).xyz;
          N=normalize(normalMatrix*normal);
          gl_Position=projectionMatrix*vec4(eye,1.);
        }`,
      fragmentShader:noise+`
        varying vec3 p, eye, N;
        uniform vec3 extent;
        uniform vec2 bufferSize;
        uniform sampler2D backdrop;
        uniform float fade, transmission, freeze;
        void main(){
          vec3 n=normalize(N), ray=normalize(-eye);
          float angle=clamp(dot(n,ray),0.,1.);
          float rim=pow(1.-angle,2.8);
          vec2 q=p.xy+vec2(p.z*.82,p.z*.46);
          vec3 inset=max(vec3(0.),extent-abs(p));
          float edgeDistance=max(min(inset.x,inset.y),min(max(inset.x,inset.y),inset.z));
          float seam=1.-smoothstep(.019,.064,edgeDistance);
          float frostRim=1.-smoothstep(.04,.23,edgeDistance);
          float rough=fb(q*24.), frost=fb(q*vec2(3.8,6.4)+rough*.33);
          float detail=fb(q*105.);
          float fractures=1.-smoothstep(.006,.019,abs(fb(q*9.+rough*.25)-.51));
          float weather=smoothstep(.57,.86,frost*.70+detail*.30+frostRim*.16);
          float top=smoothstep(.49,.96,p.y/extent.y);
          float topStrata=fb(p.xz*vec2(8.,5.)+vec2(rough*.78,-frost*.52));
          float trapped=top*smoothstep(.35,.77,topStrata)*(.36+.64*frost);
          float bottom=1.-smoothstep(-.61,-.32,p.y);
          float veil=frostRim*(.17+.41*rough)+top*.14+bottom*.14;
          vec2 bump=vec2(rough-.5,detail-.5)*(.007+weather*.017);
          vec2 shift=n.xy*(.006+.026*rim)+bump;
          vec2 uv=gl_FragCoord.xy/bufferSize;
          vec2 dispersion=shift*.14;
          vec3 sampleColor=vec3(
            texture2D(backdrop,clamp(uv+shift+dispersion,.002,.998)).r,
            texture2D(backdrop,clamp(uv+shift,.002,.998)).g,
            texture2D(backdrop,clamp(uv+shift-dispersion,.002,.998)).b);
          float veins=fractures * (.043+.13*veil);
          float key=pow(max(0.,dot(n,normalize(vec3(-.50,.66,.55)))),9.);
          float glancing=pow(max(0.,dot(n,normalize(vec3(.66,.45,.59)))),27.);
          float flecks=smoothstep(.63,.88,detail)*(.16+.84*weather);
          vec3 clear=sampleColor*vec3(.91,1.04,1.09)+vec3(.027,.070,.084);
          vec3 ice=mix(vec3(.18,.35,.43),clear,transmission);
          ice+=vec3(.64,.87,1.)*(rim*.19+key*.19+glancing*.16+veins+flecks*.52+seam*.37);
          ice+=vec3(.35,.57,.66)*(weather*.50+veil*.24);
          ice+=vec3(.37,.66,.81)*trapped*.69;
          float alpha=.105+rim*.34+weather*.36+veil*.23+seam*.33+veins*.48+trapped*.14;
          float progress=(p.y+extent.y+p.x*.43-p.z*.32)/(extent.y*2.65)+.15;
          progress+=(frost-.5)*.19;
          float frozen=mix(1.-smoothstep(freeze-.10,freeze+.025,progress),1.,step(.999,freeze));
          float front=exp(-pow((progress-freeze+.04)*24.,2.))*sin(freeze*3.14159);
          ice+=vec3(.42,.79,.96)*front*.83;
          gl_FragColor=vec4(ice,fade*frozen*min(.96,alpha+front*.39));
        }`
    }))
    surface.renderOrder = 1
    root.add(surface)
    return surface
  }
  const shell = ice(new RoundedBoxGeometry(size,size,size,5,.044))
  const shards=iceFracture(size).map(piece=>({...piece,mesh:ice(piece.geometry,piece.center)}))
  const updateSparks=formationSparks(root,size)
  const graphTarget = new T.Vector3()
  const shardOrigins = shards.slice(0,7).map(({center,direction},i)=>
    center.clone().addScaledVector(direction,.32+i%3*.07))
  const seedPoint = new T.Vector3()
  const end = new T.Vector3(.41,-.92,-4.9)
  const fiberGeometry = Array.from({length:9},(_,i)=>{
    const angle=i*2.39996
    const x=Math.cos(angle),y=Math.sin(angle)
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(x*.17,y*.15,.16),
      new T.Vector3(.05+x*.35,-.12+y*.31,-.93),
      new T.Vector3(.21+x*.31,-.42+y*.26,-2.6),
      end.clone().add(new T.Vector3(x*.04,y*.04,0))
    ])
    return new T.TubeGeometry(curve,60,.0016,5)
  })
  const fibers = new T.Mesh(mergeGeometries(fiberGeometry),new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{target:{value:new T.Vector3()},fade:{value:0},lead:{value:0}},
    vertexShader:`uniform vec3 target;varying float at,depth;
      void main(){
        at=uv.x;
        vec4 eye=modelViewMatrix*vec4(position+target*smoothstep(.35,1.,at),1.);
        depth=-eye.z;gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform float fade,lead;varying float at,depth;
      void main(){
        float trail=lead-at;
        float pulse=exp(-pow(trail*14.,2.));
        float wake=smoothstep(-.02,.045,trail)*exp(-max(0.,trail)*3.);
        float light=(.12+pulse*.77+wake*.27)*smoothstep(.14,.57,depth);
        gl_FragColor=vec4(mix(vec3(.17,.71,.88),vec3(.78,1.,1.),pulse),
          light*fade*smoothstep(0.,.045,at)*(1.-smoothstep(.99,1.,at)));
      }`
  }))
  fibers.frustumCulled = false
  fibers.renderOrder = -1
  root.add(fibers)
  fiberGeometry.forEach(g=>g.dispose())
  return {
    neurons,
    lightNeurons: neuronLight(root),
    opticalPass(hidden) {
      shell.visible = !hidden && shell.material.uniforms.fade.value>.003
      for(const {mesh} of shards)mesh.visible=!hidden && mesh.material.uniforms.fade.value>.003
    },
    seedOrigin(index){
      return root.localToWorld(seedPoint.copy(shardOrigins[index]))
    },
    update(chapter, pixels, intro) {
      updateSparks(intro,pixels)
      const forming=intro<1
      const split=ease(chapter,.115,.37)
      const shellFade=1-ease(split,.03,.28)
      shell.material.uniforms.fade.value=shellFade*(forming ? ease(intro,.37,.68) : 1)
      shell.material.uniforms.freeze.value=forming ? ease(intro,.43,.83) : 1
      const exposure=1-ease(chapter,.34,.75)
      shards.forEach(({mesh,center,direction,spin},i)=>{
        if(forming){
          const start=.105+i%4*.040
          const land=ease(intro,start,.63+i%3*.071)
          const turn=(1-land)*(.88+spin.x*.36)
          mesh.position.copy(center).addScaledVector(direction,(1-land)*(1.10+i%3*.28))
          mesh.position.x+=Math.sin(turn*2.8)*spin.y*.49
          mesh.position.y+=Math.sin(turn*2.2)*spin.x*.31
          mesh.position.z+=Math.sin(turn*2.1)*spin.z*.66
          mesh.rotation.set(spin.x*turn*2,spin.y*turn*2.15,spin.z*turn*1.65)
          mesh.scale.setScalar(.22+.78*land)
          mesh.material.uniforms.fade.value=ease(intro,start,start+.13)*(1-ease(intro,.59,.79))
          mesh.material.uniforms.transmission.value=.52+.48*land
          return
        }
        const release=ease(chapter,.135+i%4*.019,.39+i%3*.025)
        const sweep=ease(chapter,.26+i%3*.025,.56)
        const launch=.425+i*.023
        const collapse=ease(chapter,launch-.11,launch+.10)
        const travel=release*(.23+.05*(i%3))
        mesh.position.copy(center).addScaledVector(direction,travel+sweep*.64)
        mesh.position.x+=spin.z*sweep*.37
        mesh.position.y+=spin.x*sweep*.21
        mesh.position.z+=spin.y*sweep*.30
        mesh.rotation.set(spin.x*(release*.35+sweep*.51),spin.y*(release*.51+sweep*.63),
          spin.z*(release*.33+sweep*.74))
        if(i<shardOrigins.length)mesh.position.lerp(shardOrigins[i],collapse)
        mesh.scale.setScalar(1-.963*collapse)
        mesh.material.uniforms.fade.value=(1-ease(collapse,.61,1))*ease(split,.02,.24)
        mesh.material.uniforms.transmission.value=exposure
      })
      this.opticalPass(false)
      neurons.visible=(1-ease(chapter,.38,.76))*ease(intro,.34,.91)>.002
    },
    link(chapter,lead,crystalPosition){
      const fiberFade=ease(chapter,.23,.52)*(1-ease(chapter,.87,.99))
      fibers.visible=fiberFade>.003
      if (fibers.visible) {
        graphTarget.copy(crystalPosition)
        root.worldToLocal(graphTarget)
        fibers.material.uniforms.target.value.copy(graphTarget).sub(end)
        fibers.material.uniforms.fade.value=fiberFade
        fibers.material.uniforms.lead.value=lead
      }
    }
  }
}
