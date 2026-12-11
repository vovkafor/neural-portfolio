import * as T from 'three'
import {noise} from './winter.js'

const ease = T.MathUtils.smoothstep

export function tunnelMist(scene) {
  const mist = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: {density: {value: 0}, travel: {value: 0}, aspect: {value: 1}, drift: {value: 0}},
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = position.xy;
        gl_Position = vec4(screen, 0., 1.);
      }
    `,
    fragmentShader: noise + `
      varying vec2 screen;
      uniform float density, travel, aspect, drift;
      void main() {
        vec2 p = screen * vec2(min(aspect, 1.8), 1.);
        vec2 current = vec2(travel * 1.55 + drift * .035, -travel * .48);
        float folds = fb(p * vec2(2.3, 3.9) + current);
        float billow = fb(p * vec2(1.1, 2.2) - current * .48);
        float banks = smoothstep(.24, .73, .46 * folds + .54 * billow + .17 * length(screen));
        float veil = .16 + .60 * banks;
        vec3 cold = mix(vec3(.25, .37, .53), vec3(.65, .80, .91), billow);
        gl_FragColor = vec4(cold, veil * density);
      }
    `
  }))
  mist.frustumCulled = false
  mist.renderOrder = 5
  scene.add(mist)

  return (progress, aspect, time, galleryEnd) => {
    const arriving = ease(progress, .56, .74)
    const clearing = 1 - ease(progress, .77, 1)
    const interval=progress-Math.floor(progress)
    const pass=progress>=1 && progress<galleryEnd
      ? ease(interval,.18,.46)*(1-ease(interval,.53,.83))*.26 : 0
    const exit=progress-galleryEnd
    const landing=ease(exit,.12,.34)*(1-ease(exit,.48,.75))*.30
    const density=Math.max(arriving*clearing,pass,landing)
    mist.visible = density > .002
    mist.material.uniforms.density.value = density
    mist.material.uniforms.travel.value = progress * 3.1
    mist.material.uniforms.aspect.value = aspect
    mist.material.uniforms.drift.value = time
    return 1 - density
  }
}
