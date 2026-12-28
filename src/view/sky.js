import * as THREE from 'three';
import { noiseTex } from './tex.js';
const C = (h) => new THREE.Color(h);
export const sunDir = (m) => { const e = m.el * Math.PI / 180, a = m.az * Math.PI / 180; return new THREE.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); };

// The sky is ray-marched once into a panorama (upper half only, more texels
// near the horizon), then simply sampled every frame: rich clouds at no cost.
export const SKY_LOOKUP = /* glsl */`
uniform sampler2D tSky; uniform vec3 uFogC;
vec3 skyAt(vec3 d){ float el=asin(clamp(d.y,-1.,1.))/1.5708; vec2 uv=vec2(atan(d.x,d.z)/6.28318+.5, sqrt(max(el,0.)));
  vec3 c=textureLod(tSky,vec2(uv.x,clamp(uv.y,.002,.998)),0.).rgb; c=c*c*4.; return mix(uFogC,c,smoothstep(-.01,.05,el)); }`;

export function bakeSky(renderer, m, w = 4096) {
  const rt = new THREE.WebGLRenderTarget(w, w / 4, { depthBuffer: false, wrapS: THREE.RepeatWrapping });
  const mat = new THREE.ShaderMaterial({
    uniforms: { zen: { value: C(m.zen) }, hor: { value: C(m.hor) }, sunC: { value: C(m.sun) }, cl: { value: C(m.cl) }, cs: { value: C(m.cs) }, sun: { value: sunDir(m) }, cover: { value: m.cloud }, stars: { value: m.stars || 0 }, aurora: { value: m.aurora || 0 }, night: { value: m.night || 0 }, tN: { value: noiseTex() } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', depthTest: false,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform vec3 zen,hor,sunC,cl,cs,sun; uniform float cover,stars,aurora,night; uniform sampler2D tN;
    float n2(vec2 p){return texture2D(tN,p/64.).r;}
    float f(vec2 p){ float a=.5,s=0.; mat2 r=mat2(.8,.6,-.6,.8); for(int i=0;i<7;i++){ s+=a*n2(p); p=r*p*2.03+7.1; a*=.52;} return s; }
    float dens(vec2 p){ float b=f(p*1.6+vec2(3.,9.)); float w=f(p*5.+b*3.); float c=b*.78+w*.3; float lo=.665-cover*.33; return smoothstep(lo,lo+.13,c); }
    float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){ float el=vUv.y*vUv.y*1.5708, az=(vUv.x-.5)*6.28318; vec3 d=vec3(cos(el)*sin(az),sin(el),cos(el)*cos(az));
      float sd=max(dot(d,sun),0.); vec3 c=mix(hor,zen,pow(clamp(d.y*1.35,0.,1.),.48));
      c+=sunC*(pow(sd,6.)*.16*(1.-d.y)+pow(sd,60.)*.35+pow(sd,900.)*1.2)*(1.-night*.7);
      if(stars>0.){ vec3 q=d*170.; vec2 g=vec2(az*cos(el)*150.,el*150.); vec2 i=floor(g); float h=h1(i); vec2 o=fract(g)-.5-.3*vec2(h1(i+3.)-.5,h1(i+5.)-.5);
        c+=stars*step(.93,h)*smoothstep(.13,.0,length(o))*pow(h1(i+9.),3.)*vec3(.9,.95,1.1)*2.*smoothstep(.02,.3,d.y);
        float mw=f(d.xz*5.+vec2(d.y*4.,d.y*9.)); c+=stars*vec3(.10,.11,.17)*smoothstep(.5,.8,mw)*exp(-pow((d.y-.45-.25*sin(az+1.))*3.4,2.)); }
      if(aurora>0.){ for(int k=0;k<3;k++){ float fk=float(k); float w=.24+.13*fk+.07*sin(az*3.+fk*2.)+.035*sin(az*9.+fk*5.)+.05*(n2(vec2(az*9.,fk*9.))-.5);
        float y=d.y-w; float ray=.45+.75*n2(vec2(az*230.,fk*20.+3.)); float a=smoothstep(-.012,.012,y)*exp(-max(y,0.)*7.5)*ray*(.45+.7*n2(vec2(az*14.+fk*30.,1.)));
        c+=aurora*a*mix(vec3(.08,1.,.5),vec3(.45,.2,.95),smoothstep(0.,.3,y))*.75; } }
      vec2 p=d.xz/(d.y+.09)*1.25; float D=dens(p); vec2 L=normalize(sun.xz+1e-4)*.09; float lit=clamp(1.08-dens(p+L)*.5-dens(p+L*2.6)*.35-D*.3,0.,1.);
      vec3 cc=mix(cs,cl,lit*.85+.15*(1.-D)); cc+=sunC*pow(sd,10.)*(1.-D*.75)*.7*(1.-night);
      float fade=smoothstep(.015,.16,d.y); c=mix(c,mix(hor,cc,.35+.65*fade),D*.96*smoothstep(0.,.05,d.y));
      gl_FragColor=vec4(sqrt(clamp(c,0.,4.)/4.),1.); }`,
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  scene.children[0].frustumCulled = false;
  renderer.setRenderTarget(rt); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(null);
  mat.dispose(); return rt;
}
export function skyDome(rt, m) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tSky: { value: rt.texture }, uFogC: { value: C(m.hor) }, sun: { value: sunDir(m) }, sunC: { value: C(m.sun) }, night: { value: m.night || 0 }, flash: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 sun,sunC; uniform float night,flash; ${SKY_LOOKUP}
    void main(){ vec3 d=normalize(vD); vec3 c=skyAt(d); float s=dot(d,sun); float lum=dot(c,vec3(.33));
      c+=sunC*smoothstep(.99965,.9998,s)*(night>.2?1.6:14.)*smoothstep(1.4,.2,lum*night); c+=flash*vec3(.5,.6,.9)*(.3+lum*3.); gl_FragColor=vec4(c,1.); }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const g = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat); g.frustumCulled = false; g.renderOrder = -10; return g;
}
