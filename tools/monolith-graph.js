import * as T from 'three'

// Match the project order in skills.js so every selectable core has one destination.
const clusterPositions = [
  [-.15,-.30,.29], [.31,.07,.25], [-.37,.05,.06], [-.06,.34,.30],
  [.36,-.28,-.12], [-.24,.29,-.30], [-.29,-.16,-.34]
]
const colors = [0x93eaff,0x57ddf4,0xb5ebff,0xa4f3ee,0xa2c9ff,0xcbd4ff,0x91d9ff]
const modes = ['chain','radial','bands','grid','radial','grid','chain']
const NODE_COUNT = 32

export function monolithGraph(root) {
  const {smoothstep, seededRandom} = T.MathUtils
  seededRandom(420)
  const centers = clusterPositions.map(x => new T.Vector3(...x))
  const nodes = centers.flatMap((center, group) => Array.from({length: NODE_COUNT}, (_, slot) => {
    const angle = slot * 2.39996
    const elevation = 1 - 2 * (slot + .5) / NODE_COUNT
    const latitude = Math.sqrt(1 - elevation * elevation)
    const radius = .061 + seededRandom() * .156
    const home = center.clone().add(new T.Vector3(Math.cos(angle) * latitude, elevation, Math.sin(angle) * latitude).multiplyScalar(radius))
    const phase = slot / (NODE_COUNT - 1)
    const mode=modes[group]
    const layouts={
      chain:new T.Vector3((phase-.5)*.35,Math.sin(phase*6.28)*.067,Math.cos(phase*6.28)*.085),
      radial:new T.Vector3(Math.cos(angle)*radius,elevation*.16,Math.sin(angle)*radius),
      grid:new T.Vector3((slot%8-3.5)*.044,(Math.floor(slot/8)-1.5)*.068,(slot%2)*.042),
      bands:new T.Vector3((slot%8-3.5)*.055,(Math.floor(slot/8)-1.5)*.072,Math.sin(angle)*.057)
    }
    return {group,slot,home,layout:layouts[mode].add(center),position:home.clone(),emphasis:0}
  }))
  const nearest = new Set()
  // Normalized local directions are the graph's vectors. Dot product is cosine similarity.
  const vectors = nodes.map(n => n.home.clone().sub(centers[n.group]).normalize())
  const edges = []
  const seen = new Set()
  nodes.forEach((node, i) => {
    const first = node.group * NODE_COUNT
    const ranked = Array.from({length: NODE_COUNT}, (_, j) => first + j)
      .filter(j => j !== i).sort((a, b) => vectors[i].dot(vectors[b]) - vectors[i].dot(vectors[a]))
    for (const j of ranked.slice(0, 4)) {
      const key = Math.min(i,j) * nodes.length + Math.max(i,j)
      if (!seen.has(key)) edges.push({a: i, b: j, similarity: vectors[i].dot(vectors[j])})
      seen.add(key)
    }
  })
  const neighbors=nodes.map(()=>[])
  edges.forEach(({a,b,similarity})=>{
    const delay=.048 + .12*(1-similarity)
    neighbors[a].push([b,delay])
    neighbors[b].push([a,delay])
  })
  const arrivals=new Float32Array(nodes.length)
  arrivals.fill(Infinity)
  let query=-1
  let source=-1
  let age=0

  function spread(seed){
    arrivals.fill(Infinity)
    const remaining=new Set()
    const first=nodes[seed].group*NODE_COUNT
    for(let i=first;i<first+NODE_COUNT;i++)remaining.add(i)
    arrivals[seed]=0
    while(remaining.size){
      let at=-1, earliest=Infinity
      for(const i of remaining){
        if(arrivals[i]<earliest){at=i;earliest=arrivals[i]}
      }
      if(at<0)break
      remaining.delete(at)
      for(const [next,delay] of neighbors[at])arrivals[next]=Math.min(arrivals[next],earliest+delay)
    }
  }

  const baseCount = edges.length
  const position = new T.BufferAttribute(new Float32Array((nodes.length + centers.length) * 3), 3)
  const glow = new T.BufferAttribute(new Float32Array(nodes.length + centers.length), 1)
  const tint = new T.BufferAttribute(new Float32Array((nodes.length + centers.length) * 3), 3)
  const pointGeo = new T.BufferGeometry()
  pointGeo.setAttribute('position', position)
  pointGeo.setAttribute('glow', glow)
  pointGeo.setAttribute('tint', tint)
  nodes.forEach((n, i) => {
    const c = new T.Color(colors[n.group])
    tint.setXYZ(i, c.r, c.g, c.b)
  })
  centers.forEach((center,i)=>{
    const at=nodes.length+i
    position.setXYZ(at,center.x,center.y,center.z)
    tint.setXYZ(at,.75,.99,1)
  })
  const points = new T.Points(pointGeo, new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{scale:{value:1000}, fade:{value:1}},
    vertexShader:`
      attribute vec3 tint; attribute float glow;
      uniform float scale; varying vec3 color; varying float power;
      void main(){
        color=tint;power=glow;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float core=smoothstep(1.45,2.45,glow);
        gl_PointSize=clamp(scale*(.039+.019*glow+.108*core)/max(.16,-eye.z),2.,30.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float fade; varying vec3 color; varying float power;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float light=exp(-r*r*4.)*(.30+.29*smoothstep(1.45,2.45,power))+exp(-r*r*16.)*.87;
        gl_FragColor=vec4(mix(color,vec3(.89,1.,1.),min(.91,.35+power*.18)),
          light*(.91+power*.58)*fade*(1.-smoothstep(.77,1.,r)));
      }`
  }))
  points.frustumCulled = false
  points.renderOrder = -2

  // Four subdivisions let a light pulse travel along an edge instead of lighting it all at once.
  const segments = 4
  const capacity = (baseCount + centers.length*(NODE_COUNT*2 + 10)) * segments * 2
  const linePosition = new T.BufferAttribute(new Float32Array(capacity * 3), 3)
  const linePower = new T.BufferAttribute(new Float32Array(capacity), 1)
  const lineGeo = new T.BufferGeometry()
  lineGeo.setAttribute('position', linePosition)
  lineGeo.setAttribute('power', linePower)
  const wires = new T.LineSegments(lineGeo, new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{fade:{value:1}},
    vertexShader:`attribute float power;varying float light;void main(){
      light=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`uniform float fade;varying float light;void main(){
      gl_FragColor=vec4(mix(vec3(.20,.66,.85),vec3(.61,.95,1.),light),light*fade);
    }`
  }))
  wires.frustumCulled = false
  wires.renderOrder = -3
  root.add(wires,points)

  function scan(ray) {
    const ranked = nodes.map((n,i) => [i, ray.distanceSqToPoint(n.position)])
      .sort((a,b) => a[1]-b[1])
    nearest.clear()
    ranked.slice(0,8).forEach(([i]) => nearest.add(i))
    query=ranked[0][0]
    return nodes[query].group
  }

  const point = new T.Vector3()
  const activity = centers.map(()=>0)
  const woke = centers.map(()=>1)
  return {
    centers, scan, clear(){
      nearest.clear()
      query=-1
    },
    update(active, dt, time, fade, pixels, intro) {
      points.visible = wires.visible = fade > .003
      if (!points.visible) return
      points.material.uniforms.fade.value = wires.material.uniforms.fade.value = fade
      points.material.uniforms.scale.value = pixels
      const damping = 1-Math.exp(-dt*7)
      activity.forEach((value,i) => {activity[i] += ((active===i ? 1 : 0)-value)*damping})
      woke.forEach((_,i)=>{woke[i]=smoothstep(intro,.56+i*.030,.75+i*.030)})
      age+=dt
      if(query>=0 && (source<0 || (query!==source && age>.15) || age>1.03)){
        source=query
        age=0
        spread(source)
      }
      if(query<0 && age>1.03)source=-1
      const wave=distance=>{
        if(!Number.isFinite(distance)||source<0)return 0
        return Math.exp(-((age - distance) * (age - distance))*650)
      }
      nodes.forEach((n, i) => {
        const phase = n.slot/NODE_COUNT
        n.position.copy(n.home).lerp(n.layout,activity[n.group])
        n.position.y += Math.sin(time*1.12+i*.72)*.019*(1-activity[n.group])
        const mode=modes[n.group]
        const crest=mode==='chain' ? phase*10-time*5.8
          : mode==='radial' ? n.position.distanceTo(centers[n.group])*29-time*5.2
          : (mode==='grid' ? n.position.y : n.position.x)*22-time*3.7
        const pulse=Math.pow(.5+.5*Math.cos(crest),8)
        n.position.lerp(centers[n.group],(1-woke[n.group])*.82)
        n.emphasis += ((nearest.has(i)?1:0)-n.emphasis)*damping
        position.setXYZ(i,n.position.x,n.position.y,n.position.z)
        glow.setX(i,woke[n.group]*(.29+.25*Math.sin(time*1.4+i*3)**2+.45*n.emphasis+pulse*activity[n.group]+1.36*wave(arrivals[i])))
      })
      centers.forEach((_,i)=>glow.setX(nodes.length+i,woke[i]*(2.07+activity[i]*.69)))
      let cursor = 0
      function edge(a,b,strength,phase,from=Infinity,to=Infinity) {
        for (let j=0;j<segments;j++) {
          for (let k=0;k<2;k++) {
            const t=(j+k)/segments
            point.copy(a).lerp(b,t)
            point.z+=Math.sin(t*Math.PI)*Math.sin(phase)*a.distanceTo(b)*.16
            linePosition.setXYZ(cursor,point.x,point.y,point.z)
            const impulse = Math.pow(.5+.5*Math.cos(t*5.7-time*5+phase),9)
            const signal=Number.isFinite(from+to) ? wave(T.MathUtils.lerp(from,to,t)) : 0
            linePower.setX(cursor++,Math.min(1,strength*(.57+.43*impulse)+.89*signal))
          }
        }
      }
      edges.forEach(({a,b,similarity}) => {
        const left=nodes[a],right=nodes[b]
        const resonance=smoothstep(similarity,.4,1)
        const focus=Math.sqrt(left.emphasis*right.emphasis)
        edge(left.position,right.position,(.15+resonance*.18+focus*.30)*(1-activity[left.group]*.57)*woke[left.group],a*.49,arrivals[a],arrivals[b])
      })
      for(let i=0;i<centers.length;i++){
        edge(centers[i],centers[(i+1)%centers.length],.23*Math.min(woke[i],woke[(i+1)%centers.length]),i)
        for(let j=0;j<NODE_COUNT;j+=4)edge(centers[i],nodes[i*NODE_COUNT+j].position,.24*(1-activity[i])*woke[i],j)
        if(activity[i]<.01)continue
        const offset=i*NODE_COUNT
        for(let j=0;j<NODE_COUNT;j++){
          const n=nodes[offset+j]
          if(modes[i]==='chain' && j>0)edge(nodes[offset+j-1].position,n.position,.59*activity[i],-j*.62)
          if(modes[i]==='radial')edge(centers[i],n.position,.42*activity[i],j*.24)
          if((modes[i]==='grid'||modes[i]==='bands') && j%8>0)edge(nodes[offset+j-1].position,n.position,.37*activity[i],n.position.y*13)
          if(modes[i]==='grid' && j>=8)edge(nodes[offset+j-8].position,n.position,.36*activity[i],n.position.y*13)
        }
      }
      lineGeo.setDrawRange(0,cursor)
      for(const buffer of [position,glow,linePosition,linePower])buffer.needsUpdate=true
    }
  }
}
