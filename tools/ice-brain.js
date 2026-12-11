import * as T from 'three'
import {MeshoptDecoder} from 'meshoptimizer'
import {partition} from './regions.mjs'
import {noise} from './winter.js'

async function cortexData() {
  const [raw] = await Promise.all([
    fetch('assets/cortex.mesh').then(response => {
      if (!response.ok) throw new Error('Brain geometry could not be loaded')
      return response.arrayBuffer()
    }),
    MeshoptDecoder.ready
  ])
  const [count, indexCount, size] = new Uint32Array(raw, 0, 3)
  const packed = new Uint16Array(count * 4)
  const indices = new Uint32Array(indexCount)
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(packed.buffer), count, 8, new Uint8Array(raw, 12, size))
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), indexCount, 4, new Uint8Array(raw, 12 + size))
  const points = Array.from({length: count}, (_, i) => [
    packed[i * 4] / 65535 - .5,
    (.5 - packed[i * 4 + 1] / 65535) * .75,
    (packed[i * 4 + 2] - 32768) / 65535
  ])
  const shoulders = points.map(p => Math.abs(p[2]) < .029)
  const neighbors = points.map(() => new Set())
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = [indices[i],indices[i+1],indices[i+2]]
    for (const a of triangle) if (shoulders[a]) for (const b of triangle) if (a !== b) neighbors[a].add(b)
  }
  // Remove the stepped profile inherited from the low resolution silhouette.
  for (let pass = 0; pass < 3; pass++) {
    const ring = points.map((p,i) => {
      if (!neighbors[i].size) return p
      let x=0,y=0
      for (const j of neighbors[i]) { x+=points[j][0]; y+=points[j][1] }
      return [T.MathUtils.lerp(p[0],x/neighbors[i].size,.46),
        T.MathUtils.lerp(p[1],y/neighbors[i].size,.46),p[2]]
    })
    for (let i=0;i<points.length;i++) points[i]=ring[i]
  }
  for (const p of points) {
    const [x, y, z] = p
    const shoulder = T.MathUtils.smoothstep(Math.abs(z), .009, .155)
    // Flow the surface ridges around the frontal and occipital curves.
    const fold = x * 62 + y * 32 + 4.3 * Math.sin(y * 18 + Math.sin(x * 12) * 1.74) +
      4.2 * Math.cos(x * 13 - y * 15) + 1.18 * Math.sin(y * 38 + x * 23)
    const gyri = (.5 + .5 * Math.cos(fold)) ** .63
    const secondary = Math.cos(x * 87 - y * 59 + 2.9 * Math.sin(15 * x + y * 6))
    const rear = T.MathUtils.smoothstep(x, .02, .39)
    const width = 1.46 + rear * .16
    p[2] = z * width + Math.sign(z) * shoulder * (.095 * (gyri - .38) + .009 * secondary)
  }
  return {points, indices}
}

// Split by skill, keeping a continuous surface until the lobes start to move.
function iceSurface(lighting, optics, interaction, cut, focus) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {keyDirection: lighting.keyDirection, keyExposure: lighting.keyExposure,
      cut: {value: Number(cut)}, focus,
      time: interaction.time, hitPoint: interaction.point, touched: interaction.touched,
      backdrop: optics.backdrop, sceneProjection: optics.projection, bufferSize: optics.bufferSize},
    vertexShader: `
      varying vec3 modelPoint, worldNormal, viewDirection, eyePoint, eyeNormal;
      void main() {
        modelPoint = position;
        vec4 world = modelMatrix * vec4(position, 1.);
        worldNormal = normalize(mat3(modelMatrix) * normal);
        viewDirection = cameraPosition - world.xyz;
        eyePoint = (viewMatrix * world).xyz;
        eyeNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * vec4(eyePoint,1.);
      }
    `,
    fragmentShader: noise + `
      uniform sampler2D backdrop;
      uniform vec3 hitPoint;
      uniform float time,touched;
      uniform mat4 sceneProjection;
      uniform vec2 bufferSize;
      uniform vec3 keyDirection;
      uniform float keyExposure, cut, focus;
      varying vec3 modelPoint, worldNormal, viewDirection, eyePoint, eyeNormal;
      void main() {
        vec3 n = normalize(worldNormal), view = normalize(viewDirection);
        float rim = pow(1. - abs(dot(n,view)), 3.1);

        vec2 q = modelPoint.xy + modelPoint.z * vec2(.62,-.83);
        float micro = fb(q * 300.);
        float veins = abs(fb(q * 20. + .24 * fb(q * 79.)) - .5);
        float fracture = (1. - smoothstep(.006,.025,veins)) * smoothstep(.39,.73,micro);
        float diffuse = max(0., dot(n,keyDirection));
        float highlight = pow(max(0., dot(reflect(-keyDirection,n),view)), 18.);
        vec3 a = vec3(-.28,.84,.46), b = vec3(.82,.20,.52);
        float upper = pow(max(0.,dot(reflect(-a,n),view)),13.);
        float side = pow(max(0.,dot(reflect(-b,n),view)),34.);
        float channel = pow(max(0.,cos(49.*q.x+22.*q.y+3.4*sin(15.*q.y))),18.);
        float veinsLight = fracture * (.24+.23*channel);
        vec3 body = vec3(.029,.076,.108)+vec3(.085,.18,.23)*diffuse;
        vec3 ice = body + vec3(.10,.34,.46)*(rim*.48+veinsLight*.17+channel*.06);
        if (cut > .5) {
          float layers = fb(q * vec2(93.,27.) + fb(q * 8.) * 2.);
          ice = mix(ice,vec3(.10,.21,.31)+vec3(.23,.41,.50)*layers,.77);
        }
        ice += vec3(.48,.89,.99)*(upper*.32+highlight*.19);
        ice += vec3(.71,.50,.87)*(side*.21+rim*.09);
        float age=max(0.,time-touched);
        float d=length((modelPoint-hitPoint)*vec3(1.,1.15,.68));
        float wave=exp(-pow((d-age*.73)*24.,2.))*exp(-age*2.65);
        float ion=exp(-d*d*86.)*exp(-age*3.63);
        ice+=vec3(.41,.92,1.)*(wave*(.41+.75*fracture+.58*channel)+ion*.64);
        ice += vec3(.11,.32,.49)*focus*(.10+.18*rim);
        // Project the bent ray back into the background pass; channel offsets
        // keep dispersion narrow enough to read as ice rather than a rainbow.
        vec3 incident = normalize(eyePoint);
        vec3 lensNormal = normalize(eyeNormal + vec3(.12*(micro-.5),.10*(veins-.2),0.));
        lensNormal = faceforward(lensNormal,incident,lensNormal);
        vec3 bent = refract(incident,lensNormal,1./1.31);
        float depth = .13 + .54*abs(modelPoint.z);
        vec4 bentClip = sceneProjection * vec4(eyePoint+bent*depth,1.);
        vec2 direct = gl_FragCoord.xy / bufferSize;
        vec2 bentUV = .5 + .5*bentClip.xy/max(.025,bentClip.w);
        vec2 displacement = clamp(bentUV-direct,vec2(-.082),vec2(.082));
        vec2 at = clamp(direct+displacement,.006,.994);
        vec2 spread = displacement*.025 + n.xy*.00021;
        vec3 throughIce = vec3(texture2D(backdrop,clamp(at+spread,.006,.994)).r,
          texture2D(backdrop,at).g,texture2D(backdrop,clamp(at-spread,.006,.994)).b);
        vec3 caustic = texture2D(backdrop,clamp(direct+displacement*.22,.006,.994)).rgb;
        throughIce = mix(throughIce,caustic,cut > .5 ? .24 : .43);
        float luminance = dot(throughIce,vec3(.23,.66,.11));
        float glow = smoothstep(.22,.84,luminance);
        float clear = cut > .5 ? .68 : .83 - .06*diffuse;
        clear *= 1. - .68*rim;
        vec3 transmission = throughIce*vec3(.77,.94,1.12);
        transmission += max(vec3(0.),caustic-transmission)*.11;
        transmission += throughIce * glow * .28;
        ice = mix(ice,transmission,clear);
        ice += vec3(.12,.36,.44)*wave*.30;
        ice += vec3(.50,.78,.90) * (.25*rim + .08*highlight);
        gl_FragColor = vec4(ice * min(keyExposure,1.23),1.);
      }
    `
  })
}

function surfaceGeometry(vertices) {
  const positions = [], indices = [], seen = new Map()
  for (const point of vertices) {
    const key = point.map(value => Math.round(value * 1e5)).join(',')
    if (!seen.has(key)) {
      seen.set(key, positions.length / 3)
      positions.push(...point)
    }
    indices.push(seen.get(key))
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export async function iceBrain(root, seeds, lighting, optics) {
  const {points, indices} = await cortexData()
  const interaction = {time: {value:0}, point:{value:new T.Vector3()}, touched:{value:-10}}
  const pieces = partition(points, indices, seeds)
  const interacted = []
  const lobes = pieces.map(({skin, cut}, i) => {
    const pivot = new T.Group()
    const origin = new T.Vector3(...seeds[i], 0)
    const focus = {value: 0}
    const local = new T.Group();pivot.add(local)
    for (const [vertices, isCut] of [[skin, false], [cut, true]]) {
      const mesh = new T.Mesh(surfaceGeometry(vertices), iceSurface(lighting, optics, interaction, isCut, focus))
      mesh.position.copy(origin).negate()
      mesh.userData.id = i
      mesh.userData.cut = isCut
      local.add(mesh)
      interacted.push(mesh)
    }
    root.add(pivot)
    return {pivot, local, origin, focus}
  })
  const ease = T.MathUtils.smoothstep
  const direction = new T.Vector3()
  return {
    objects: interacted,
    backdropVisible(visible) {
      for (const {local} of lobes) local.visible = visible
    },
    excite(hit, time) {
      if (time - interaction.touched.value < .105) return
      interaction.point.value.copy(hit.point)
      hit.object.worldToLocal(interaction.point.value)
      interaction.touched.value = time
    },
    animate(progress, pulse, hovered, time) {
      interaction.time.value = time
      const disappear = ease(progress, .79, .995)
      lobes.forEach(({pivot, origin, focus}, i) => {
        const open = ease(progress, .17 + i % 3 * .051, .56 + i % 3 * .04)
        const breathing = pulse * .012 * ease(progress,.033,.19)
        direction.copy(origin).normalize()
        if (origin.lengthSq() < .018) direction.set(i % 2 ? .52 : -.42, -.8, 0).normalize()
        pivot.position.copy(origin).addScaledVector(direction, open * (.344 + .036 * (i % 3)) + breathing)
        pivot.position.z = -.075 * open + .145 * open * Math.sin(i * 2.12)
        pivot.rotation.set(direction.y * open * .35, direction.x * open * .42, open * .27 * Math.sin(i * 5))
        pivot.visible = disappear < .999
        for (const mesh of pivot.children[0].children) if (mesh.userData.cut) mesh.visible = open > .008
        pivot.scale.setScalar(1 - disappear)
        focus.value += (Number(i === hovered) - focus.value) * .12
      })
    }
  }
}
