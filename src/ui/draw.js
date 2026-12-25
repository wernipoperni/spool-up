// Draws the cutaway engines as line drawings (WebGL2): flat shaded parts first, then the lines where
// parts, edges or depths meet, then air, flames and smoke on top.
(() => {
  'use strict';
  const { PI, TAU, mix, clamp, M4 } = Geo;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 e;
  uniform mat4 VP, M; uniform vec4 flare; out vec3 N, W; out float id, ao;
  void main(){ vec3 q=p; q.yz*=1.+flare.z*smoothstep(flare.x,flare.y,p.x); vec4 w=M*vec4(q,1.); W=w.xyz; N=mat3(M)*n; id=e.x; ao=e.y; gl_Position=VP*w; }`;
  const FS = `#version 300 es
  precision highp float; in vec3 N,W; in float id,ao; uniform vec3 eye; uniform float fill,weight,heat,part;
  layout(location=0) out vec4 A; layout(location=1) out vec4 B;
  uniform float green; vec3 hot(float h){ return mix(vec3(1.7,.42,.07)*h+vec3(1.6,1.0,.38)*max(h-.8,0.),vec3(.25,1.5,.45)*h,green); }
  void main(){ vec3 V=normalize(eye-W), n=normalize(N); if(dot(n,V)<0.) n=-n;
    float l=dot(n,normalize(vec3(-.35,.9,.45)))*.5+.5, t=l<.45?.55:(l<.75?.8:1.12);
    A=vec4(n*.5+.5, fract(id*.83+part*.377)); B=vec4(vec3(.93,.97,1.02)*fill*t+hot(heat)*.62, weight); }`;
  const VQ = `#version 300 es
  out vec2 uv; void main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
  const FE = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A,B,D; uniform vec2 px; uniform float lw; out vec4 o;
  float lin(float d){ return .2*60./(60.-d*59.8); }
  void main(){ vec2 h=px*lw; vec4 a0=texture(A,uv-vec2(h.x,0.)),a1=texture(A,uv+vec2(h.x,0.)),a2=texture(A,uv-vec2(0.,h.y)),a3=texture(A,uv+vec2(0.,h.y));
    vec4 b=texture(B,uv); float d0=texture(D,uv-vec2(h.x,0.)).r,d1=texture(D,uv+vec2(h.x,0.)).r,d2=texture(D,uv-vec2(0.,h.y)).r,d3=texture(D,uv+vec2(0.,h.y)).r,dd0=texture(D,uv).r,d=lin(dd0);
    float idd=step(.012,abs(a0.a-a1.a)+abs(a2.a-a3.a)), nd=smoothstep(.55,.9,distance(a0.xyz,a1.xyz)+distance(a2.xyz,a3.xyz));
    float dd=smoothstep(.05,.12,abs(lin(d0)+lin(d1)-2.*d)+abs(lin(d2)+lin(d3)-2.*d));
    float w=max(b.a,max(max(texture(B,uv-vec2(h.x,0.)).a,texture(B,uv+vec2(h.x,0.)).a),max(texture(B,uv-vec2(0.,h.y)).a,texture(B,uv+vec2(0.,h.y)).a))*.55);
    float e=max(max(idd,dd),nd)*w; bool bg=dd0>.9999; vec3 c=mix(b.rgb,vec3(.91,.9,.86),clamp(e,0.,1.)*.92); float al=max(bg?0.:1.,e); o=vec4(c*al,al); }`;

  // short streaks of air as ribbons of constant width on the screen
  const VA = `#version 300 es
  layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 col; uniform mat4 VP; uniform vec2 px; uniform float w; out vec4 c; out float side;
  void main(){ vec4 p=VP*vec4(a,1.), q=VP*vec4(b,1.); vec2 u=normalize((q.xy/q.w-p.xy/p.w)/px+vec2(1e-5,0.)); vec2 n=vec2(-u.y,u.x); float e=float(gl_VertexID>>1), s=float(gl_VertexID&1)*2.-1.; vec4 r=e>.5?q:p; r.xy+=n*s*w*px*r.w; side=s; c=col*(1.-e*.85); gl_Position=r; }`;
  const DEEP = `uniform sampler2D D; uniform vec2 px; float seen(float behind){ return texture(D,gl_FragCoord.xy*px*.5).r<gl_FragCoord.z-1e-5?behind:1.; }`;
  const FA = `#version 300 es
  precision highp float; in vec4 c; in float side; ${DEEP} out vec4 o; void main(){ float a=c.a*(1.-side*side*.75)*seen(.22); o=vec4(c.rgb*a,a*.35); }`;

  // flame of the afterburner: a hull whose brightness follows the way of the eye through the gas
  const VP_ = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 VP; uniform vec4 at; uniform float layer; out vec3 N,W; out float u;
  void main(){ u=p.x; float r=at.y*layer*(1.+.10*sin(u*9.)*(1.-u)-.42*u*u); vec3 q=vec3(at.x+u*at.z,p.yz*r); N=vec3(.12*u,n.yz); W=q; gl_Position=VP*vec4(q,1.); }`;
  const FP = `#version 300 es
  precision highp float; in vec3 N,W; in float u; uniform vec3 eye; uniform vec4 at; uniform float layer,t,green; ${DEEP} out vec4 o;
  void main(){ float nv=abs(dot(normalize(N),normalize(eye-W))), x=u*at.z, cell=fract(x/.92+.10), k=exp(-pow((cell-.5)/(.10+.22*(1.-layer)),2.)), far=exp(-u*2.6);
    float f=.88+.12*sin(t*61.+x*5.)*sin(t*37.-x*3.); vec3 g=vec3(.25,1.,.4), blue=mix(vec3(.42,.46,1.),g,green), fire=mix(vec3(1.,.50,.18),g,green), white=mix(vec3(1.,.88,.72),vec3(.6,1.,.7),green);
    vec3 c=mix(blue,fire,smoothstep(.02,.42,u))*far*.34+(layer<.6?white*k*far*.40:fire*k*far*.20); c*=pow(nv,1.4)*f*at.w*smoothstep(1.,.7,u)*smoothstep(0.,.02,u); o=vec4(c*seen(.45),0.); }`;

  // soft round puffs: smoke covers, sparks shine
  const VS_ = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 col; uniform mat4 VP; uniform float asp; out vec4 c; out vec2 q;
  void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec4 p=VP*vec4(a.xyz,1.); p.xy+=q*a.w*vec2(VP[0][0]*0.+1.,1.)*vec2(1.9/asp,1.9); c=col; gl_Position=p; }`;
  const FS_ = `#version 300 es
  precision highp float; in vec4 c; in vec2 q; ${DEEP} out vec4 o; void main(){ float d=1.-dot(q,q); if(d<=0.) discard; float a=c.a*d*d*seen(.3); o=vec4(c.rgb*a,a*.8); }`;

  // glow around everything that burns: bright parts, shrunk, blurred, added
  const FG = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A; uniform vec2 d; uniform float first; out vec4 o;
  void main(){ vec3 c=vec3(0.); if(first>.5){ for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec3 b=texture(A,uv+(vec2(float(i),float(j))-1.5)*d).rgb; c+=b*smoothstep(.12,.55,b.r-b.b); } o=vec4(c/16.,1.); return; }
    float s=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/22.); c+=texture(A,uv+float(i)*d).rgb*w; s+=w; } o=vec4(c/s,1.); }`;
  const FC = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A,A2; uniform float amount; out vec4 o; void main(){ o=vec4((texture(A,uv).rgb*.55+texture(A2,uv).rgb*.75)*amount,0.); }`;

  // the turning propeller
  const VB = `#version 300 es
  uniform mat4 VP; uniform vec4 at; out vec2 q; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; gl_Position=VP*vec4(at.x,at.y+q.x*at.z,q.y*at.z,1.); }`;
  const FB = `#version 300 es
  precision highp float; in vec2 q; uniform float ang,fast,amount,seg; ${DEEP} out vec4 o;
  void main(){ float r=length(q); if(r>1.) discard; float a=atan(q.y,q.x), f=fract((a-ang)/seg), k=mix(10.,1.3,fast), g=min(1.5,exp(-f*k)/((1.-exp(-k))/k)*.42); float ch=smoothstep(.08,.2,r)*(1.-.55*smoothstep(.75,1.,r));
    float e=fwidth(r), rim=smoothstep(2.4*e,.8*e,abs(r-(1.-2.*e))); float al=(.12*g*ch+.34*rim)*amount*seen(.35); o=vec4(vec3(.91,.9,.86)*al,al*.6); }`;

  class EngineView {
    constructor(cv) {
      this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('This browser has no WebGL 2');
      const prog = (v, f) => {
        const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
      };
      this.P = { main: prog(VS, FS), edge: prog(VQ, FE), air: prog(VA, FA), plume: prog(VP_, FP), puff: prog(VS_, FS_), disc: prog(VB, FB), blur: prog(VQ, FG), glow: prog(VQ, FC) };
      this.models = {}; this.W = this.H = 0; this.quality = 9e6; this.slow = 0; this.free = null; this.t = 0; this.yaw = this.pit = 0; this.zoom = 1; this.want = [0, 0, 1]; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.v = { a1: 0, a2: 0, rev: 0, ab: 0, heat: 0, turn: 0, fire: 0, flame: 0, prop: 0, blow: 0, pitch: 0, n1: 0, n2: 0, rpm: 0, flow: [0, 0], disc: 0, green: 0 };
      // streaks: 10 numbers each, two ends and a colour
      this.streak = new Float32Array(1000 * 10); this.airBuf = gl.createBuffer(); this.airVao = gl.createVertexArray(); gl.bindVertexArray(this.airVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.airBuf); gl.bufferData(gl.ARRAY_BUFFER, this.streak.byteLength, gl.DYNAMIC_DRAW);
      for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); }
      this.puffs = []; this.puffData = new Float32Array(420 * 8); this.puffBuf = gl.createBuffer(); this.puffVao = gl.createVertexArray(); gl.bindVertexArray(this.puffVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffBuf); gl.bufferData(gl.ARRAY_BUFFER, this.puffData.byteLength, gl.DYNAMIC_DRAW);
      for (const [l, o] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
      const hull = new Geo.Mesh(), prof = []; for (let k = 0; k <= 60; k++) prof.push([k / 60, 1]); hull.lathe(prof, 0, TAU, 48, 0); this.hull = this.upload(hull); this.empty = gl.createVertexArray();
      this.orbit(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; }); cv.addEventListener('webglcontextrestored', () => { if (this.back) this.back(); else location.reload(); });
    }

    upload(m) {
      const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW);
      for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); return { vao, n: m.i.length };
    }

    load(id) {
      if (!this.models[id]) {
        const m = Models[id](); m.parts = m.parts.map((q, k) => Object.assign(q, this.upload(q.m), { part: k, m: null }));
        // every streak keeps its own lane; the path is walked at even speed
        let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; m.lanes = [];
        m.air.forEach((g, gi) => { let l = 0; g.at = g.p.map((p, k) => { if (k) { const o = g.p[k - 1]; l += Math.hypot(p[0] - o[0], (p[1] + p[2] - o[1] - o[2]) / 2, (p[4] || 0) - (o[4] || 0)); } return l; }); g.len = l; for (let k = 0; k < 1000 * g.share; k++) m.lanes.push([gi, rnd() * TAU, rnd(), rnd(), 0.75 + 0.5 * rnd()]); });
        this.models[id] = m;
      }
      this.m = this.models[id]; this.id = id; this.want = [0, 0, 1]; this.yaw = this.pit = 0; this.zoom = 1; this.puffs.length = 0; const v = this.v; for (const k in v) v[k] = Array.isArray(v[k]) ? [0, 0] : 0;
    }

    orbit() { // drag turns, wheel or two fingers zoom, double click goes back
      const cv = this.cv, down = new Map(); let gap = 0;
      cv.addEventListener('pointerdown', e => { down.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); });
      cv.addEventListener('pointermove', e => {
        const o = down.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; o[0] = e.clientX; o[1] = e.clientY;
        if (down.size === 1) { this.want[0] -= dx * 0.006; this.want[1] = clamp(this.want[1] + dy * 0.005, -1.3, 1.1); }
        else { const [a, b] = [...down.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.want[2] = clamp(this.want[2] * g / gap, 0.6, 4); gap = g; }
      });
      const up = e => { down.delete(e.pointerId); gap = 0; if (!down.size) cv.classList.remove('grab'); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); this.want[2] = clamp(this.want[2] * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0012)), 0.6, 4); }, { passive: false });
      cv.addEventListener('dblclick', () => { this.want = [0, 0, 1]; });
    }

    size() {
      const cv = this.cv, gl = this.gl, cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return false;
      const k = Math.min(2 * Math.max(1, devicePixelRatio / 1.5), Math.sqrt(this.quality / (cw * ch))), w = Math.round(cw * k), h = Math.round(ch * k); this.k = k; if (w === this.W && h === this.H) return true; // the same picture can belong to another window size
      this.W = cv.width = w; this.H = cv.height = h; if (this.tex) this.tex.forEach(t => gl.deleteTexture(t));
      const mk = (i, f, t) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return x; };
      this.tex = [mk(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), mk(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), mk(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT)];
      if (this.soft) this.soft.forEach(q => { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); });
      this.soft = [6, 6, 20, 20].map(d => { const a = Math.ceil(w / d), b = Math.ceil(h / d), t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w: a, h: b }; });
      this.fb = this.fb || gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT].forEach((a, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, this.tex[i], 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return true;
    }

    // e = state of one engine as the sound code reports it. Shafts turn slower than in truth, or the
    // blades would seem to stand still on a screen with 60 pictures a second.
    move(dt, e) {
      const v = this.v, m = this.m; if (!e) return; const near = (k, x, s) => { v[k] += (x - v[k]) * Math.min(1, dt * s); };
      if (m.piston) {
        near('rpm', e.rpm, 14); const f = v.rpm / 60, seen = f < 1.1 ? f : 1.1 + 0.42 * Math.log(1 + (f - 1.1) / 1.1); this.slower = seen > 0.01 ? f / seen : 1;
        v.turn += seen * dt; v.prop = v.turn * TAU * (m.ratio || 0.477); v.blow += Math.min(1.15, seen * 0.9) * TAU * dt; v.disc = smooth(260, 640, v.rpm); v.fan = (v.fan || 0) + Math.min(f * (m.ratio || 0.477) * TAU, 15 + f * 0.12) * dt; near('pitch', e.pitch, 3);
        near('fire', e.running ? 0.45 + 0.55 * clamp((e.boost + 9) / 20, 0, 1) : e.rpm > 40 && e.starter && Math.random() < 0.12 ? 0.8 : 0, e.running ? 6 : 10); near('heat', e.running ? 0.5 + 0.5 * clamp((e.boost + 8) / 22, 0, 1) : 0, 0.6); near('flame', e.flame, 12);
        const p = clamp(v.rpm / 3000, 0, 1); v.flow[0] += (0.05 * p + 0.35 * p * clamp((e.boost + 12) / 25, 0, 1.2)) * dt; v.flow[1] += (0.65 * p * p + 0.06 * p) * dt; v.n1 = p; v.n2 = p * clamp((e.boost + 11) / 24, 0.15, 1.1);
        // smoke of the first firings, later a faint shimmer
        const say = e.rpm > 60 && (e.smoke > 0.15 || v.rpm < 600) ? e.smoke : 0; if (Math.random() < say * dt * 46 || Math.random() < e.flame * dt * 3) this.puff(say > 0.1);
      } else {
        near('n1', e.n1 / 100, 14); near('n2', e.n2 / 100, 14); near('heat', e.lit ? 0.5 + 0.5 * clamp(e.n1 / 100, 0, 1) + 0.35 * e.hot : 0, e.lit ? 2.5 : 0.8); near('ab', e.ab, 9); near('green', e.green || 0, 12); /* ignition with a chemical: 0..1 */ near('rev', e.reverser, 14);
        const S = m.spin, w1 = v.n1 * S[0], w2 = v.n2 * S[1]; v.a1 += S[2] * Math.log(1 + w1) / Math.log(1 + S[0]) * dt; v.a2 -= S[3] * Math.log(1 + w2) / Math.log(1 + S[1]) * dt; v.flow[0] += (v.n1 * 0.40) * dt; v.flow[1] += (v.n1 * 0.46 + v.n2 * 0.05) * (1 + v.ab * 0.6) * dt;
      }
    }

    puff(smoke) {
      const P = this.m.ports; if (!P || this.puffs.length > 400) return; const o = P[Math.random() * P.length | 0], r = () => Math.random() - 0.5;
      this.puffs.push({ x: o[0], y: o[1], z: o[2], u: 0.9 + this.v.rpm / 420, v: o[3] * 0.5 + r() * 0.3, w: o[4] * 0.7 + r() * 0.3, s: smoke ? 0.10 : 0.05, a: smoke ? 0.30 + Math.random() * 0.2 : 0.8, t: 0, d: smoke ? 1.6 + Math.random() : 0.12, smoke });
    }

    frame(dt, e) {
      if (this.dead || !this.m || !this.size()) return; const { gl, W, H, m, v, P } = this; this.t += dt; this.move(dt, e);
      // falls back to fewer pixels on slow graphics
      if (!document.hasFocus()) this.slow = 0; else if (dt > 0.024) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.5); if (this.slow > 2.5 && this.quality > 1.5e6) { this.quality *= 0.6; this.slow = 0; }
      const s = Math.min(1, dt * 9); this.yaw += (this.want[0] - this.yaw) * s; this.pit += (this.want[1] - this.pit) * s; this.zoom += (this.want[2] - this.zoom) * s;
      const C = m.cam, power = m.piston ? v.n2 * v.n1 : v.n1 * v.n1 * (0.5 + v.ab), sway = this.still ? 0 : 1, jit = sway * power * 0.0035, yaw = C.yaw + this.yaw + sway * 0.05 * Math.sin(this.t * 0.21), pit = clamp(C.pit + this.pit, -1.45, 1.45), D = C.D, c = [C.c[0] + jit * Math.sin(this.t * 83), C.c[1] + jit * Math.sin(this.t * 97 + 1), C.c[2]];
      const eye = [c[0] + D * Math.sin(yaw) * Math.cos(pit), c[1] + D * Math.sin(pit), c[2] + D * Math.cos(yaw) * Math.cos(pit)], F = this.free || { x: 0, y: 0, w: W / this.k, h: H / this.k }, ch = H / this.k, cw = W / this.k;
      const unit = Math.max(C.w / Math.max(80, F.w), C.h / Math.max(60, F.h)) / this.zoom, pr = M4.persp(2 * Math.atan(unit * ch / 2 / D), W / H, 0.2, 60); pr[8] = -((F.x + F.w / 2) / cw * 2 - 1); pr[9] = (F.y + F.h / 2) / ch * 2 - 1;
      const VPm = M4.mul(pr, M4.look(eye, c)), flick = 1 + 0.05 * Math.sin(this.t * 31) + 0.04 * Math.sin(this.t * 47.3), one = this.one || (this.one = M4.one());

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let u = P.main.u; gl.useProgram(P.main.p); gl.uniformMatrix4fv(u.VP, false, VPm); gl.uniform3fv(u.eye, eye); gl.uniform1f(u.green, v.green);
      for (const q of m.parts) {
        if (q.show && !q.show(v)) continue; if (q.blur && m.piston && v.disc > 0.6) continue;
        gl.uniformMatrix4fv(u.M, false, q.turn ? q.turn(v) || one : one); gl.uniform1f(u.heat, (q.heat * v.heat * 0.6 + (q.warm ? q.warm(v) : 0)) * flick); gl.uniform1f(u.fill, q.fill); gl.uniform1f(u.weight, q.blur && !m.piston ? q.weight * (1 - 0.5 * v.n1) : q.weight); gl.uniform1f(u.part, q.part);
        if (q.flare) gl.uniform4f(u.flare, q.flare[0], q.flare[1], mix(-0.11, 0.15, v.ab), 0); else gl.uniform4f(u.flare, 0, 1, 0, 0); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0);
      }
      gl.disable(gl.DEPTH_TEST); const hot = v.heat > 0.02 || v.fire > 0.02;
      if (hot) {
        u = P.blur.u; gl.useProgram(P.blur.p); gl.bindVertexArray(this.empty); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.A, 0); const S = this.soft;
        const go = (src, to, dx, dy, first) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(u.d, dx, dy); gl.uniform1f(u.first, first); gl.drawArrays(gl.TRIANGLES, 0, 3); };
        go(this.tex[1], S[0], 1.5 / W, 1.5 / H, 1); go(S[0].t, S[1], 1 / S[0].w, 0, 0); go(S[1].t, S[0], 0, 1 / S[0].h, 0); go(S[0].t, S[2], 1 / S[2].w, 0, 0); go(S[2].t, S[3], 0, 1 / S[2].h, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); u = P.edge.u; gl.useProgram(P.edge.p);
      ['A', 'B', 'D'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.uniform1i(u[n], i); }); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.lw, Math.max(0.75, this.k * 0.5)); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      if (hot) { u = P.glow.u; gl.useProgram(P.glow.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.soft[0].t); gl.uniform1i(u.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.soft[3].t); gl.uniform1i(u.A2, 1); gl.uniform1f(u.amount, 0.85 * flick); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      const use = p => { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.VP, false, VPm); if (p.u.D) gl.uniform1i(p.u.D, 2); if (p.u.px) gl.uniform2f(p.u.px, 2 / W, 2 / H); return p.u; };
      this.air(use);
      if (m.disc && v.disc > 0.01) { u = use(P.disc); gl.uniform4f(u.at, m.disc[0], m.disc[1], m.disc[2], 0); gl.uniform1f(u.ang, -(v.fan || 0)); gl.uniform1f(u.fast, smooth(200, 1500, v.rpm)); gl.uniform1f(u.amount, v.disc); gl.uniform1f(u.seg, TAU / (m.blades || 4)); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (m.plume && v.ab + v.green > 0.01) { const ab = Math.max(v.ab, v.green * 0.35);
        u = use(P.plume); gl.uniform3fv(u.eye, eye); gl.uniform1f(u.t, this.t); gl.uniform1f(u.green, v.green); gl.uniform4f(u.at, m.plume.x, m.plume.r * mix(0.92, 1.12, ab), m.plume.len * (0.35 + 0.65 * ab), (0.45 + 0.75 * ab) * Math.min(1, ab * 20)); gl.bindVertexArray(this.hull.vao);
        for (const l of [1, 0.72, 0.45, 0.22]) { gl.uniform1f(u.layer, l); gl.drawElements(gl.TRIANGLES, this.hull.n, gl.UNSIGNED_INT, 0); }
      }
      if (this.puffs.length) {
        let n = 0; const d = this.puffData; this.puffs = this.puffs.filter(p => (p.t += dt) < p.d);
        for (const p of this.puffs) { const a = p.t / p.d; p.x += p.u * dt; p.y += p.v * dt; p.z += p.w * dt; p.s += (p.smoke ? 0.34 : 0.1) * dt; d.set([p.x, p.y, p.z, p.s, ...(p.smoke ? [0.62, 0.64, 0.68] : [1.6, 0.8, 0.3]), p.a * (1 - a) * Math.min(1, a * 8)], n * 8); n++; }
        u = use(P.puff); gl.uniform1f(u.asp, W / H); gl.bindVertexArray(this.puffVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      }
    }

    air(use) {
      const { gl, m, v } = this, S = this.streak, o = this._o || (this._o = [0, 0, 0, 0]); let n = 0;
      const at = (g, s, q, th) => { // place on the path: x, y, z, heat
        const d = clamp(s, 0, 1) * g.len, A = g.at; let i = 1; while (i < A.length - 1 && A[i] < d) i++; const t = (d - A[i - 1]) / (A[i] - A[i - 1]), a = g.p[i - 1], b = g.p[i], r = mix(mix(a[1], a[2], q), mix(b[1], b[2], q), t);
        o[0] = mix(a[0], b[0], t); o[1] = r * Math.cos(th) + mix(a[4] || 0, b[4] || 0, t); o[2] = r * Math.sin(th); o[3] = mix(a[3], b[3], t); return o;
      };
      const force = m.piston ? [v.n2, v.n1 * v.n1 * 0.55] : [Math.min(1, v.n1 * 1.7), Math.min(1, v.n1 * 1.5 + v.n2 * 0.25)];
      for (const [gi, th, q, s0, sp] of m.lanes) {
        const g = m.air[gi], f = force[gi]; if (f < 0.01) continue; const s = (s0 + v.flow[gi] * sp) % 1, l = (0.012 + 0.075 * f * f) * (g.wash ? 1.3 : 1), k = n * 10, rev = !m.piston && gi === 0 ? v.rev : 0;
        if (rev > 0.05 && g.p[0][0] + s * 9.4 > -0.3) continue; // reversed: the cold stream leaves through the gap
        const p = at(g, s, q, th); S[k] = p[0]; S[k + 1] = p[1]; S[k + 2] = p[2]; const h = p[3] * (m.piston ? v.heat : Math.min(1, v.heat * 1.4)), r = at(g, s + l, q, th); S[k + 3] = r[0]; S[k + 4] = r[1]; S[k + 5] = r[2];
        const a = Math.min(1, s * 9) * Math.min(1, (1 - s) * 5) * f * (g.wash ? 0.42 : mix(0.36, 0.62, h)); S[k + 6] = mix(0.50, 1.0, h); S[k + 7] = mix(0.68, 0.47, h); S[k + 8] = mix(0.86, 0.14, h); S[k + 9] = a; n++;
      }
      if (v.rev > 0.05) for (let i = 0; i < 260 && n < 1000; i++) { // out through the cascades, forwards and outwards
        const [, th, , s0, sp] = m.lanes[i], s = (s0 + v.flow[0] * sp * 2.2) % 1, k = n * 10, f = force[0] * v.rev, X = z => { S[k + z] = -0.18 - 1.9 * (s + (z ? 0.11 : 0)); const r = 1.55 + 1.7 * Math.sqrt(s + (z ? 0.11 : 0)); S[k + z + 1] = r * Math.cos(th); S[k + z + 2] = r * Math.sin(th); }; X(0); X(3); S[k + 6] = 0.62; S[k + 7] = 0.8; S[k + 8] = 0.98; S[k + 9] = f * 0.95 * Math.min(1, s * 9) * (1 - s); n++;
      }
      if (!n) return; const u = use(this.P.air); gl.uniform1f(u.w, 0.62 * this.k); gl.bindVertexArray(this.airVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.airBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S, 0, n * 10); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  }

  window.EngineView = EngineView;
})();
