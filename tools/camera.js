import {Vector3, MathUtils} from 'three'

const worldPoint = (x, y, z) => new Vector3(x, y, z)

export function createCameraTrack(count, aspect) {
  const galleryDistance = MathUtils.clamp(1.82 / aspect, 2.28, 3.76)
  const endDistance = Math.max(3.35, 2.91 / aspect)
  const exteriorDistance = Math.max(4.46, 4.05 / aspect)
  const crystals = Array.from({length: count}, (_, i) =>
    worldPoint(.54 * Math.sin(.86 * i + .85), -.92 - i * .15, -4.9 - 2.8 * i))
  const pedestal = worldPoint(.19, -3.35, crystals.at(-1).z - 5.7)

  const beats = []
  function add(at, eye, target) { beats.push({at, eye, target}) }
  add(0, worldPoint(-.11, exteriorDistance * .33, exteriorDistance), worldPoint(0, -.04, 0))
  add(.21, worldPoint(-.87, .68, exteriorDistance * .76), worldPoint(-.06, .04, -.12))
  add(.37, worldPoint(-.36, .29, 1.03), worldPoint(.02, -.045, -.46))
  add(.48, worldPoint(-.10, .15, .38), worldPoint(.085, -.16, -.79))
  add(.60, worldPoint(.06, -.063, -.22), worldPoint(.23, -.32, -1.65))
  const galleryEye = crystals[0].z + galleryDistance
  const fogEntrance = MathUtils.lerp(-.22, galleryEye, .28)
  add(.72, worldPoint(.185, -.22, fogEntrance), worldPoint(.35, -.67, -3.31))
  add(.86, worldPoint(.37, -.52, MathUtils.lerp(fogEntrance, galleryEye, .56)), crystals[0].clone())
  crystals.forEach((crystal, i) => {
    const gaze = crystal.clone()
    const side = .14 * Math.cos(i * 1.08 + .3)
    add(i + 1, crystal.clone().add(worldPoint(side, .06, galleryDistance)), gaze)
    if (i + 1 < count) {
      const next = crystals[i + 1]
      const arc = i % 2 ? -.54 : .54
      const rise = [.22,-.19,.34,-.21,.29,-.17][i]
      add(i + 1.30, crystal.clone().lerp(next,.28).add(worldPoint(arc,.12+rise,galleryDistance-.15)),
        crystal.clone().lerp(next,.25).add(worldPoint(arc*.23,-rise*.12,0)))
      add(i + 1.68, crystal.clone().lerp(next,.69).add(worldPoint(arc*.69,rise*.42,galleryDistance-.12)),
        crystal.clone().lerp(next,.75))
    }
  })
  const last = crystals.at(-1)
  const approachDepth = last.z + galleryDistance * .66
  const endDepth = pedestal.z + endDistance
  add(count+.22,worldPoint(last.x-.59,last.y+.36,approachDepth),
    worldPoint(last.x-.21,last.y-.12,last.z-1.78))
  add(count+.49,worldPoint(-.73,pedestal.y+2.76,MathUtils.lerp(approachDepth,endDepth,.40)),
    pedestal.clone().add(worldPoint(0,.32,-.42)))
  add(count+.74,worldPoint(-.33,pedestal.y+1.37,MathUtils.lerp(approachDepth,endDepth,.78)),
    pedestal.clone().add(worldPoint(.02,.12,-.24)))
  add(count + 1, pedestal.clone().add(worldPoint(.10, .13, endDistance)),
    pedestal.clone().add(worldPoint(0, -.05, 0)))

  // Match tangents at the same scroll time on both sides of each keyframe.
  function velocities(key) {
    return beats.map((frame, i) => {
      if (i === 0 || i === beats.length - 1) return new Vector3()
      const before = beats[i - 1], after = beats[i + 1]
      const speed = after[key].clone().sub(before[key]).multiplyScalar(.84 / (after.at - before.at))
      // Prevent depth from overshooting when the camera is already easing toward a hold.
      const left = (frame[key].z - before[key].z) / (frame.at - before.at)
      const right = (after[key].z - frame[key].z) / (after.at - frame.at)
      speed.z = left * right <= 0 ? 0 : Math.sign(left) * Math.min(Math.abs(speed.z), 2 * Math.abs(left), 2 * Math.abs(right))
      return speed
    })
  }
  const eyeVelocities = velocities('eye')
  const targetVelocities = velocities('target')
  return {
    crystals, pedestal,
    sample(progress, eye, target) {
      const q = MathUtils.clamp(progress, 0, count + 1)
      const index = beats.findIndex((beat, i) => i > 0 && q <= beat.at) - 1
      const a = beats[index], b = beats[index + 1]
      const length = b.at - a.at
      const t = (q - a.at) / length
      const u = t * t
      const v = u * t
      const from = 2 * v - 3 * u + 1
      const to = 1 - from
      const tangentFrom = (v - 2 * u + t) * length
      const tangentTo = (v - u) * length
      eye.copy(a.eye).multiplyScalar(from).addScaledVector(b.eye, to)
        .addScaledVector(eyeVelocities[index], tangentFrom).addScaledVector(eyeVelocities[index + 1], tangentTo)
      target.copy(a.target).multiplyScalar(from).addScaledVector(b.target, to)
        .addScaledVector(targetVelocities[index], tangentFrom).addScaledVector(targetVelocities[index + 1], tangentTo)
    }
  }
}
