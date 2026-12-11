import * as T from 'three'
import {noise} from './winter.js'

export function layeredSky(scene) {
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      travel: {value:0}, aspect: {value:1}, interior: {value:0}, chamber: {value:0},
      hitAge:{value:10}, hitScreen:{value:new T.Vector2()},
      time: {value:0}, pointer: {value:new T.Vector2()}, energy: {value:0}
    },
    vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,1.,1.);}`,
    fragmentShader: noise + `
      varying vec2 p;
      uniform float travel,aspect,interior,chamber,time,energy;
      uniform vec2 pointer,hitScreen;
      uniform float hitAge;

      float curtain(vec2 q,float y,float span) {
        float fold=.13*sin(q.x*2.35+q.y*2.+time*.23)+.048*sin(q.x*7.1-time*.30);
        float d=(q.y-y-fold)/span;
        float filaments=fb(vec2(q.x*5.0+q.y*1.4,q.y*15.5)-vec2(time*.095,0.));
        return exp(-d*d) * (.21+.79*filaments);
      }
      void main(){
        vec2 q=p*vec2(min(aspect,2.),1.);
        vec2 drift=vec2(travel*.12,-travel*.04);
        float distant=fb(q*vec2(1.2,2.8)+drift*2.7);
        float clouds=fb(q*vec2(2.4,1.25)+drift+vec2(distant*.67,0.));
        float ribbons=fb(q*vec2(1.6,5.2)+vec2(drift.x,clouds*1.9));
        float edge=clamp(dot(p,p)*.26,0.,.54);
        float source=exp(-dot((q-vec2(.71,.47))*vec2(.72,1.1),(q-vec2(.71,.47))*vec2(.72,1.1)));

        vec2 sourcePoint=hitScreen*vec2(min(aspect,2.),1.);
        vec2 radial=q-sourcePoint;
        float wave=exp(-pow((length(radial)-hitAge*1.44)*7.,2.))*exp(-hitAge*1.58);
        vec2 pressure=radial/max(length(radial),.05)*wave*.117;
        float endTurn = chamber*chamber*.42;
        mat2 roll=mat2(cos(endTurn),-sin(endTurn),sin(endTurn),cos(endTurn));
        vec2 space=roll*q;
        vec2 deep=space+pointer*.12+vec2(.29*interior,-.41*interior)+drift*.75-pressure;
        vec2 near=space-pointer*.23+vec2(-.8*interior,.31*interior)-drift*.54+pressure*.81;
        float soft=fb(deep*vec2(1.6,2.8)+time*.036);
        float first=curtain(deep+vec2(.29,0.),.33,.22);
        float second=curtain(near+vec2(-.37,0.),-.26,.17);
        float third=curtain(vec2(near.x*.83,near.y-near.x*.33),.50,.083);
        float right=exp(-dot(deep-vec2(.78,.18),deep-vec2(.78,.18))*.7);
        float column=exp(-pow((near.x+.18*near.y+.44)*1.37,2.));
        vec3 base=mix(vec3(.015,.034,.049),vec3(.094,.130,.218),interior);
        base=mix(base,vec3(.025,.057,.079),chamber);
        vec3 currentOne=mix(vec3(.05,.17,.21),vec3(.23,.35,.55),interior);
        currentOne=mix(currentOne,vec3(.10,.28,.33),chamber);
        vec3 currentTwo=mix(vec3(.079,.10,.16),vec3(.24,.21,.41),interior);
        currentTwo=mix(currentTwo,vec3(.077,.137,.202),chamber);
        vec3 color=base + mix(vec3(.027,.052,.073),vec3(.070,.126,.225),interior)*soft+mix(vec3(.019,.035,.051),vec3(.037,.075,.115),interior)*right;
        color+=currentOne * first * (.86+energy*.43);
        color+=currentTwo * second * (.75+energy*.27);
        color+=mix(vec3(.079,.23,.34),vec3(.07,.20,.24),chamber) * third;
        color+=vec3(.042,.14,.24)*column*exp(-abs(p.y+.15)*1.7);
        color+=vec3(.077,.22,.29)*wave*(first+third)*.58;
        color+=interior * vec3(.072,.091,.143) * (clouds*.58+ribbons*.15+source*.45);
        color+=chamber * vec3(.075,.146,.164)*source*.57;
        color*=1.-.43*edge;
        color*=1.-chamber*.34;
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder = -25
  sky.frustumCulled = false
  scene.add(sky)
  return (chapter, entry, exit, aspect, time, pointer, energy, hitScreen, hitAge) => {
    const u = sky.material.uniforms
    u.travel.value = chapter
    u.interior.value = entry
    u.chamber.value = exit
    u.aspect.value = aspect
    u.time.value = time
    u.pointer.value.copy(pointer)
    u.energy.value = energy
    u.hitScreen.value.copy(hitScreen)
    u.hitAge.value = hitAge
  }
}
