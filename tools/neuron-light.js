import * as T from 'three'
import {neuronAngle, neuronFibers, peripheralFibers} from './neuron-form.js'

export function neuronLight(root) {
  const uniforms = {
    time: {value: 0},
    reveal: {value: 0},
    energy: {value: 0},
    cursor: {value: new T.Vector2()}
  }
  const paths = [], along = [], phases = [], weights = [], nodes = [], sizes = []
  const addNode = (point, size) => {
    nodes.push(point.x, point.y, point.z)
    sizes.push(size)
  }
  const fibers = [...neuronFibers(), ...peripheralFibers()]
  for (const [index, {curve, outer}] of fibers.entries()) {
    const segments = 24
    const points = curve.getPoints(segments)
    // Carry the finer branches onto the near side so the beads don't bury them.
    if (!outer) for (const [i, point] of points.entries()) {
      const surface = Math.sin(i / segments * Math.PI * .5)
      point.z += (.09 + .042 * Math.sin(index * 2.4)) * surface
      point.y += .027 * Math.cos(index * 1.9) * surface
    }
    const phase = (index * .618034) % 1
    for (let i = 0; i < segments; i++) {
      for (const end of [i, i + 1]) {
        const {x, y, z} = points[end]
        paths.push(x, y, z)
        along.push(end / segments)
        phases.push(phase)
        weights.push(outer ? 1 : 0)
      }
    }
    if (index % 2 === 0) {
      addNode(points[segments], 1.24 + phase * .83)
      addNode(points[14], .78 + phase * .64)
    }
  }
  addNode(new T.Vector3(0, -.105, .044), 2.1)

  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(paths, 3))
  geometry.setAttribute('along', new T.Float32BufferAttribute(along, 1))
  geometry.setAttribute('phase', new T.Float32BufferAttribute(phases, 1))
  geometry.setAttribute('weight', new T.Float32BufferAttribute(weights, 1))
  const filaments = new T.LineSegments(geometry, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute float along, phase, weight;
      varying float u, rhythm, peripheral;
      varying vec2 worldXY;
      void main() {
        u = along;
        rhythm = phase;
        peripheral = weight;
        worldXY = (modelMatrix * vec4(position, 1.)).xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, reveal, energy;
      uniform vec2 cursor;
      varying float u, rhythm, peripheral;
      varying vec2 worldXY;
      void main() {
        float t = mod(time + rhythm * 6.7, 5.6);
        float wave = exp(-pow((u - (t * .86 - .16)) * 23., 2.));
        float wake = exp(-length(worldXY - cursor) * 9.) * energy;
        float flicker = .60 + .40 * sin(time * 7. - u * 19. + rhythm * 14.);
        float end = smoothstep(0., .14, u) * (1. - smoothstep(.89, 1., u));
        vec3 hue = mix(vec3(.21, .55, .83), vec3(.29, .77, .76), peripheral);
        hue = mix(hue, vec3(.63, .94, 1.), wave);
        gl_FragColor = vec4(hue, reveal * end * (.20 + peripheral * .18 + wave * .89 + wake * flicker * .53));
      }`
  }))

  const nuclei = new T.BufferGeometry()
  nuclei.setAttribute('position', new T.Float32BufferAttribute(nodes, 3))
  nuclei.setAttribute('size', new T.Float32BufferAttribute(sizes, 1))
  const synapses = new T.Points(nuclei, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `
      attribute float size;
      uniform float time;
      varying float flash;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        flash = pow(.5 + .5 * sin(time * 2.4 + position.z * 46. + position.y * 27.), 5.);
        gl_PointSize = clamp(size * (14. + flash * 5.) / max(.7, -eye.z), 2., 21.);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float reveal;
      varying float flash;
      void main() {
        float r = length(gl_PointCoord - .5);
        float core = exp(-r*r*71.);
        float glow = exp(-r*r*16.) * (1. - smoothstep(.38, .5, r));
        gl_FragColor = vec4(mix(vec3(.30, .73, .97), vec3(.79, .95, 1.), core),
          reveal * (core * .85 + glow * (.36 + flash * .36)));
      }`
  }))

  filaments.renderOrder = .5
  synapses.renderOrder = .5
  const detail = new T.Group()
  detail.rotation.y = neuronAngle
  detail.add(filaments, synapses)
  root.add(detail)

  const world = new T.Vector3()
  return (formation, strokes, time, dt, reduced) => {
    detail.visible = formation > .35
    if (!detail.visible) return
    uniforms.reveal.value = T.MathUtils.smoothstep(formation, .35, .96)
    uniforms.time.value = reduced ? 0 : time
    uniforms.energy.value *= Math.exp(-dt * 3.4)
    const stroke = strokes.at(-1)
    if (stroke && !reduced) {
      root.localToWorld(world.set(stroke.x + stroke.dx, stroke.y + stroke.dy, 0))
      uniforms.cursor.value.set(world.x, world.y)
      uniforms.energy.value = Math.max(uniforms.energy.value, .30 + .70 * stroke.strength)
    }
  }
}
