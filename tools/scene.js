import * as T from 'three'
import {winter, crystalMesh} from './winter.js'
import {createCameraTrack} from './camera.js'
import {createLighting} from './lighting.js'
import {layeredSky} from './sky.js'
import {tunnelMist} from './mist.js'
import {iceMonolith} from './monolith.js'
import {contactParticles, skillCard} from './exhibits.js'
import {contactChamber} from './chamber.js'
import {crystalSeeds} from './crystal-seeds.js'

const ease = t => T.MathUtils.smoothstep(t, 0, 1)

// Entry offset, curved part of the path, and initial pitch, yaw and roll.
const crystalEntries = [
  {offset:[.38,-.58,-.70],arc:[0,.07,0],turn:[-.18,.64,-.24]},
  {offset:[-1.08,.17,-.94],arc:[-.19,.32,.12],turn:[.20,-.67,.48]},
  {offset:[.24,1.02,-.99],arc:[.36,.04,-.12],turn:[-1.68,.53,.22]},
  {offset:[.95,-.30,-.72],arc:[-.24,-.29,-.05],turn:[.55,.38,-2.10]},
  {offset:[-.19,-.91,-.96],arc:[-.26,.09,.14],turn:[-.60,-1.95,.17]},
  {offset:[-.39,.15,-1.36],arc:[.27,.12,.34],turn:[.30,-.29,.86]},
  {offset:[.69,-.44,-.96],arc:[-.21,.35,-.21],turn:[1.30,2.1,-.68]}
]

export async function start(canvas, skills, controls) {
  const renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: true})
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(34, 1, .025, 85)
  const root = new T.Group()
  const ray = new T.Raycaster()
  const sun = new T.DirectionalLight(0xf1f7ff, 2.35)
  const bounce = new T.DirectionalLight(0xabbde7, .42)
  sun.position.set(3, 5, -2)
  bounce.position.set(-2, .5, 3)
  const ambient = new T.HemisphereLight(0xeaf6ff, 0x394357, 1.2)
  scene.add(root, sun, bounce, ambient)
  const lighting = createLighting(scene, sun, bounce, ambient)
  const updateSky = layeredSky(scene)
  const updateMist = tunnelMist(scene)

  const refraction = new T.WebGLRenderTarget(1,1, {minFilter:T.LinearFilter, magFilter:T.LinearFilter})
  const optics = {
    backdrop: {value: refraction.texture},
    bufferSize: {value: new T.Vector2()},
    projection: {value: camera.projectionMatrix}
  }
  controls.boot(.43, 'Loading ice geometry')
  const monolith = iceMonolith(root, optics)
  const seeds = crystalSeeds(scene,skills.length)
  controls.boot(.73, 'Building the scene')
  const {valley, ground} = winter(scene)
  const {end, glass, revealChamber} = contactChamber(scene, optics)

  const exhibits = skills.map((skill, i) => {
    const {shell:crystal,halves} = crystalMesh(i, lighting, optics)
    scene.add(...halves)
    scene.add(crystal)
    crystal.material.uniforms.keyDirection = lighting.keyDirection
    crystal.material.uniforms.keyExposure = lighting.keyExposure
    crystal.renderOrder = 2
    const label = skillCard(skill)
    scene.add(label)
    return {crystal, label, halves}
  })
  let sculpture
  const pointer = new T.Vector2()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const visibilityThreshold = .004
  const cameraTarget = new T.Vector3()
  const parallax = new T.Vector2()
  let track
  let startPoint
  let backdropEnergy = 0
  const hitScreen = new T.Vector2()
  let ready = false
  let last = 0
  let progress = controls.progress()
  let introStart
  let introPlayed = reduced || progress>.015
  let opened = 0
  let openedCrystal = -1
  const sideways=new T.Vector3()
  const upward=new T.Vector3()
  let lastContactMove
  const contactStrokes=[]
  const from=new T.Vector3()
  const to=new T.Vector3()
  const chamberPlane=new T.Plane(new T.Vector3(0,0,1),0)
  const localRay=new T.Ray()
  const inverse=new T.Matrix4()

  function projectStrokes(object) {
    const strokes=[]
    if(!contactStrokes.length)return strokes
    object.updateWorldMatrix(true,false)
    inverse.copy(object.matrixWorld).invert()
    for(const stroke of contactStrokes){
      ray.setFromCamera(stroke.from,camera)
      const first=localRay.copy(ray.ray).applyMatrix4(inverse).intersectPlane(chamberPlane,from)
      ray.setFromCamera(stroke.to,camera)
      const second=localRay.copy(ray.ray).applyMatrix4(inverse).intersectPlane(chamberPlane,to)
      if(!first||!second)continue
      const dx=to.x-from.x,dy=to.y-from.y
      const length=Math.hypot(dx,dy)
      if(length>.001)strokes.push({x:from.x,y:from.y,dx,dy,length,strength:stroke.strength})
    }
    return strokes
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    track = createCameraTrack(skills.length, camera.aspect)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55))
    renderer.setSize(innerWidth, innerHeight, false)
    renderer.getDrawingBufferSize(optics.bufferSize.value)
    const {x, y} = optics.bufferSize.value
    refraction.setSize(Math.max(1, Math.round(x * .66)), Math.max(1, Math.round(y * .66)))
  }
  resize()
  addEventListener('resize', resize)

  function locate(e) {
    pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)
    ray.setFromCamera(pointer, camera)
  }
  function motion(e) {
    const i = controls.index()
    const now=performance.now()
    const previous=lastContactMove
    locate(e)
    const reacts=i===skills.length || (i<0 && progress<.21 && introPlayed)
    if (reacts && e.type==='pointermove' && !reduced) {
      const next={x:e.clientX,y:e.clientY,time:now,ndc:pointer.clone()}
      if(previous){
        const elapsed=next.time-previous.time
        const distance=Math.hypot(next.x-previous.x,next.y-previous.y)
        if(elapsed<150 && distance>1.5){
          const speed=distance/Math.max(12,elapsed)
          const strength=T.MathUtils.smoothstep(speed,.025,1.8)
          contactStrokes.push({from:previous.ndc,to:next.ndc,strength})
          if(contactStrokes.length>12)contactStrokes.shift()
        }
      }
      lastContactMove=next
    } else if(!reacts) {
      lastContactMove=undefined
      contactStrokes.length=0
    }
    const crystal=exhibits[i]?.crystal
    // The opening sculpture only responds to motion. Project navigation starts in the gallery.
    ray.setFromCamera(pointer,camera)
    const hit=crystal?.visible && ray.intersectObject(crystal,false)[0]
    canvas.style.cursor=hit?'pointer':'default'
    return hit
  }
  canvas.addEventListener('pointermove', motion)
  canvas.addEventListener('pointerleave', () => {
    startPoint = null
    pointer.set(0, 0)
    lastContactMove=undefined
    contactStrokes.length=0
  })
  canvas.addEventListener('pointerdown', e => {
    startPoint = [e.clientX, e.clientY]
    motion(e)
  })
  canvas.addEventListener('pointercancel', () => { startPoint = null; lastContactMove=undefined; contactStrokes.length=0; })
  canvas.addEventListener('pointerup', e => {
    const clicked = startPoint && Math.hypot(e.clientX - startPoint[0], e.clientY - startPoint[1]) < 9
    startPoint = null
    const hit = clicked && motion(e)
    if(hit)controls.explore()
  })

  controls.boot(.91, 'Preparing lighting')
  renderer.setAnimationLoop(ms => {
    const dt = Math.min(.038, (ms - last) * .001)
    last = ms
    const smoothing = reduced ? 1 : 1 - Math.exp(-dt * 6)
    const time = reduced ? 0 : ms * .001
    const previousProgress = progress
    const scroll = controls.progress()
    if(introStart===undefined)introStart=ms
    if(scroll>.045 || ms-introStart>=2950)introPlayed=true
    const intro=introPlayed ? 1 : T.MathUtils.clamp((ms-introStart)/2950,0,1)
    controls.intro(ease((intro-.49)/.46))
    const cameraSmoothing = reduced ? 1 : 1 - Math.exp(-dt * (4.4 + 1.6 * ease(progress)))
    progress += (scroll - progress) * cameraSmoothing
    if (previousProgress < .20 && progress >= .20 && progress < .75) controls.iceSound(false)
    if (previousProgress > .12 && progress <= .12) controls.iceSound(true)
    if(controls.open())openedCrystal=controls.index()
    else if(controls.index()!==openedCrystal)opened=0
    opened += (Number(controls.open()) - opened) * smoothing
    controls.unfold(opened)
    const chapter = progress
    const entry = ease(chapter)
    const exit = ease(chapter - skills.length)
    const aspect = camera.aspect
    updateMist(chapter, aspect, time, skills.length)
    parallax.lerp(pointer, smoothing * .45)
    const entering = ease(chapter / .48) * (1 - ease((chapter - .49) / .43))
    const movement = Math.min(.48,Math.abs(progress - previousProgress)/Math.max(dt,.008)*.10)
    const chamberCurrent = Math.sin(exit * Math.PI) * .43
    const feedback = reduced ? 0 : entering*.79+chamberCurrent+movement
    backdropEnergy += (feedback - backdropEnergy) * smoothing
    updateSky(chapter, Math.max(entry, ease((chapter - .28) / .42)), exit, aspect, time, parallax, backdropEnergy, hitScreen, 10)
    ground.material.uniforms.pointer.value.copy(parallax)
    ground.material.uniforms.energy.value = backdropEnergy
    ground.material.uniforms.time.value = time
    track.sample(chapter, camera.position, cameraTarget)
    const orbit = reduced ? 0 : 1 - ease(chapter / .42)
    const lookAround = (1 - ease(chapter / .40)) + ease((chapter - .86) / .30)
    camera.position.x += reduced ? 0 : parallax.x * (.027 * lookAround + .13 * orbit)
    camera.position.y += reduced ? 0 : parallax.y * (.018 * lookAround + .065 * orbit)
    if(opened>.002){
      camera.position.z+=opened*.32
      camera.position.y+=opened*.097
    }
    const assemblyOrbit=(1-ease(intro))*ease(intro/.24)
    camera.position.x-=assemblyOrbit*.68
    camera.position.y+=assemblyOrbit*.32
    camera.position.z+=assemblyOrbit*.41
    camera.lookAt(cameraTarget)
    if(!reduced)camera.rotateZ(Math.sin(chapter*Math.PI*1.9)*.16*ease(chapter/.34)*(1-ease((chapter-.63)/.29)))
    camera.updateMatrixWorld()
    const flash = lighting.update({entry, exit, progress: chapter, camera, gaze: cameraTarget, reduced})
    ground.material.uniforms.opacity.value = 1 - ease((chapter - .255) / .28)
    valley.visible = ground.material.uniforms.opacity.value > .003
    const composed = 1 - ease(chapter / .58)
    const lean=orbit
    root.rotation.y += ((.70 * composed + (.036 * Math.sin(time * .65) + parallax.x * .25) * lean) - root.rotation.y) * smoothing
    root.rotation.x += ((.045 * composed - parallax.y * lean * .13) - root.rotation.x) * smoothing
    root.position.y = -.032 + .011 * Math.sin(time*.83)

    // One scroll-driven wave drives both the light in the fibers and the crystal's ignition.
    const lead = -.12 + 1.50 * ease((chapter - .38) / .55)
    const charge = ease((lead - .91) / .43)
    const currentCrystal = Math.max(0,Math.round(chapter)-1)
    const galleryPass = chapter>=.75 && chapter<skills.length+.18 && opened<.012
    monolith.update(chapter,optics.bufferSize.value.y,intro)
    const formation=ease((intro-.33)/.47)*(1-ease((chapter-.43)/.33))
    const strokes=chapter<.22 ? projectStrokes(monolith.neurons) : []
    monolith.lightNeurons(formation,strokes,time,dt,reduced)
    if(monolith.neurons.visible){
      const energy=monolith.neurons.animate('neurons',1,strokes,dt,time,reduced,formation)
      if(energy)controls.grainSound(energy,pointer.x)
    }
    seeds.begin(chapter,optics.bufferSize.value.y)
    exhibits.forEach(({crystal, label, halves}, i) => {
      const opening = i===openedCrystal ? ease(opened) : 0
      const lane = i + 1 - chapter
      crystal.position.copy(track.crystals[i])
      const coming = ease((lane - .05) / 1.02)
      const leaving = ease((-lane - .09) / 1.0)
      const bend = i % 2 ? -1 : 1
      const {offset,arc,turn:initialTurn} = crystalEntries[i]
      const sweep = Math.sin(Math.PI*coming)
      crystal.position.x += offset[0]*coming + arc[0]*sweep - bend*.62*leaving
      crystal.position.y += offset[1]*coming + arc[1]*sweep + .27*leaving
      crystal.position.z += offset[2]*coming + arc[2]*sweep
      const growth=seeds.update(i,chapter,monolith.seedOrigin(i),crystal.position,arc,.95)
      const depth = camera.position.z - crystal.position.z
      const weight = 1 - ease((Math.abs(lane) - .22) / 1.04)
      const firstArrival = i === 0 && chapter < 1
      const emergence = firstArrival ? ease((chapter - .52) / .42) : 1
      const fog = firstArrival ? 1 - ease((chapter - .71) / .29) : 0
      const active = i === currentCrystal
      const focus = active ? (firstArrival ? charge : 1 - ease((Math.abs(lane) - .20) / .30)) : 0
      const amount = emergence * (1 - exit) * weight * ease((depth - .7) / 1.0) * (active ? 1 : .40)
      crystal.material.uniforms.clarity.value = 1 - .85 * fog
      crystal.material.uniforms.mist.value = fog
      crystal.material.uniforms.ignition.value = firstArrival ? charge : 1
      crystal.material.uniforms.innerLight.value = focus * (firstArrival ? 1 : .68)
      crystal.material.uniforms.focus.value = focus
      crystal.material.uniforms.optical.value = galleryPass && active ? .43+focus*.51 : 0
      const materializing = i===0 ? ease((growth-.43)/.57) : ease((1-coming)*1.15)*ease((growth-.59)/.41)
      crystal.material.uniforms.arrival.value = materializing
      halves.forEach(piece=>{piece.visible=false})
      crystal.visible = label.visible = amount > visibilityThreshold
      if (!crystal.visible) return
      const turn = i * .8 + time * .34
      crystal.position.y += Math.sin(turn) * .019
      const rotationProgress=T.MathUtils.smootherstep(coming,0,1)
      crystal.rotation.set(
        .11 + .07*Math.sin(turn) + initialTurn[0]*rotationProgress,
        .30*Math.sin(turn*.66) + pointer.x*.21 + initialTurn[1]*rotationProgress - bend*.51*leaving,
        .14 + .065*Math.cos(turn) + initialTurn[2]*rotationProgress
      )
      crystal.scale.setScalar(Math.min(1,aspect*2.3) * (.045+.955*ease((growth-.50)/.50)) * (1-opening*.08))
      crystal.material.uniforms.fade.value = amount * (1 - ease(opening/.28))
      if(opening>.015){
        sideways.set(1,0,0).applyQuaternion(camera.quaternion)
        upward.set(0,1,0).applyQuaternion(camera.quaternion)
        const pull=opening* Math.min(.67,.39*aspect)
        halves.forEach((piece,j)=>{
          const sign=j===0?-1:1
          piece.visible=true
          piece.position.copy(crystal.position).addScaledVector(sideways,sign*pull)
          piece.position.addScaledVector(upward,sign*opening*.13)
          piece.rotation.copy(crystal.rotation)
          piece.rotation.y+=sign*opening*.73
          piece.rotation.z+=sign*opening*.27
          piece.scale.copy(crystal.scale).multiplyScalar(1-.29*opening)
          const source=crystal.material.uniforms, target=piece.material.uniforms
          target.fade.value=amount*ease(opening/.28)
          target.split.value=opening
          target.clarity.value=source.clarity.value
          target.arrival.value=source.arrival.value
          target.innerLight.value=source.innerLight.value*.74
          target.ignition.value=source.ignition.value
          target.focus.value=source.focus.value
          target.mist.value=source.mist.value
        })
      }
      label.position.copy(crystal.position)
      label.position.z += .06
      label.quaternion.copy(camera.quaternion)
      label.rotation.y += crystal.rotation.y * .25
      label.scale.copy(crystal.scale)
      label.material.uniforms.opacity.value = (active ? amount*(1-opening) : 0) * ease((materializing - .60) / .40) * (firstArrival ? ease((chapter - .86) / .14) : 1)
      label.material.uniforms.warp.value = .24 + .28 * Math.abs(crystal.rotation.y) + .34 * fog
    })

    seeds.end()
    monolith.link(chapter,lead,exhibits[0].crystal.position)

    end.visible = exit > .001
    if (end.visible) {
      revealChamber(exit, time)
      if (!sculpture) {
        sculpture = contactParticles(controls.contactShape())
        end.add(sculpture)
      }
      end.position.copy(track.pedestal)
      end.position.y -= .14 * (1 - exit)
      end.scale.setScalar(Math.min(1, aspect * 1.23))
      sculpture.scale.setScalar(1.04)
      sculpture.position.y = .046
      sculpture.rotation.y = -.27 + .16 * Math.sin(time * .51) + pointer.x * .19
      const strokes=exit>.80 ? projectStrokes(sculpture) : []
      const energy=sculpture.animate(controls.contactShape(),controls.contactDirection(),strokes,dt,time,reduced,ease((exit-.38)/.59))
      if(energy)controls.grainSound(energy,pointer.x)
    }


    contactStrokes.length=0
    const icePass = chapter < .75
    const chamberPass = end.visible && glass.visible
    if (icePass || chamberPass || galleryPass) {
      // Capture the graph and environment before rendering the refracting surfaces.
      if (icePass) monolith.opticalPass(true)
      if (chamberPass) glass.visible = false
      const hidden = galleryPass ? exhibits.filter(({crystal})=>crystal.visible) : []
      for(const {crystal} of hidden)crystal.visible=false
      renderer.setRenderTarget(refraction)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      if (icePass) monolith.opticalPass(false)
      if (chamberPass) glass.visible = true
      for(const {crystal} of hidden)crystal.visible=true
    }
    renderer.render(scene, camera)
    controls.frame(chapter, entry, flash, exit)
    if (!ready) {
      ready = true
      controls.boot(1,'Scene ready')
    }
  })
}
