import {Vector3} from 'three'

// GitHub's Octocat silhouette, in the 16-unit mark coordinate system.
const octocat = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 4.01 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z'

export function contactForm(key, count) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (key === 'github') {
    ctx.translate(20, 20)
    ctx.scale(9.5, 9.5)
    ctx.fill(new Path2D(octocat))
  } else if (key === 'telegram' || key === 'whatsapp') {
    ctx.translate(20, 20)
    ctx.scale(6.33, 6.33)
    if (key === 'telegram') {
      ctx.fill(new Path2D('M2 10.7 21.1 3.3c.9-.35 1.3.2 1.05 1.28l-3.25 15.3c-.24 1.1-.91 1.36-1.82.84l-5-3.67-2.43 2.32c-.26.27-.49.5-.96.5l.36-5.1 9.24-8.35c.4-.36-.09-.55-.62-.2l-11.4 7.2-4.9-1.51c-1.06-.33-1.08-1.06.63-1.21z'))
    } else {
      ctx.strokeStyle = '#000'
      ctx.lineWidth = 1.9
      ctx.lineJoin = 'round'
      ctx.stroke(new Path2D('M3.82 17.08A9.7 9.7 0 1 1 7.1 20.43L2.8 21.6Z'))
      ctx.fill(new Path2D('M8.43 6.8c.43-.05.71.09.89.5l1.02 2.41c.14.32.03.6-.25.94l-.68.79c.85 1.58 2.11 2.77 3.78 3.5l.85-1.02c.24-.3.53-.38.87-.22l2.42 1.14c.38.18.49.53.38.97-.33 1.23-1.36 1.87-2.55 1.79-2.5-.18-5.1-1.95-6.55-3.53-1.16-1.29-2.03-2.77-2.02-4.27.01-1.24.68-2.77 1.84-3z'))
    }
  } else {
    ctx.font = '900 ' + (key === 'resume' ? '116px' : '157px') + ' Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText({linkedin: 'in', email: 'E', resume: 'CV'}[key], 96, 103, 174)
  }
  const pixels = ctx.getImageData(0, 0, 192, 192).data
  const inside = (x, y) => pixels[4 * (y * 192 + x) + 3] > 128
  const face = [], sides = []
  const stride = 192
  const distances = new Uint16Array(stride * stride)
  const distance = (x,y) => distances[y * stride + x]
  for (let y = 1; y < 191; y++) for (let x = 1; x < 191; x++) {
    if (!inside(x, y)) continue
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) sides.push([x, y])
    distances[y * stride + x] = 500
    face.push([x, y])
  }
  for (const [x, y] of face) {
    const i = y * stride + x
    distances[i] = Math.min(distances[i], 3 + distance(x - 1, y), 3 + distance(x, y - 1),
      4 + distance(x - 1, y - 1), 4 + distance(x + 1, y - 1))
  }
  for (let j = face.length - 1; j >= 0; j--) {
    const [x, y] = face[j], i = y * stride + x
    distances[i] = Math.min(distances[i], 3 + distance(x + 1, y), 3 + distance(x, y + 1),
      4 + distance(x + 1, y + 1), 4 + distance(x - 1, y + 1))
  }
  const top = Math.min(...face.map(p => p[1])), bottom = Math.max(...face.map(p => p[1]))
  const centerY = (top + bottom) / 2
  return Array.from({length: count}, () => {
    const side = Math.random() < .23
    const source = side ? sides : face
    const [x, y] = source[Math.floor(Math.random() * source.length)]
    const z = side ? (Math.random() - .5) * .22 : (Math.random() < .53 ? .11 : -.11)
    const point = new Vector3((x - 95.5 + Math.random() - .5) / 196, (centerY - y + Math.random() - .5) / 207, z)
    const normal = new Vector3(distance(x - 1, y) - distance(x + 1, y),
      distance(x, y + 1) - distance(x, y - 1), 0).normalize()
    return {point, normal, depth: distance(x, y) / 3}
  })
}
