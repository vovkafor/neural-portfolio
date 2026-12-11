import * as T from 'three'
import {noise} from './winter.js'

export function contactChamber(scene, optics) {
  const end = new T.Group()
  scene.add(end)
  end.rotation.y = .12

  const mount = new T.MeshStandardMaterial({color: 0x41566a, metalness: .38, roughness: .31, emissive:0x233e51,emissiveIntensity:.33, transparent: true})
  const base = new T.Mesh(new T.CylinderGeometry(.746,.704,.077,128), mount)
  base.position.y = -.454
  const floor = new T.Mesh(new T.CylinderGeometry(.735,.746,.023,128), mount.clone())
  floor.material.color.setHex(0x3b4d5d)
  floor.position.y = -.414
  end.add(base, floor)

  const deckGeometry=new T.CircleGeometry(.730,128).rotateX(-Math.PI/2)
  const deck=new T.Mesh(deckGeometry,new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{opacity:{value:0},charge:{value:0}},
    vertexShader:`varying vec2 surface;
      void main(){
        surface=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noise+`
      varying vec2 surface;
      uniform float opacity,charge;
      void main(){
        vec2 p=surface;
        float r=length(p);
        float abrasion=fb(p*vec2(196.,87.));
        float frost=fb(p*vec2(7.,10.)+vec2(abrasion*.46,0.));
        float streak=exp(-pow((p.x+p.y*.76+.11)*3.5,2.));
        float outer=1.-smoothstep(.002,.010,abs(r-.544));
        float inner=1.-smoothstep(.001,.006,abs(r-.392));
        float angle=atan(p.y,p.x);
        float arc=smoothstep(-.18,.54,sin(angle*3.+.7));
        float wave=exp(-pow((r-charge*.64)*33.,2.))*sin(charge*3.14159);
        vec3 color=vec3(.11,.16,.215)+vec3(.10,.14,.19)*(.50*streak+.48*frost);
        color+=vec3(.19,.33,.40)*(outer*.38*arc+inner*.28*(1.-arc)+wave*.63);
        float basin=smoothstep(.0,.41,r);
        color*=.70+.30*basin;
        color+=vec3(abrasion-.5)*.039;
        gl_FragColor=vec4(color,opacity);
      }`
  }))
  deck.position.y=-.399
  deck.renderOrder=2
  end.add(deck)

  function seal(radius, thickness, y, color, arc = Math.PI*2, start = 0) {
    const sweep=new T.TorusGeometry(radius,thickness,10,Math.ceil(160*arc/(Math.PI*2)),arc)
    sweep.rotateX(Math.PI/2)
    sweep.rotateY(start)
    const ring = new T.Mesh(sweep,
      new T.MeshBasicMaterial({color, transparent: true, depthWrite: false}))
    ring.position.y = y
    end.add(ring)
    return ring
  }
  const underlight = seal(.734,.0058,-.432,0xc7e8f6)
  const foot = seal(.730,.0030,-.397,0xa4c7e0)
  const inset=seal(.493,.0018,-.396,0xa6d1df,Math.PI*1.66,1.24)
  const arcLengths=[1.20,1.38,.92,1.47,1.05]
  let bearing=.43
  const crown=arcLengths.map((arc,i)=>{
    const segment=seal(.683,.0049,.63,0xdbf4ff,arc,bearing)
    const glow=seal(.683,.025,.63,0x83bfd8,arc,bearing)
    glow.material.blending=T.AdditiveBlending
    bearing+=arc + (i%2===0 ? .048 : .062)
    return {segment,glow}
  })

  const profile=[
    [.697,-.401],[.716,-.381],[.722,-.327],[.720,-.10],
    [.712,.19],[.700,.47],[.689,.585],[.683,.628],[.678,.637]
  ]
  const shell=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),160)
  const glass = new T.Mesh(shell,
    new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {reveal: {value: 0}, field: {value: 0}, backdrop: optics.backdrop, bufferSize: optics.bufferSize, time: {value: 0}},
      vertexShader: `
        varying vec3 p, N, V, viewN;
        void main() {
          p = position;
          vec4 world = modelMatrix * vec4(position, 1.);
          N = normalize(mat3(modelMatrix) * normal);
          V = cameraPosition - world.xyz;
          viewN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: noise + `
        varying vec3 p, N, V, viewN;
        uniform sampler2D backdrop;
        uniform vec2 bufferSize;
        uniform float reveal, time, field;
        void main() {
          vec3 n = normalize(N), v = normalize(V);
          float grazing = 1. - clamp(dot(n,v),0.,1.);
          float rim = pow(grazing,3.6);
          float shoulder = smoothstep(.36,.56,p.y);
          float heel = 1.-smoothstep(-.40,-.21,p.y);
          vec2 q = vec2(p.x+p.z*.78,p.y+p.z*.31);
          float rough = fb(q*24.);
          float flecks = fb(q*108.);
          float rime = smoothstep(.54,.86,fb(q*6.)*.66+flecks*.34 + heel*.14 + shoulder*.12);
          float fracture = 1.-smoothstep(.007,.021,abs(fb(q*9.+rough*.30)-.52));
          float spec = pow(max(0.,dot(n,normalize(vec3(-.77,.27,.58)))),32.);
          float returnLight = pow(max(0.,dot(n,normalize(vec3(.82,.19,.50)))),72.);
          float front = (.637-p.y)+.046*(rough-.5)+.020*sin(atan(p.z,p.x)*4.);
          float filled = reveal*1.28;
          float formed = 1.-smoothstep(filled-.13,filled+.016,front);
          float edge = exp(-pow((front-filled+.047)*28.,2.))*sin(reveal*3.14159);
          vec2 uv = gl_FragCoord.xy / bufferSize;
          vec2 shift = normalize(viewN).xy*(.001+.011*rim+.003*shoulder)
            +vec2(rough-.5,flecks-.5)*(.003+.003*rime);
          vec3 image = texture2D(backdrop,clamp(uv+shift,.001,.999)).rgb;
          vec3 surface = image*vec3(.95,1.02,1.06);
          float skimming = spec*.13 + returnLight*.12 + rime*.16 + fracture*.07;
          surface += vec3(.37,.64,.76)*(skimming+rim*.13+field*(shoulder*.22+heel*.09));
          surface += vec3(.56,.82,1.)*edge*(.63+.08*sin(time*.65+p.y*4.));
          float opacity=.013+rim*.051+skimming*.12+heel*.020+field*(rim*.19+rime*.17);
          gl_FragColor = vec4(surface,clamp(formed*opacity+edge*.50,0.,.61));
        }`
    }))
  glass.renderOrder = 4
  end.add(glass)

  return {
    end, glass,
    revealChamber(progress, time) {
      const ease = T.MathUtils.smoothstep
      crown.forEach(({segment,glow},i)=>{
        const seat=ease(progress,.09+i*.046,.29+i*.057)
        const afterglow=1-ease(progress,.63+i*.012,.97)
        segment.position.y=glow.position.y= .63+(1-seat)*(.22+i*.040)
        segment.rotation.y=glow.rotation.y=(1-seat)*(.20+i*.07)
        segment.material.opacity=seat*(.135+afterglow*.74)
        glow.material.opacity=seat*(.065+afterglow*.13)
      })
      base.material.opacity=ease(progress,.43,.75)
      floor.material.opacity=ease(progress,.49,.81)
      deck.material.uniforms.opacity.value=floor.material.opacity
      deck.material.uniforms.charge.value=ease(progress,.58,.94)
      underlight.material.opacity=.86*ease(progress,.48,.87)
      foot.material.opacity=.34*ease(progress,.52,.89)
      inset.material.opacity=.28*ease(progress,.65,.94)
      glass.visible=progress>.20
      glass.material.uniforms.reveal.value=ease(progress,.20,.77)
      glass.material.uniforms.field.value=1-ease(progress,.65,.96)
      glass.material.uniforms.time.value=time
    }
  }
}
