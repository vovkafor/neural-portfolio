import {Vector3} from 'three'
import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js'

// Voronoi cells share the same fracture planes, so the pieces fit when closed.
export function iceFracture(size) {
  const sites = [
    [-.42, .24, .40], [.31, .40, .28], [.41, -.31, .38],
    [-.38, -.38, .15], [-.25, .37, -.38], [.29, .23, -.43],
    [.15, -.44, -.38], [-.43, -.10, -.37], [.01, -.06, -.04]
  ].map(coordinates => new Vector3(...coordinates))
  const bounds = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
    .map(axis => ({normal:new Vector3(...axis),offset:size/2}))
  const bc=new Vector3(), ca=new Vector3(), ab=new Vector3()
  return sites.map((site,index) => {
    const planes=[...bounds]
    for(const other of sites){
      if(other===site)continue
      const normal=other.clone().sub(site).normalize()
      const offset=normal.dot(other.clone().lerp(site,.5))
      planes.push({normal,offset})
    }
    const vertices=[]
    for(let i=0;i<planes.length-2;i++){
      const a=planes[i]
      for(let j=i+1;j<planes.length-1;j++){
        const b=planes[j]
        for(let k=j+1;k<planes.length;k++){
          const c=planes[k]
          bc.crossVectors(b.normal,c.normal)
          const determinant=a.normal.dot(bc)
          if(Math.abs(determinant)<1e-8)continue
          ca.crossVectors(c.normal,a.normal)
          ab.crossVectors(a.normal,b.normal)
          const vertex=bc.clone().multiplyScalar(a.offset).addScaledVector(ca,b.offset)
            .addScaledVector(ab,c.offset).divideScalar(determinant)
          if(planes.every(plane=>plane.normal.dot(vertex)<=plane.offset+1e-7)
            && vertices.every(point=>point.distanceToSquared(vertex)>1e-12))vertices.push(vertex)
        }
      }
    }
    const center=new Vector3()
    vertices.forEach(vertex=>center.add(vertex))
    center.divideScalar(vertices.length)
    const geometry=new ConvexGeometry(vertices.map(vertex=>vertex.sub(center)))
    const direction=center.clone().normalize()
    if(index===sites.length-1)direction.set(-.68,.28,-.30).normalize()
    const spin=new Vector3(Math.sin(index*2.4),Math.cos(index*3.1),Math.sin(index*4.2+1))
    return {geometry,center,direction,spin}
  })
}
