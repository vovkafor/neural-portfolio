// Clip each cortical triangle against the seven Voronoi cells.
// Every cut edge extends to the mirrored underside, forming an independent solid.
export function partition(vertices,indices,seeds){
 const cells=seeds.map(()=>({skin:[],cut:[],depth:0}))
 for(let k=0;k<indices.length;k+=3){
  const tri=[0,1,2].map(j=>vertices[indices[k+j]])
  if(tri.some(p=>p[2]<0))continue
  seeds.forEach(([x,y],i)=>{
   let poly=tri
   for(let j=0;j<seeds.length&&poly.length;j++){
    if(i===j)continue
    const [u,v]=seeds[j],d=p=>(p[0]-(u+x)/2)*(x-u)+(p[1]-(v+y)/2)*(y-v)
    const next=[]
    poly.forEach((a,k)=>{
     const b=poly[(k+1)%poly.length],da=d(a),db=d(b)
     if(da>=0)next.push(a)
     if((da>=0)!=(db>=0))next.push(a.map((n,l)=>n+(b[l]-n)*da/(da-db)))
    })
    poly=next
   }
   const c=cells[i],back=([x,y,z])=>[x,y,-z]
   for(let j=2;j<poly.length;j++){
    const f=[poly[0],poly[j-1],poly[j]]
    c.skin.push(...f,...f.map(back).reverse())
   }
   poly.forEach((a,k)=>{
    const b=poly[(k+1)%poly.length]
    c.depth=Math.max(c.depth,a[2])
    if(seeds.some(([u,v],j)=>j!==i&&[a,b].every(p=>Math.abs((p[0]-(u+x)/2)*(x-u)+(p[1]-(v+y)/2)*(y-v))<1e-8)))
     c.cut.push(a,back(a),b,b,back(a),back(b))
   })
  })
 }
 return cells
}
