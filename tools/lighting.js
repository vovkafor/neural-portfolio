import * as T from 'three'

const ease = T.MathUtils.smoothstep

export function createLighting(scene, sun, fill, ambient) {
  const beam = new T.Mesh(new T.PlaneGeometry(3.8, 3.8), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { strength: {value: 0} },
    vertexShader: `
      varying vec2 uv0;
      void main() {
        uv0 = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 uv0;
      uniform float strength;
      void main() {
        vec2 p = mat2(.89, -.46, .46, .89) * uv0;
        float r = dot(p * vec2(1., 1.38), p * vec2(1., 1.38));
        float glow = exp(-r * 4.) * (1. - smoothstep(.42, .93, r));
        gl_FragColor = vec4(.64, .78, 1., glow * strength);
      }`
  }))
  scene.add(beam, sun.target, fill.target)
  beam.renderOrder = 3
  const keyDirection = {value: new T.Vector3(.84, .61, -.38).normalize()}
  const keyExposure = {value: 1}
  const iceDirection = new T.Vector3()
  const flash = new T.Color('#d4e8ff')

  return {
    keyDirection, keyExposure,
    update({entry, exit, camera, gaze, reduced}) {
      const passage = ease(entry, .27, .48) * (1 - ease(entry, .58, .87))
      const chamber = ease(exit, .27, .94)
      const gallery = entry * (1 - chamber)
      keyDirection.value.set(.85 - gallery * .50 - chamber * .75, .64 + chamber * .48, -.36 + gallery * .60 + chamber * .26).normalize()
      keyExposure.value = 1 + passage * .32 + chamber * .34
      const target = sun.target.position.copy(gaze)
      sun.position.copy(target).addScaledVector(keyDirection.value, 5)
      sun.intensity = 2.10 + passage * 1.45 + chamber * 1.25
      sun.color.set('#f3f6ff').lerp(flash, passage + chamber * .28)
      fill.target.position.copy(target)
      fill.position.copy(target).add(iceDirection.set(-2.4, .55, 2.6))
      fill.intensity = .55 + gallery * .16 - chamber * .16
      ambient.intensity = 1.20 - gallery * .10 - chamber * .69

      beam.visible = !reduced && (passage > .005 || chamber > .005)
      if (beam.visible) {
        // Behind the model in the valley, above and behind the sculpture in the chamber.
        if (chamber > .005) beam.position.copy(gaze).add(iceDirection.set(.56, .62, -.74))
        else beam.position.set(.09, .16, -1.10)
        beam.quaternion.copy(camera.quaternion)
        beam.material.uniforms.strength.value = passage * .34 + chamber * .20
      }
      return passage
    }
  }
}
