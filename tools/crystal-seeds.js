import * as T from 'three'

export function crystalSeeds(scene,count) {
  const samples=18
  const geometry=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(count*samples*3),3)
  const strengths=new T.BufferAttribute(new Float32Array(count*samples),1)
  geometry.setAttribute('position',points)
  geometry.setAttribute('strength',strengths)
  const trails=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{pixels:{value:1}},
    vertexShader:`
      attribute float strength; uniform float pixels; varying float energy;
      void main(){
        energy=strength;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(pixels*(.010+energy*.056)/max(.15,-eye.z),1.,22.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float energy;
      void main(){
        if(energy<.003)discard;
        vec2 p=gl_PointCoord-.5;
        float blur=exp(-dot(p,p)*19.)*.30+exp(-dot(p,p)*58.)*.75;
        gl_FragColor=vec4(mix(vec3(.27,.65,.85),vec3(.82,1.,1.),energy),energy*blur);
      }`
  }))
  trails.frustumCulled=false
  trails.renderOrder=6
  scene.add(trails)
  const point=new T.Vector3()
  const flight=new T.Vector3()
  const launch=new T.Vector3()
  function sample(from,to,arc,t,out) {
    out.lerpVectors(from,to,t)
    const curl=Math.sin(Math.PI*t)*(1-t*.40)
    out.x+=arc[0]*curl
    out.y+=arc[1]*curl
    out.z+=arc[2]*curl
  }
  return {
    begin(chapter,pixels){
      trails.visible=chapter>.41 && chapter<1.12
      trails.material.uniforms.pixels.value=pixels
      if(trails.visible)strengths.array.fill(0)
    },
    update(i,chapter,origin,destination,arc,intensity){
      const start=.425+i*.023
      const finish=.855+i*.031
      const progress=T.MathUtils.smootherstep(chapter,start,finish)
      if(trails.visible && progress>0 && progress<1){
        launch.copy(origin)
        flight.copy(destination)
        for(let j=0;j<samples;j++){
          const lag=j*.013
          if(progress<=lag)break
          sample(launch,flight,arc,progress-lag,point)
          const index=i*samples+j
          points.setXYZ(index,point.x,point.y,point.z)
          strengths.setX(index,(1-j/samples)*intensity*(j===0?1:.64))
        }
      }
      sample(origin,destination,arc,progress,destination)
      return progress
    },
    end(){
      if(trails.visible)points.needsUpdate=strengths.needsUpdate=true
    }
  }
}
