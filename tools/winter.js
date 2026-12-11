import * as T from 'three'
import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js'

export const noise=`
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 p){return .48*noise(p)+.26*noise(p*2.13)+.15*noise(p*4.71)+.08*noise(p*9.3)+.03*noise(p*19.);}
`
export function winter(scene){
 const valley=new T.Group();scene.add(valley)
 const ground=new T.PlaneGeometry(55,55,1,1);ground.rotateX(-Math.PI/2)
 const terrain=new T.Mesh(ground,new T.ShaderMaterial({
  transparent:true,
  uniforms:{opacity:{value:1},energy:{value:0},time:{value:0},pointer:{value:new T.Vector2()}},
  vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:noise+`
   varying vec3 p;
   uniform float opacity,energy,time;
   uniform vec2 pointer;
   void main(){
    vec2 q=p.xz;
    float range=length(q);
    float vanish=1.-smoothstep(1.,5.3,range);
    float scuff=fb(q*vec2(128.,185.));
    float drift=fb(q*vec2(8.,1.8)+vec2(0.,time*.08));
    float polish=exp(-dot(q*vec2(1.28,2.4),q*vec2(1.28,2.4)));
    float streak=exp(-pow((p.x-pointer.x*.37-p.z*.17)*2.9,2.))*exp(-abs(p.z)*.70);
    float rings=pow(max(0.,cos(range*18.-time*1.34-drift*2.4)),31.);
    vec3 base=vec3(.038,.064,.115)+vec3(.05,.09,.134)*drift;
    base+=vec3(.066,.203,.276)*(polish*.49+streak*.33+energy*streak*.38);
    base+=vec3(.14,.28,.37)*rings*polish*(.16+.21*energy);
    base+=vec3(scuff-.5)*.041;
    gl_FragColor=vec4(base,vanish*opacity);
   }`
 }))
 terrain.position.y=-.84
 terrain.renderOrder=-6;valley.add(terrain)
 return {valley,ground:terrain}
}

export function crystalMesh(index,lighting,optics){
 const forms = [
  [.35,.49,.29,.09,-.15], [.42,.39,.34,.15,.20], [.29,.53,.30,.17,-.23],
  [.45,.34,.32,.17,.17], [.34,.44,.37,.13,.14], [.38,.42,.31,.20,-.16], [.39,.36,.39,.15,.28]
 ]
 const [width,height,depth,chips,lean]=forms[index]
 const shellGeo=new T.IcosahedronGeometry(1,2),pos=shellGeo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),r=1+chips*(.63*Math.sin(18*x+13*y+8*z+index*2.7)+.37*Math.cos(36*y-x*17))
  pos.setXYZ(i,x*r*width+lean*y*.32,y*r*height,z*r*depth)
 }
 shellGeo.computeVertexNormals()
 const shell=new T.Mesh(shellGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{fade:{value:1},clarity:{value:1},arrival:{value:1},mist:{value:0},ignition:{value:0},focus:{value:0},innerLight:{value:0},growthStyle:{value:index},split:{value:0},optical:{value:0},backdrop:optics.backdrop,bufferSize:optics.bufferSize,keyDirection:lighting.keyDirection,keyExposure:lighting.keyExposure},
 vertexShader:`
  varying vec3 p,n,v,localView,viewN;
  void main(){
    p=position;
    n=normalize(mat3(modelMatrix)*normal);
    viewN=normalize(normalMatrix*normal);
    vec4 world=modelMatrix*vec4(position,1.);
    v=cameraPosition-world.xyz;
    localView=vec3(dot(v,modelMatrix[0].xyz),dot(v,modelMatrix[1].xyz),dot(v,modelMatrix[2].xyz));
    gl_Position=projectionMatrix*viewMatrix*world;
  }`,
 fragmentShader:noise+`
 varying vec3 p,n,v,localView,viewN;
 uniform float fade,keyExposure,clarity,arrival,mist,ignition,focus,innerLight,growthStyle,split,optical;
 uniform sampler2D backdrop;
 uniform vec2 bufferSize;
 uniform vec3 keyDirection;

 // Integrate light inside the ice along the viewing ray from the visible facet.
 vec2 radiance(vec3 surface,vec3 intoIce){
   float radius=mix(.115,.68,ignition);
   float spread=0., heart=0.;
   for(int i=0;i<9;i++){
     float depth=(float(i)+.5)*.067;
     vec3 samplePoint=surface+intoIce*depth;
     vec3 ellipsoid=samplePoint/vec3(.34,.46,.28);
     float r2=dot(ellipsoid,ellipsoid);
     float inside=1.-smoothstep(.74,1.,r2);
     float texture=fb(samplePoint.xy*30.+samplePoint.z*vec2(12.,-17.));
     spread+=exp(-r2/(radius*radius))*inside*(.42+.94*texture);
     heart+=exp(-r2*30.)*inside;
   }
   return vec2(spread,heart)*.24;
 }
 void main(){
 vec2 q=p.xy+p.z*vec2(.52,.37);
 float strata=fb(q*vec2(106.,20.)+fb(q*17.)*.9);
 float cleaved=fb(vec2(q.x*104.+p.z*14.,q.y*12.)+strata*.61);
 float chips=fb(q*vec2(28.,45.)+p.z*4.);
 float snow=smoothstep(.53,.81,cleaved*.47+strata*.26+chips*.27);
 float f=fb(q*49.),g=fb(q*390.);
 float cleft=abs(fb(q*17.+vec2(f*.43,g*.06))-.50);
 float fracture=(1.-smoothstep(.006,.022,cleft))*smoothstep(.45,.78,g);
 vec3 N=normalize(n+mix(vec3(f-.5,g-.5,0.)*.42,vec3(cleaved-.5,chips-.5,g-.5)*.44,optical));
 float rim=pow(1.-abs(dot(N,normalize(v))),2.);
 float l=dot(N,keyDirection);
 float frost=smoothstep(.52,.83,f*.53+g*.29+strata*.18);
 float detail=snow*(.34+.66*fracture);
 vec3 base=vec3(.22,.31,.41)+l*.17+rim*.32+frost*.34+(g-.5)*.24+fracture*.22;
 vec3 ice=vec3(.20,.30,.40)+l*.14+rim*.33+frost*.25+(g-.5)*.14+detail*.37;
 vec3 col=mix(base,ice,optical);
 float shine=pow(max(0.,dot(reflect(-keyDirection,N),normalize(v))),18.);
 col+=vec3(.79,.91,1.)*shine*mix(.12,.55,focus);
 float edge=clamp(.08+rim*.75+frost*.66+.14*fracture+.24*shine,0.,1.);
 vec3 silhouette=vec3(.24,.30,.40)+rim*.25;
 float surface=length(p)*1.85;
 if(growthStyle==1.)surface=.49-p.x+.19*p.y+.13*sin(p.z*21.);
 if(growthStyle==2.)surface=.52+p.y+.12*sin(p.x*19.);
 if(growthStyle==3.)surface=.57+length(p.xy)*.89-p.z*.62;
 if(growthStyle==4.)surface=.51-p.y+.13*cos(p.z*18.);
 if(growthStyle==5.)surface=.28+abs(p.x)*1.3+.26*abs(p.y);
 if(growthStyle==6.)surface=.49+p.z+.14*sin(p.y*16.-p.x*8.);
 surface+=.14*(f-.5);
 float reveal=1.-smoothstep(arrival*1.22-.16,arrival*1.22+.035,surface);
 float gleam=exp(-pow((surface-arrival*1.22+.051)*14.,2.))*sin(arrival*3.14159265);
 float fog = mist * smoothstep(.04,.81, .44 - p.y*.58 + .16*p.z + .46*fb(q*5.));
 vec3 lit = mix(silhouette,col*keyExposure,clarity)+vec3(.29,.57,.68)*gleam*(.42+focus*.58);
 if(optical>.001){
   vec2 uv=gl_FragCoord.xy/bufferSize;
   vec2 slip=normalize(viewN).xy*(.014+rim*.035)+vec2(cleaved-.5,chips-.5)*(.015+frost*.023);
   vec2 fringe=slip*(.075+.25*rim);
   vec3 through=vec3(
     texture2D(backdrop,clamp(uv+slip+fringe,.002,.998)).r,
     texture2D(backdrop,clamp(uv+slip,.002,.998)).g,
     texture2D(backdrop,clamp(uv+slip-fringe,.002,.998)).b
   );
   float window=(1.-rim*.73)*(1.-snow*.64);
   lit=mix(lit,through*vec3(.89,1.07,1.14)+vec3(.042,.082,.11),optical*window*.68);
 }
 float cut=split*(1.-smoothstep(.001,.014,abs(p.x+.24*p.y-.14*p.z)));
 lit+=vec3(.18,.43,.56)*cut*(.33+.67*strata);
 lit = mix(lit, vec3(.40,.54,.68), fog*.81);
 float surfaceAlpha=fade*mix(.50,edge,clarity)*mix(reveal,1.,step(.999,arrival))*(1.-fog*.65);
 if(innerLight>.001){
   vec2 light=radiance(p,-normalize(localView))*innerLight;
   float collected=light.x*(.88+.42*strata)+light.y*.72;
   float seam=fracture*light.x;
   lit+=vec3(.085,.52,.69)*collected+vec3(.40,.76,.91)*light.y+vec3(.24,.62,.74)*seam;
   surfaceAlpha=min(.94,surfaceAlpha+fade*(.52*collected+.24*light.y));
 }
 gl_FragColor=vec4(lit,max(surfaceAlpha,fade*cut*.62));}`
 }))
 const halves=[-1,1].map(side=>{
   const points=[]
   const a=new T.Vector3(),b=new T.Vector3()
   const cut=v=>side*(v.x+.24*v.y-.14*v.z)
   for(let i=0;i<pos.count;i+=3){
     for(let j=0;j<3;j++){
       a.fromBufferAttribute(pos,i+j)
       b.fromBufferAttribute(pos,i+(j+1)%3)
       const first=cut(a),last=cut(b)
       if(first>=0)points.push(a.clone())
       if(first*last<0)points.push(a.clone().lerp(b,first/(first-last)))
     }
   }
   const material=shell.material.clone()
   material.uniforms.keyDirection=lighting.keyDirection
   material.uniforms.keyExposure=lighting.keyExposure
   const piece=new T.Mesh(new ConvexGeometry(points),material)
   piece.renderOrder=2
   piece.visible=false
   const normal=new T.Vector3(-side,-side*.24,side*.14).normalize()
   const right=new T.Vector3(side*.14,0,side).normalize()
   const up=normal.clone().cross(right).normalize()
   piece.userData.faceRotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,normal)).invert()
   piece.userData.corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>
     right.clone().multiplyScalar(x*depth*.57).addScaledVector(up,y*height*.68).addScaledVector(normal,.002))
   return piece
 })
 return {shell,halves}
}
