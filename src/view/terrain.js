import * as THREE from 'three';
import { fbm, noiseTex } from './tex.js';
import { smooth } from '../sim/track.js';
import { sunDir, SKY_LOOKUP } from './sky.js';

const A = fbm(256, 4, 6, 51), B = fbm(256, 5, 5, 52);
const L = fbm(256, 5, 2, 52); let far01 = 0;
const samp = (g, x, y) => (g === B && far01 > 0 ? samp0(B, x, y) * (1 - far01) + samp0(L, x, y) * far01 : samp0(g, x, y));
const samp0 = (g, x, y) => { x = ((x % 1) + 1) % 1 * 256; y = ((y % 1) + 1) % 1 * 256; const i = x | 0, j = y | 0, a = x - i, b = y - j, i1 = (i + 1) & 255, j1 = (j + 1) & 255; return (g[j * 256 + i] * (1 - a) + g[j * 256 + i1] * a) * (1 - b) + (g[j1 * 256 + i] * (1 - a) + g[j1 * 256 + i1] * a) * b; };
const ridge = (v) => 1 - Math.abs(v * 2 - 1);

const SHAPES = {
  calanque(x, z, d) { const n = samp(A, x / 3600 + 0.1, z / 3600 + 0.3), r = ridge(samp(B, x / 1500, z / 1500)); let h = smooth(0.44, 0.7, n) * (60 + 170 * r * r) - 22 + (n - 0.5) * 60; const t = 26; const q = Math.floor(h / t) * t, f = (h - q) / t; if (h > 0) h = h * 0.45 + (q + t * smooth(0.25, 0.75, f)) * 0.55; return h + far(d, 260) * r * (n > 0.5 ? 1 : 0.0); },
  canyon(x, z, d) { const n = samp(A, x / 2600, z / 2600 + 0.4), r = ridge(samp(B, x / 1900 + 0.2, z / 1900)); let h = smooth(0.42, 0.62, n * 0.6 + r * 0.32) * 210; const t = 42, q = Math.floor(h / t) * t; h = q + t * smooth(0.55, 1, (h - q) / t); return h - 6 + samp(B, x / 420, z / 420) * 14 + far(d, 210) * smooth(0.45, 0.6, n); },
  ville() { return 0; },
  foret(x, z, d) { const n = samp(A, x / 3000 + 0.6, z / 3000), r = ridge(samp(B, x / 2100 + 0.3, z / 2100 + 0.7)); return n * 120 - 48 + r * r * 105 + samp(B, x / 500, z / 500) * 16 + far(d, 620) * r * r; },
  banquise(x, z, d) { const n = samp(A, x / 2800 + 0.35, z / 2800 + 0.1), r = ridge(samp(B, x / 1700, z / 1700 + 0.45)); return smooth(0.42, 0.56, n) * (22 + 170 * r ** 4) - 7 + samp(B, x / 300, z / 300) * 5 + far(d, 560) * r ** 3; },
  // Dunes: a long gentle face to the wind, a steep one behind. Hollows below zero become oases.
  desert(x, z, d) { const n = samp(A, x / 2700 + 0.2, z / 2700 + 0.55), w = samp(B, x / 1900, z / 1900), q = (x * 0.55 + z * 0.83) / 330 + w * 3.4, f = q - Math.floor(q), p = f < 0.7 ? smooth(0, 0.7, f) : 1 - smooth(0.7, 1, f), big = smooth(0.36, 0.62, n); return (n - 0.37) * 95 + p * (7 + 30 * big) + samp(B, x / 420, z / 420) * 6 + far(d, 170) * w * (0.4 + p); },
  // Basalt flows above a sea of lava, and one great cone that the whole circuit can see.
  volcan(x, z, d, X, Z) { const n = samp(A, x / 2500 + 0.7, z / 2500 + 0.2), r = ridge(samp(B, x / 1500 + 0.6, z / 1500)); let h = smooth(0.4, 0.62, n) * (24 + 130 * r * r) - 13 + samp(B, x / 330, z / 330) * 13 + far(d, 260) * r * r * smooth(0.4, 0.55, n); const e = Math.hypot(X - CONE[0], Z - CONE[1]) * (0.94 + 0.12 * samp(B, x / 900, z / 900)), k = Math.max(0, 1 - e / 1150), c = CONE[2] * k ** 1.55 * 1.12 - smooth(150, 40, e) * 120; return Math.max(h, 0) * smooth(0.5, 0, k) + Math.min(h, 0) * smooth(0.06, 0, k) + c; },
  nuages(x, z) { const n = samp(A, x / 1500, z / 1500), m = samp(B, x / 420, z / 420), k = ridge(samp(A, x / 230 + 0.3, z / 230)); return n * 110 + m * 36 + k * k * 15 - 92; },
};
export const CONE = [-1250, -1500, 760]; // from the middle of the circuit, then height
function far(d, h) { return smooth(700, 2300, d) * h; }

export function buildTerrain(T, name, biome, mood, uTime, sky, hi) {
  const g = new THREE.Group(), G = biome.ground; let cx = 0, cz = 0; for (let i = 0; i < T.n; i++) { cx += T.p[i * 3] / T.n; cz += T.p[i * 3 + 2] / T.n; }
  const shape = SHAPES[name], land = ['foret', 'canyon', 'banquise', 'calanque', 'desert', 'volcan'].includes(name), cloud = !!G.cloud;
  const height = (x, z) => {
    let dm = 1e9, near = -1, ceil = 1e9;
    T.near(x, z, 170, (i, d2) => { const d = Math.sqrt(d2); if (d < dm) { dm = d; near = i; } const low = T.p[i * 3 + 1] - 6 - T.half[i] * Math.min(1, Math.abs(T.r[i * 3 + 1])) - (T.roll[i] > 0.1 && T.roll[i] < 6.2 || T.roll[i] < -0.1 && T.roll[i] > -6.2 ? 14 : 0); const c = low + Math.max(0, d - T.half[i] - 9) * (cloud ? 0.35 : 0.95); if (c < ceil) ceil = c; });
    const dc = Math.hypot(x - cx, z - cz); far01 = smooth(700, 1700, dc); let h = shape(x, z, dc, x - cx, z - cz);
    if (land && near >= 0) { const y = T.p[near * 3 + 1]; const reach = smooth(150, 30, dm); if (h > 2) h += (Math.min(y - 7, h + 60) - h) * reach * 0.75; }
    return Math.min(h, ceil - (cloud ? 8 : 0));
  };
  const n = hi ? 240 : 170, W = 4200, pos = new Float32Array((n + 1) ** 2 * 3), idx = [];
  const w = (u) => W * (0.42 * u + 0.58 * u * u * u);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = cx + w(i / n * 2 - 1), z = cz + w(j / n * 2 - 1), k = (j * (n + 1) + i) * 3; pos[k] = x; pos[k + 1] = height(x, z); pos[k + 2] = z; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if ((i + j) & 1) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, b, b + 1, a, b + 1, a + 1); }
  // height of the facets really drawn: what stands on the ground must use this one, or it floats
  const cell = (d) => { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (w(m / n * 2 - 1) <= d) a = m; else b = m; } const p = w(a / n * 2 - 1); return [a, Math.min(1, Math.max(0, (d - p) / (w((a + 1) / n * 2 - 1) - p)))]; };
  const ground = (x, z) => { const [i, u] = cell(x - cx), [j, v] = cell(z - cz), Y = (a, b) => pos[((j + b) * (n + 1) + i + a) * 3 + 1], a = Y(0, 0), b = Y(0, 1), c = Y(1, 0), d = Y(1, 1); return (i + j) & 1 ? (u + v < 1 ? a + (c - a) * u + (b - a) * v : d + (b - d) * (1 - u) + (c - d) * (1 - v)) : u < v ? a + (b - a) * v + (d - b) * u : a + (c - a) * u + (d - c) * v; };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: G.ice ? 0.5 : 0.95, metalness: 0 });
  const C = (h) => ({ value: new THREE.Color(h) });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tN: { value: noiseTex() }, uLow: C(G.low), uHigh: C(G.high), uSteep: C(G.steep), uVeg: C(G.veg), uP: { value: new THREE.Vector4(G.vegAmt, G.strata || 0, G.ice || 0, G.cloud || 0) }, uSunW: { value: sunDir(mood) }, uSunC: C(mood.sun), uWat: { value: biome.water ? 1 : 0 }, uX: { value: new THREE.Vector2(G.sand || 0, G.lava || 0) }, uCone: { value: new THREE.Vector3(cx + CONE[0], cz + CONE[1], mood.night ? 1.25 : 1) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D tN; uniform vec3 uLow,uHigh,uSteep,uVeg,uSunW,uSunC; uniform vec4 uP; uniform float uWat; uniform vec2 uX; uniform vec3 uCone; vec3 gN;')
      .replace('#include <color_fragment>', /* glsl */`
        vec4 a=texture2D(tN,vW.xz/310.), b=texture2D(tN,vW.xz/47.), c=texture2D(tN,vW.xz/9.); vec3 wn=normalize(vWN);
        vec4 e=texture2D(tN,vec2(vW.x+vW.z,vW.y*1.7)/38.), e2=texture2D(tN,vec2(vW.x-vW.z,vW.y*2.2)/9.);
        float near=exp(-length(vViewPosition)/260.); float st=smoothstep(.88,.62,wn.y+(b.r-.5)*.22);
        vec3 k=mix(uLow,uHigh,clamp(a.r*1.5-.35+(b.r-.5)*.8,0.,1.)); k*=.72+.56*mix(.5,c.g,near*.8+.2);
        float v=smoothstep(1.-uP.x,1.-uP.x+.25,a.b*.55+b.r*.6)*(1.-st); k=mix(k,uVeg*(.6+.8*c.r),v);
        vec3 rk=uSteep*(.5+.75*e.r+.45*(e2.g-.4)); if(uP.y>0.){ float y=vW.y+a.r*22.+b.r*5.; float l=sin(y*.55)*.5+.5; float l2=sin(y*.17+1.)*.5+.5; rk*=mix(vec3(.72,.62,.6),vec3(1.22,1.08,.98),l*.55+l2*.45); }
        k=mix(k,rk,st); if(uWat>0.) k=mix(k,k*vec3(.42,.42,.4),smoothstep(3.2,.4,vW.y+b.r*1.5));
        if(uP.z>0.) k=mix(k,uSteep*vec3(.6,.95,1.15),st*.5*b.b);
        if(uP.w>0.) k=vec3(.92)*(.8+.2*b.r);
        float rp=0.; if(uX.x>0.){ rp=sin(dot(vW.xz,vec2(1.15,1.7))+a.r*26.+b.r*9.); k*=1.+rp*.07*near; k=mix(k,k*vec3(1.12,1.02,.9),smoothstep(.35,.75,a.b)); k=mix(k,vec3(.13,.17,.045)*(.6+.8*c.r),smoothstep(6.,1.6,vW.y+b.r*4.-1.)*smoothstep(-.2,.7,vW.y)*smoothstep(.3,.55,b.b*.6+c.g*.5)*(1.-st)); }
        diffuseColor.rgb=k; float q=1./256.; vec2 g1=vec2(texture2D(tN,vW.xz/9.+vec2(q*2.,0.)).g-c.g,texture2D(tN,vW.xz/9.+vec2(0.,q*2.)).g-c.g); vec2 g2=vec2(texture2D(tN,vW.xz/47.+vec2(q*2.,0.)).r-b.r,texture2D(tN,vW.xz/47.+vec2(0.,q*2.)).r-b.r);
        gN=normalize(wn-vec3(g1.x,0.,g1.y)*near*1.6*(1.-uP.w)-vec3(g2.x,0.,g2.y)*3.2*(1.-.55*uX.x)+vec3(1.15,0.,1.7)*rp*.06*near);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(uP.w>0.){ float bk=pow(max(dot(normalize(vW-cameraPosition),uSunW),0.),5.); totalEmissiveRadiance+=uSunC*(.05+bk*.45)*diffuseColor.rgb*(.4+.6*texture2D(tN,vW.xz/90.).r); }
        if(uX.y>0.){ vec2 q2=vW.xz-uCone.xy; float r2=length(q2), an=atan(q2.y,q2.x); vec4 l1=texture2D(tN,vW.xz/64.), l2=texture2D(tN,vW.xz/23.);
          float shore=smoothstep(4.5,-.5,vW.y+l1.r*4.-2.); float crack=smoothstep(.93,1.,l1.b*.6+l2.b*.45)*smoothstep(26.,4.,vW.y);
          float wob=texture2D(tN,vec2(r2/420.,an*2.)).r*.13; float st2=smoothstep(.90,.975,texture2D(tN,vec2(an*1.3+wob,r2/5200.+.31)).b)*smoothstep(980.,420.,r2)*smoothstep(30.,110.,r2); float cr=smoothstep(118.,60.,r2);
          float hot=shore*.8+crack*.9+st2*1.1+cr*2.2; totalEmissiveRadiance+=mix(vec3(1.,.13,.015),vec3(1.,.5,.1),clamp(hot-.5,0.,1.))*hot*uCone.z*1.5; }`);
  };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = !cloud; g.add(m);

  if (biome.lava) { // a dark crust, split by bright veins that drift slowly
    const lm = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: uTime, tN: { value: noiseTex() }, k: { value: mood.night ? 1.15 : 1 } }, fog: true,
      vertexShader: 'varying vec3 vW; \n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D tN; uniform float t,k;
      #include <fog_pars_fragment>
      void main(){ float D=length(vW-cameraPosition), nr=exp(-D/420.); vec2 w=(texture2D(tN,vW.xz/410.+t*.0011).rg-.5)*.34; vec2 p=vW.xz/190.+w+t*vec2(.0022,.0014);
        float a=texture2D(tN,p).b, b=texture2D(tN,p*2.7+w).b, c=texture2D(tN,p*9.).g, z=texture2D(tN,vW.xz/900.-t*.0008).r;
        float v=smoothstep(.86,.995,a)+smoothstep(.9,1.,b)*.55*(.35+.65*nr); float pool=smoothstep(.62,.78,z+(a-.5)*.12); float h=clamp(v*.8+pool*(.55+.5*c),0.,1.6)*(.86+.14*sin(t*.7+z*30.));
        vec3 cr=mix(vec3(.018,.014,.014),vec3(.075,.05,.045),c*.7+b*.3); vec3 L=mix(vec3(.75,.045,.004),vec3(1.,.36,.05),smoothstep(.2,.9,h)); L=mix(L,vec3(1.,.78,.32),smoothstep(1.,1.6,h));
        gl_FragColor=vec4(cr*(1.-min(h,1.))+L*h*1.55*k,1.);
        #include <fog_fragment>
      }` });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000), lm); pl.rotation.x = -Math.PI / 2; pl.position.set(cx, 0, cz); g.add(pl);
  } else if (biome.water) {
    const R = 256, half = 2200, hd = new Uint8Array(R * R * 4);
    for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const h = height(cx + (i / (R - 1) * 2 - 1) * half, cz + (j / (R - 1) * 2 - 1) * half); hd[(j * R + i) * 4] = Math.max(0, Math.min(255, 128 + h * 6)); }
    const ht = new THREE.DataTexture(hd, R, R); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
    const wm = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: uTime, tN: { value: noiseTex() }, tH: { value: ht }, tSky: { value: sky.texture }, uFogC: C(mood.hor), deep: C(biome.water.deep), shal: C(biome.water.shallow), sun: { value: sunDir(mood) }, sunC: C(mood.sun), box: { value: new THREE.Vector3(cx, cz, half) }, foam: { value: biome.water.calm ? 0 : 1 }, amb: { value: mood.night ? 0.16 : mood.el < 16 ? 0.55 : 1 } }, fog: true,
      vertexShader: 'varying vec3 vW; \n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D tN,tH; uniform vec3 deep,shal,sun,sunC,box; uniform float t,amb,foam; ${SKY_LOOKUP}
      #include <fog_pars_fragment>
      vec2 gr(vec2 p){ float q=1.5/256.; float c=texture2D(tN,p).r; return vec2(texture2D(tN,p+vec2(q,0.)).r-c,texture2D(tN,p+vec2(0.,q)).r-c); }
      void main(){ vec3 V=vW-cameraPosition; float D=length(V); V/=D; float fd=1./(1.+D*.0022);
        vec2 g=gr(vW.xz/38.+t*vec2(.012,.008))*1.5+gr(vW.zx/17.-t*vec2(.02,.013))*1.0+gr(vW.xz/130.+t*.004)*1.6; vec3 n=normalize(vec3(-g.x*3.2*(.25+.75*fd),1.,-g.y*3.2*(.25+.75*fd)));
        vec2 huv=(vW.xz-box.xy)/box.z*.5+.5; float h=(texture2D(tH,huv).r*255.-128.)/6.; float in_=step(0.,huv.x)*step(huv.x,1.)*step(0.,huv.y)*step(huv.y,1.); h=mix(-22.,h,in_);
        float dp=clamp(-h/19.,0.,1.); vec3 body=mix(shal,deep,pow(dp,.6))*amb; body*=.85+.4*texture2D(tN,vW.xz/210.).r;
        float F=.02+.98*pow(1.-max(dot(-V,n),0.),5.); F*=.82; vec3 r=reflect(V,n); r.y=abs(r.y)+.01; vec3 c=mix(body,skyAt(normalize(r)),F);
        c+=sunC*pow(max(dot(normalize(r),sun),0.),340.)*7.*amb+sunC*pow(max(dot(normalize(r),sun),0.),40.)*.16*amb;
        float fo=texture2D(tN,vW.xz/11.+t*.02).g*texture2D(tN,vW.xz/29.-t*.013).r; float sh=smoothstep(4.2,.4,-h+sin(t*.9+vW.x*.05)*.8)*in_; c=mix(c,vec3(.9,.95,.97)*(amb*.9+.08),smoothstep(.24,.42,fo*1.5*sh+sh*.1)*.9*foam);
        gl_FragColor=vec4(c,1.);
        #include <fog_fragment>
      }`,
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000), wm); pl.rotation.x = -Math.PI / 2; pl.position.set(cx, 0, cz); g.add(pl);
  } else { // skirt to the horizon
    const s = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000), new THREE.MeshStandardMaterial({ color: G.low, roughness: 1 })); s.rotation.x = -Math.PI / 2; s.position.set(cx, cloud ? -40 : -9, cz); g.add(s);
  }
  return { group: g, height, ground, cx, cz };
}
