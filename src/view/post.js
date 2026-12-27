import * as THREE from 'three';
// HDR scene → bright pass → two blur scales → one composite pass with speed
// blur, filmic curve, grading and the optional CRT look.
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const S = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv; ' + f, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = S('uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=(vec2(float(i&1),float(i>>1))-.5)*2.; vec3 q=min(texture2D(t,vUv+o*px).rgb,vec3(9.)); c+=q/(1.+max(q.r,max(q.g,q.b))*.25); } c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.95,2.1,l),1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.blur = S('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.comp = S(/* glsl */`uniform sampler2D t,b1,b2; uniform float speed,crt,time,expo,hurt,flash; uniform vec2 res,ctr;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 uv=vUv; if(crt>0.){ vec2 q=uv*2.-1.; q*=1.+dot(q.yx,q.yx)*vec2(.018,.03); uv=q*.5+.5; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){ gl_FragColor=vec4(0.,0.,0.,1.); return; } }
        vec2 d=uv-ctr; float e=smoothstep(.16,.75,length(d*vec2(1.,.85))); vec3 c;
        if(speed>.02){ c=vec3(0.); float k=speed*.085*e; float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5); for(int i=0;i<6;i++) c+=texture2D(t,uv-d*k*(float(i)+n)/6.).rgb; c/=6.; } else c=texture2D(t,uv).rgb;
        if(crt>0.){ c.r=mix(c.r,texture2D(t,uv+vec2(1.2/res.x,0.)).r,.8); c.b=mix(c.b,texture2D(t,uv-vec2(1.2/res.x,0.)).b,.8); }
        c+=texture2D(b1,uv).rgb*.42+texture2D(b2,uv).rgb*.5; c+=flash; c=aces(c*expo);
        c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1); c=mix(c,c*c*(3.-2.*c),.16); c*=1.-.34*pow(length(vUv-.5)*1.32,3.); c=mix(c,vec3(.85,.05,.05),hurt*smoothstep(.25,.8,length(vUv-.5)));
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-4)),vec3(1./2.4))-.055,step(.0031308,c));
        if(crt>0.){ float l=uv.y*270.; float sl=.72+.28*pow(abs(sin(l*3.14159)),.8); float m=mod(gl_FragCoord.x,3.); vec3 mk=vec3(m<1.?1.12:.88,m>=1.&&m<2.?1.12:.88,m>=2.?1.12:.88); c*=mix(vec3(1.),sl*mk*1.28,crt); }
        c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9,78.2)))*43758.5)-.5)/170.; gl_FragColor=vec4(c,1.); }`,
    { t: { value: null }, b1: { value: null }, b2: { value: null }, speed: { value: 0 }, crt: { value: 0 }, time: { value: 0 }, expo: { value: 1 }, hurt: { value: 0 }, flash: { value: 0 }, res: { value: new THREE.Vector2() }, ctr: { value: new THREE.Vector2(0.5, 0.52) } });
  }
  size(w, h, msaa) {
    for (const k of ['main', 'a', 'b', 'c', 'd']) this[k]?.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa }); const q = (n) => [Math.max(8, w / n | 0), Math.max(8, h / n | 0)];
    this.a = new THREE.WebGLRenderTarget(...q(4), o); this.b = new THREE.WebGLRenderTarget(...q(4), o); this.c = new THREE.WebGLRenderTarget(...q(12), o); this.d = new THREE.WebGLRenderTarget(...q(12), o); this.w = w; this.h = h;
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const { r, bright, blur, comp } = this; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    bright.uniforms.t.value = this.main.texture; bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(bright, this.a);
    const bl = (src, dst, x, y) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(x / src.width, y / src.height); this.pass(blur, dst); };
    bl(this.a, this.b, 1.2, 0); bl(this.b, this.a, 0, 1.2); bl(this.a, this.c, 1, 0); bl(this.c, this.d, 0, 1.3); bl(this.d, this.c, 1.8, 0); bl(this.c, this.d, 0, 1.8);
    const u = comp.uniforms; u.t.value = this.main.texture; u.b1.value = this.a.texture; u.b2.value = this.d.texture; u.res.value.set(this.w, this.h); this.pass(comp, null);
  }
}
