import * as T from 'three'

export function formationSparks(root, size) {
  const count=880
  const destinations=new Float32Array(count*3)
  const seeds=new Float32Array(count*3)
  const rng=T.MathUtils.seededRandom
  rng(7289)
  for(let i=0;i<count;i++){
    const axis=Math.floor(rng()*3)
    const offset=i*3
    for(let c=0;c<3;c++){
      destinations[offset+c]=(c===axis ? (rng()>.5?.5:-.5) : rng()-.5)*size
      seeds[offset+c]=rng()
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(destinations,3))
  geometry.setAttribute('seed',new T.BufferAttribute(seeds,3))
  const sparks=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{forming:{value:0},pixels:{value:1}},
    vertexShader:`
      uniform float forming,pixels;
      attribute vec3 seed;
      varying float brightness;
      void main(){
        float angle=seed.x*6.283+(1.-forming)*2.24;
        float distance=.78+seed.y*1.53;
        vec3 begin=vec3(cos(angle)*distance,(seed.z-.48)*2.16,sin(angle)*distance);
        float arrive=smoothstep(.095+seed.z*.20,.46+seed.z*.23,forming);
        vec3 spot=mix(begin,position,arrive);
        spot.y+=sin(angle*2.1)*sin(arrive*3.14159)*.50;
        float impact=exp(-pow((arrive-.79)*3.8,2.));
        float sustain=smoothstep(.035+seed.z*.10,.21+seed.z*.10,forming)
          *(1.-smoothstep(.62+seed.z*.10,.83+seed.z*.11,forming));
        brightness=sustain*(.21+impact*.78)*(.50+.50*seed.y);
        if(seed.x>.87){
          float ripple=smoothstep(.59,.83,forming);
          spot=vec3(cos(angle),-.73+seed.z*.14,sin(angle))*(.73+ripple*1.12+seed.y*.15);
          spot.y=-.71+seed.z*.17;
          brightness+=smoothstep(.57,.64,forming)*(1.-smoothstep(.72,.91,forming))*.72;
        }
        vec4 eye=modelViewMatrix*vec4(spot,1.);
        gl_PointSize=clamp(pixels*(.011+.027*brightness)/max(.25,-eye.z),1.,16.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float brightness;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        float glow=exp(-r*18.)*.28+exp(-r*44.)*.74;
        gl_FragColor=vec4(mix(vec3(.30,.67,.92),vec3(.78,.97,1.),brightness),brightness*glow);
      }`
  }))
  sparks.frustumCulled=false
  sparks.renderOrder=3
  root.add(sparks)
  return (forming,pixels)=>{
    sparks.visible=forming>.027 && forming<.97
    sparks.material.uniforms.forming.value=forming
    sparks.material.uniforms.pixels.value=pixels
  }
}
