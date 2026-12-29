// Do shadow lookups work on this device? A depth of 0.5 is compared with 0.2 (in the light) and 0.8 (in the
// shade). Where the answer is wrong (iPhone simulator, some drivers) the whole road would be in the shade.
export function shadowsWork(gl) {
  const D = [], keep = (o, f) => { D.push(() => gl[f](o)); return o; };
  try {
    const sh = (k, s) => { const o = keep(gl.createShader(k), 'deleteShader'); gl.shaderSource(o, '#version 300 es\nprecision highp float;' + s); gl.compileShader(o); return o; }, p = keep(gl.createProgram(), 'deleteProgram');
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'void main(){ gl_PointSize=2.; gl_Position=vec4(0.,0.,0.,1.); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp sampler2DShadow; uniform sampler2DShadow s; out vec4 c; void main(){ c=vec4(texture(s,vec3(.5,.5,.2)),texture(s,vec3(.5,.5,.8)),0.,1.); }')); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    const tex = (f, set) => { const t = keep(gl.createTexture(), 'deleteTexture'); gl.bindTexture(gl.TEXTURE_2D, t); set(); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }, fbo = () => { const f = keep(gl.createFramebuffer(), 'deleteFramebuffer'); gl.bindFramebuffer(gl.FRAMEBUFFER, f); return f; };
    gl.activeTexture(gl.TEXTURE0); const z = tex(gl.LINEAR, () => { gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 4, 4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); });
    fbo(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); gl.depthMask(true); gl.clearDepth(0.5); gl.clear(gl.DEPTH_BUFFER_BIT);
    const c = tex(gl.NEAREST, () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1)); fbo(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); gl.bindTexture(gl.TEXTURE_2D, z); gl.viewport(0, 0, 1, 1); gl.disable(gl.DEPTH_TEST); gl.useProgram(p); gl.drawArrays(gl.POINTS, 0, 1);
    const a = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, a); return a[0] > 200 && a[1] < 50;
  } catch { return false; } finally { D.forEach((f) => f()); gl.clearDepth(1); }
}
