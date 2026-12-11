// Map an interactive HTML layer onto a quadrilateral on the crystal's cut face.
export function placeFacet(element, points, progress) {
  const [a,b,c,d]=points
  const dx=b.x-c.x, dy=b.y-c.y
  const ex=d.x-c.x, ey=d.y-c.y
  const sx=a.x-b.x+c.x-d.x, sy=a.y-b.y+c.y-d.y
  const determinant=dx*ey-ex*dy
  if(Math.abs(determinant)<.0001)return
  const g=(sx*ey-ex*sy)/determinant
  const h=(dx*sy-sx*dy)/determinant
  const width=300,height=innerWidth/innerHeight<.78 ? 315 : 390
  element.style.transform='matrix3d('+[
    (b.x-a.x+g*b.x)/width,(b.y-a.y+g*b.y)/width,0,g/width,
    (d.x-a.x+h*d.x)/height,(d.y-a.y+h*d.y)/height,0,h/height,
    0,0,1,0,a.x,a.y,0,1
  ].join(',')+')'
  element.style.opacity=progress
}
