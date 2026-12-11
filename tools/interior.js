import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function neuralInterior(root) {
  const fiber = []
  const nodes = []
  const passage = []
  const landing = new T.Vector3(.42, -.92, -4.90)
  const destinationOffset = new T.Vector3()
  const random = T.MathUtils.seededRandom
  random(219)
  const path = (angle, depth, radial, twist) => new T.Vector3(
    Math.cos(angle + twist) * radial + depth * -.16,
    Math.sin(angle + twist) * radial * .82 + depth * .22,
    depth
  )
  for (let i = 0; i < 37; i++) {
    const angle = i * 2.39996
    const radius = .175 + random() * .18
    const length = .49 + random() * .36
    const twist = (random() - .48) * .9
    const guide = Array.from({length: 7}, (_, j) => {
      const t = j / 6
      return path(angle, .39 - t * length, radius + .035 * Math.sin(t * 7 + i), twist * t)
    })
    fiber.push(new T.TubeGeometry(new T.CatmullRomCurve3(guide), 25, .0009 + random() * .0027, 5))
    if (i % 3 === 0) {
      // Continue a branch from its actual endpoint and gather the branches at the crystal.
      const start = guide.at(-1)
      const tangent = start.clone().sub(guide.at(-2))
      const side = Math.cos(angle), height = Math.sin(angle)
      const approach = landing.clone().add(new T.Vector3(side * .037, height * .047, 0))
      const curve = new T.CatmullRomCurve3([
        start, start.clone().addScaledVector(tangent, 2.4),
        new T.Vector3(.20 + side * .45, -.19 + height * .34, -1.26),
        new T.Vector3(.29 + side * .43, -.46 + height * .36, -2.4),
        new T.Vector3(.44 + side * .31, -.69 + height * .24, -3.45),
        approach
      ])
      passage.push(new T.TubeGeometry(curve, 76, .0015 + .0012 * (1 + height), 6))
    }
    for (let branch = 1; branch < 6; branch += 2) {
      const start = guide[branch]
      const end = guide[branch + 1].clone().add(path(angle + (branch % 3 - 1) * .9, 0, .09 + random() * .1, 0))
      const midpoint = start.clone().lerp(end, .47).multiplyScalar(.96)
      fiber.push(new T.TubeGeometry(new T.CatmullRomCurve3([start, midpoint, end]), 11, .001 + random() * .0014, 4))
      nodes.push(start, end)
    }
  }
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {taper: {value: 0}, lead: {value: 0}, destinationOffset: {value: new T.Vector3()}, visibility: {value: 0}, time: {value: 0}, core: {value: 0}},
    vertexShader: `
      varying vec3 p,n;
      uniform vec3 destinationOffset;
      varying float along, depth;
      void main(){
        along=uv.x;
        p=position+destinationOffset*smoothstep(.35,1.,along);
        n=normalize(normalMatrix*normal);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: `
      uniform float visibility,time,core,taper,lead;
      varying vec3 p,n;
      varying float along, depth;
      void main(){
        float pulse=pow(.5+.5*cos(38.*p.z+time*4.+6.*sin(8.*p.x)),9.);
        float rim=pow(1.-abs(n.z),2.);
        float shimmer=pow(.5+.5*sin(13.*p.x-17.*p.y+4.*p.z-time*1.4),5.);
        vec3 base=mix(vec3(.21,.48,.83),vec3(.17,.81,.88),core);
        vec3 tip=mix(vec3(.86,.96,1.),vec3(.72,.94,1.),core);
        float wake=lead-along;
        float crest=exp(-pow(wake*16.,2.));
        float trail=smoothstep(-.05,.06,wake)*exp(-max(0.,wake)*3.);
        float running=pow(.5+.5*cos(34.*along-time*7.+p.x*2.),12.);
        float signal=crest+trail*(.25+.47*running);
        pulse=mix(pulse,clamp(signal,0.,1.),taper);
        float ends=mix(1.,smoothstep(0.,.04,along)*(1.-smoothstep(.989,1.,along))
          *smoothstep(.12,.85,depth),taper);
        float resting=.15+.08*rim+core*(.41+shimmer*.57);
        float light=mix(resting+.36*pulse,.12+.85*signal,taper);
        gl_FragColor=vec4(mix(base,tip,pulse),visibility*ends*light);
      }
    `
  })
  const mesh = new T.Mesh(mergeGeometries(fiber), material)
  fiber.forEach(g => g.dispose())
  const sparks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({
    color: 0xbadaff, transparent: true, depthWrite: false, blending: T.AdditiveBlending
  }), nodes.length)
  const matrix = new T.Matrix4()
  nodes.forEach((p, i) => {
    const size = .0016 + random() * .0041
    matrix.makeScale(size, size, size).setPosition(p)
    sparks.setMatrixAt(i, matrix)
  })
  const conduit = new T.Mesh(mergeGeometries(passage), material.clone())
  passage.forEach(geometry => geometry.dispose())
  conduit.frustumCulled = false
  conduit.material.uniforms.core.value = .37
  conduit.material.uniforms.taper.value = 1
  root.add(mesh, sparks, conduit)
  const refracted = new T.Group()
  const core = mesh.clone()
  core.material = material.clone()
  core.material.uniforms.core.value = 1
  const coreNodes = sparks.clone()
  coreNodes.material = sparks.material.clone()
  coreNodes.material.color.set('#9df7ff')
  refracted.add(core, coreNodes)
  refracted.scale.set(.93,.83,.57)
  refracted.position.set(-.014,.008,0)
  refracted.visible = false
  root.add(refracted)

  let sealedLight = 0
  return {
    opticalPass(active) {
      refracted.visible = active && sealedLight > .002
    },
    update(chapter, time, response, crystalPosition, lead) {
      const ease = T.MathUtils.smoothstep
      const alpha = ease(chapter, .27, .49) * (1 - ease(chapter, .64, .86))
      const passageLight = ease(chapter, .35, .56) * (1 - ease(chapter, .86, .99))
      conduit.visible = passageLight > .002
      conduit.material.uniforms.visibility.value = passageLight
      conduit.material.uniforms.time.value = time
      conduit.material.uniforms.lead.value = lead
      if (conduit.visible) {
        destinationOffset.copy(crystalPosition)
        root.worldToLocal(destinationOffset)
        conduit.material.uniforms.destinationOffset.value.copy(destinationOffset).sub(landing)
      }
      mesh.visible = sparks.visible = alpha > .002
      material.uniforms.visibility.value = alpha
      material.uniforms.time.value = time
      sparks.material.opacity = alpha * .53
      sealedLight = (1 - ease(chapter,.18,.46)) * (.82 + .16 * response)
      core.material.uniforms.visibility.value = sealedLight
      core.material.uniforms.time.value = time
      coreNodes.material.opacity = sealedLight * (.34 + .10 * response)
    }
  }
}
