import * as T from 'three'

const up = new T.Vector3(0, 1, 0)
const tau = Math.PI * 2

export const neuronAngle = -.70

export function neuronFibers() {
  const fibers = []
  for (const side of [-1, 1]) {
    for (let branch = 0; branch < 14; branch++) {
      const angle = branch * 2.399963
      const lift = Math.cos(angle), depth = Math.sin(angle)
      const start = new T.Vector3(side * .034, -.109, .044)
      const bend = new T.Vector3(side * (.13 + .061 * Math.sin(branch)), -.012 + lift * .095, .02 + depth * .12)
      const fork = new T.Vector3(side * (.27 + .065 * Math.cos(branch)), .032 + lift * .19, depth * .223)
      const tip = new T.Vector3(side * (.34 + .108 * Math.sin(angle * 2)), .042 + lift * .257, depth * .318)
      fibers.push({curve: new T.CatmullRomCurve3([start, bend, fork, tip]), width: .021})
      const offshoot = tip.clone().add(new T.Vector3(side * .025, .080 * depth, -.092 * lift))
      fibers.push({curve: new T.CatmullRomCurve3([fork, fork.clone().lerp(offshoot, .58), offshoot]), width: .013})
    }
  }
  return fibers
}

// Routes are laid out in depth as well as in the three-quarter view.
export function peripheralFibers() {
  const routes = [
    [[-.18,.18,-.04],[-.34,.39,-.20],[-.27,.52,-.27],[-.12,.57,-.37]],
    [[.18,.23,-.11],[.35,.35,-.25],[.27,.49,-.39],[.15,.57,-.43]],
    [[-.32,.08,.03],[-.45,.19,.14],[-.58,.20,.16],[-.67,.13,.12]],
    [[-.36,-.08,-.11],[-.54,-.02,-.08],[-.64,.07,-.12],[-.70,.14,-.17]],
    [[.32,.10,.08],[.51,.17,.18],[.62,.29,.22],[.69,.24,.11]],
    [[.39,-.02,-.06],[.51,.07,-.17],[.63,.15,-.13],[.70,.12,-.10]],
    [[-.22,-.19,.03],[-.32,-.31,.22],[-.50,-.40,.32],[-.53,-.46,.25]],
    [[-.11,-.20,.12],[-.17,-.39,.34],[-.32,-.48,.40],[-.28,-.54,.35]],
    [[.08,-.18,.11],[.14,-.31,.28],[.09,-.44,.47],[.17,-.53,.47]],
    [[.24,-.14,.07],[.30,-.33,.20],[.50,-.36,.34],[.49,-.47,.33]],
    [[.36,-.11,-.17],[.51,-.18,-.28],[.57,-.32,-.28],[.64,-.36,-.24]]
  ]
  return routes.flatMap((points, index) => {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)))
    const fork = curve.getPoint(.57)
    const tip = curve.getPoint(.88).add(new T.Vector3(.047 * Math.cos(index * 2.4),
      .066 * Math.sin(index * 2.4), .055 * Math.cos(index * 3.6)))
    const bend = fork.clone().lerp(tip, .47).add(new T.Vector3(-.025, .016, -.028))
    return [
      {curve, width: .038, outer: true},
      {curve: new T.CatmullRomCurve3([fork, bend, tip]), width: .025, outer: true}
    ]
  })
}

// Sample the folds and deeper fibers separately so the inner beads show through.
export function neuronForm(_shape, count) {
  const random = T.MathUtils.seededRandom
  random(8351)
  const fibers = neuronFibers()
  const peripheral = peripheralFibers()
  const brainCount = Math.round(count * .68)

  const tangent = new T.Vector3()
  const across = new T.Vector3()
  const normal = new T.Vector3()
  function cortex() {
    while (true) {
      const spread = random(), angle = random() * tau
      const side = random() < .5 ? -1 : 1
      const ring = Math.sqrt(1 - spread * spread)
      const y = Math.cos(angle) * ring, z = Math.sin(angle) * ring
      const fold = Math.sin(angle * 7 + spread * 12 + Math.sin(angle * 3 + spread * 8) * 1.5 + side * .66)
      const groove = T.MathUtils.smoothstep(fold, .41, .96)
      if (random() < groove * .80) continue
      const layer = .95 + random() * .065 - groove * .10
      const outward = new T.Vector3(side * spread, y, z)
      const point = new T.Vector3(
        side * (.024 + spread * (.466 + .047 * y - .023 * z) * layer),
        .055 + y * .349 * layer + .036 * z,
        z * (.412 + .040 * y) * layer
      )
      return {point, normal: outward, depth: .025 + groove * .04}
    }
  }

  return Array.from({length: count}, (_, i) => {
    let bead
    if (i < brainCount * .41) {
      bead = cortex()
    } else if (i < brainCount * .82 || i >= brainCount) {
      const outer = i >= brainCount
      const paths = outer ? peripheral : fibers
      const {curve, width} = paths[Math.floor(random() * paths.length)]
      const sample = random()
      const progress = outer ? .12 + .88 * Math.sqrt(sample) : sample
      const point = curve.getPoint(progress)
      curve.getTangent(progress, tangent)
      across.crossVectors(tangent, up).normalize()
      normal.crossVectors(tangent, across).normalize()
      const angle = random() * tau
      const outward = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(normal, Math.sin(angle))
      const radius = outer ? .37 + .91 * Math.sin(progress * 15) ** 2 : 1.2 - .62 * progress
      const depth = width * Math.sqrt(random()) * radius
      point.addScaledVector(outward, depth)
      bead = {point, normal: outward, depth, sizeScale: outer ? .77 + .40 * random() : 1}
    } else {
      const angle = random() * tau, y = random() * 2 - 1
      const ring = Math.sqrt(1 - y * y)
      const outward = new T.Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring)
      const radius = .97 * Math.cbrt(random())
      const point = outward.clone().multiplyScalar(radius).multiply(new T.Vector3(.181, .124, .191))
      point.y += -.084 + .036 * Math.cos(point.x * 13)
      point.z += .026
      bead = {point, normal: outward, depth: radius * .12}
    }
    // Present both hemispheres in the cube's resting three-quarter view.
    bead.point.applyAxisAngle(up, neuronAngle).clampScalar(-.570, .570)
    bead.normal.applyAxisAngle(up, neuronAngle)
    return bead
  })
}
