// The view from where you stand: night, a runway, and the whole aircraft as a line drawing in the look of the engines.
// World: x along the runway, y up, z to the right, metres. You stand at 0, 0.
window.Hulls = {};
(() => {
  'use strict';
  const { PI, TAU, mix, clamp, M4, Mesh } = Geo, NEAR = 0.8, FAR = 6000;

  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 e; uniform mat4 VP,M; out vec3 N,W; out float id;
  void main(){ vec4 w=M*vec4(p,1.); W=w.xyz; N=mat3(M)*n; id=e.x; gl_Position=VP*w; }`;
  // moonlight from above, a trace of light from the ground, and the fire of the aircraft's own burners
  const FS = `#version 300 es
  precision highp float; in vec3 N,W; in float id; uniform vec3 eye,moon,fireA,fireB,aft; uniform float fill,weight,warm,part,gloss,ab,lift;
  layout(location=0) out vec4 A; layout(location=1) out vec4 B;
  vec3 hot(float h){ return vec3(1.7,.42,.07)*h+vec3(1.6,1.0,.38)*max(h-.8,0.); }
  float glow(vec3 P,vec3 n){ float s=0.; for(int k=0;k<4;k++){ vec3 d=P+aft*(.4+float(k)*1.7)-W; float r=length(d); s+=max(0.,dot(n,d/r)*.8+.2)/(1.+r*r*.55)*(1.-float(k)*.2); } return s; }
  void main(){ vec3 V=normalize(eye-W), n=normalize(N); if(dot(n,V)<0.) n=-n;
    float l=dot(n,moon)*.5+.5, t=l<.38?.42:(l<.62?.68:(l<.82?.95:1.3));
    vec3 c=vec3(.90,.96,1.06)*fill*t*lift+hot(warm*ab)*.62; float g=glow(fireA,n)+glow(fireB,n); g=floor(g*7.+.5)/7.*.6+g*.4; c+=vec3(1.,.42,.12)*g*ab*(.30+fill*.9)*(1.-.8*gloss);
    if(gloss>.5){ vec3 h=reflect(-V,n); c+=vec3(.5,.6,.75)*(smoothstep(.55,.6,h.y)*.10+smoothstep(.93,.95,dot(h,moon))*.5); }
    A=vec4(n*.5+.5,fract(id*.83+part*.377)); B=vec4(c,weight); }`;
  const VQ = `#version 300 es
  out vec2 uv; void main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=q; gl_Position=vec4(q*2.-1.,0.,1.); }`;
  const LIN = `float lin(float d){ return ${NEAR.toFixed(2)}*${FAR.toFixed(1)}/(${FAR.toFixed(1)}-d*${(FAR - NEAR).toFixed(2)}); }`;
  const FE = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A,B,D; uniform vec2 px; uniform float lw,ink; out vec4 o; ${LIN}
  void main(){ vec2 h=px*lw; vec4 a0=texture(A,uv-vec2(h.x,0.)),a1=texture(A,uv+vec2(h.x,0.)),a2=texture(A,uv-vec2(0.,h.y)),a3=texture(A,uv+vec2(0.,h.y));
    vec4 b=texture(B,uv); float d0=lin(texture(D,uv-vec2(h.x,0.)).r),d1=lin(texture(D,uv+vec2(h.x,0.)).r),d2=lin(texture(D,uv-vec2(0.,h.y)).r),d3=lin(texture(D,uv+vec2(0.,h.y)).r),q=texture(D,uv).r,d=lin(q);
    float idd=step(.012,abs(a0.a-a1.a)+abs(a2.a-a3.a)), nd=smoothstep(.62,1.,distance(a0.xyz,a1.xyz)+distance(a2.xyz,a3.xyz)); bool bg=q>.99999;
    float m=min(d,min(min(d0,d1),min(d2,d3))), dd=smoothstep(.20,.42,abs(d0+d1-2.*d)+abs(d2+d3-2.*d)), sil=step(FARR,max(max(d0,d1),max(d2,d3)))*(bg?0.:1.)+(bg?1.-step(FARR,m):0.);
    float w=max(b.a,max(max(texture(B,uv-vec2(h.x,0.)).a,texture(B,uv+vec2(h.x,0.)).a),max(texture(B,uv-vec2(0.,h.y)).a,texture(B,uv+vec2(0.,h.y)).a))*.55);
    float e=max(min(1.,sil)*min(1.,w*1.8),max(max(idd*.62,dd*.85),nd*.7)*w)*ink; vec3 warm=max(b.rgb-.25,0.); vec3 c=mix(b.rgb,vec3(.91,.9,.86)+warm*.6,clamp(e,0.,1.)*.92); float al=max(bg?0.:1.,e); o=vec4(c*al,al); }`.replace(/FARR/g, (FAR * 0.9).toFixed(1));

  // sky, hills, field and runway in one picture, worked out per pixel from the direction you look
  const FW = `#version 300 es
  precision highp float; in vec2 uv; uniform vec3 eye,right,up,fwd,fireA,fireB,aft; uniform vec2 tan2,px; uniform float ab,rz,seed; out vec4 o;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n1(float x,float n){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); float j=i+1.; if(j>n-.5) j=0.; if(i>n-.5) i=0.; return mix(h1(vec2(i,seed+n)),h1(vec2(j,seed+n)),f); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
  // thin high clouds in the moonlight
  float veil(vec3 d){ vec2 p=d.xz/(d.y+.10)*vec2(1.5,2.6)+vec2(31.7,12.3); p+=1.3*n2(p*.7); float s=0.,a=.5; for(int k=0;k<5;k++){ s+=a*n2(p); p=p*2.13+vec2(7.1,3.3); a*=.5; } return smoothstep(.44,.80,s); }
  float ridge(float a){ a=a/6.2831853+.5; return .012+.030*n1(a*31.,31.)+.016*n1(a*82.,82.)+.005*n1(a*258.,258.); }
  float band(float c,float w,float f){ return clamp((w*.5+f*.5-abs(c))/f,0.,1.)*min(1.,w/f); }
  void main(){ vec2 q=(uv*2.-1.)*tan2; vec3 d=normalize(fwd+right*q.x+up*q.y); float pix=2.*tan2.y*px.y, el=asin(clamp(d.y,-1.,1.)), az=atan(d.z,d.x); vec3 c;
    float rg=ridge(az), haze=exp(-abs(el)*9.); vec3 sky=mix(vec3(.052,.066,.092),vec3(.024,.030,.043),smoothstep(0.,.9,el))+vec3(.050,.040,.034)*haze*(.55+.45*cos(az-.25));
    if(el>0.){ c=sky; vec2 g=vec2(az*cos(el)*46.,el*46.), i=floor(g); float s=h1(i+3.7); if(s>.80){ vec2 k=i+.2+.6*vec2(h1(i+1.3),h1(i+9.1)); float r=length(g-k)/46./pix, m=pow((s-.80)/.20,5.); c+=vec3(.80,.87,1.)*(.10+.75*m)*exp(-r*r/(1.4+m*2.2))*smoothstep(rg,.22,el); }
      if(el>rg){ float v=veil(d); c=mix(c,vec3(.085,.100,.128),v*.9*smoothstep(0.,.10,el)*(1.-.35*smoothstep(.5,1.4,el))); }
      if(el<rg) c=mix(vec3(.030,.036,.046),vec3(.046,.055,.070),smoothstep(0.,rg,el)); float e=abs(el-rg)/pix; c=mix(c,vec3(.44,.45,.45),.62*clamp(1.3-e*.55,0.,1.)); }
    else { float t=eye.y/max(-d.y,1e-5); vec3 P=eye+d*t; float f=t*pix, fx=max(f/max(-d.y,.002)*abs(d.x)+f,1e-3), fz=max(f/max(-d.y,.002)*abs(d.z)+f,1e-3), Z=P.z-rz, run=band(Z,45.,fz), far=exp(-t/1500.);
      c=mix(vec3(.027,.033,.038),vec3(.038,.044,.053),run); float ed=band(abs(Z)-22.,.9,fz), dash=band(Z,.9,fz)*clamp((18.+fx*.5-abs(mod(P.x,60.)-30.))/fx,0.,1.), joint=band(mod(P.x,7.5)-3.75,.05,fx)*run*exp(-t/60.);
      c=mix(c,vec3(.62,.62,.59),max(ed,dash)*.62*(.25+.75*far)); c+=joint*.03; c=mix(c,vec3(.046,.055,.070),1.-exp(-t/2600.));
      float g=0., sp=0.; vec3 R=vec3(d.x,-d.y,d.z); for(int k=0;k<5;k++) for(int j=0;j<2;j++){ vec3 L=(j==0?fireA:fireB)+aft*(.5+float(k)*1.8)-P; L.y=max(L.y,.25); float r=length(L); g+=L.y/r/(r*r)*(1.-float(k)*.17); vec3 u=normalize(L); vec2 m=vec2(dot(u-R,normalize(vec3(-d.z,0.,d.x))),u.y-R.y); sp+=exp(-m.x*m.x*900.-m.y*m.y*26.)*(1.-float(k)*.17); }
      vec3 lit=vec3(1.,.42,.12)*ab*(g*(9.+13.*run)+sp*run*.050); c+=lit/(1.+max(lit.r-.25,0.)*1.1); }
    float dn=(h1(gl_FragCoord.xy+seed)-.5)/255.; o=vec4(c+dn,1.); }`;

  // exhaust flame: nested hulls, brighter the longer the eye looks through the gas; knots where the pressure waves cross
  const VP_ = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; uniform mat4 VP,M; uniform vec4 at; uniform float layer; out vec3 N,W; out float u;
  void main(){ u=p.x; float r=at.x*layer*(1.+.10*sin(u*9.)*(1.-u)+.10*u-.62*u*u*u); vec4 w=M*vec4(-u*at.y,p.yz*r,1.); N=mat3(M)*vec3(-.10*u,n.yz); W=w.xyz; gl_Position=VP*w; }`;
  const FP = `#version 300 es
  precision highp float; in vec3 N,W; in float u; uniform vec3 eye; uniform vec4 at; uniform float layer,t; uniform sampler2D D; uniform vec2 px; out vec4 o;
  void main(){ if(W.y<.03||texture(D,gl_FragCoord.xy*px).r<gl_FragCoord.z-1e-7) discard; float nv=abs(dot(normalize(N),normalize(eye-W))), x=u*at.y, cell=fract(x/1.02+.08), k=exp(-pow((cell-.5)/(.11+.20*(1.-layer)),2.)), far=exp(-u*2.5);
    float f=.90+.10*sin(t*61.+x*5.)*sin(t*37.-x*3.); vec3 c=mix(vec3(.50,.50,1.),vec3(1.,.47,.17),smoothstep(.02,.36,u))*far*.40+(layer<.6?vec3(1.,.86,.68)*k*far*.55:vec3(1.,.52,.22)*k*far*.22);
    c*=pow(nv,1.3)*f*at.w*smoothstep(1.,.65,u); o=vec4(c,0.); }`;

  // Cloud around the aircraft: behind the thickest part the air gets thin and cold for a moment, its moisture turns to mist, and at the shock near the tail it is gone again
  const FV = `#version 300 es
  precision highp float; in vec2 uv; uniform vec3 eye,right,up,fwd,moon,fireA,fireB; uniform vec4 at; uniform vec2 tan2; uniform float t,amount,ab; uniform sampler2D D; out vec4 o; ${LIN}
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float h3(vec3 p){ return h1(p.xy+p.z*vec2(17.31,5.73)); }
  float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 k=vec2(0.,1.); return mix(mix(mix(h3(i),h3(i+k.yxx),f.x),mix(h3(i+k.xyx),h3(i+k.yyx),f.x),f.y),mix(mix(h3(i+k.xxy),h3(i+k.yxy),f.x),mix(h3(i+k.xyy),h3(i+k.yyy),f.x),f.y),f.z); }
  // everything as seen from the aircraft: x ahead, y up, z right
  void main(){ vec2 q=(uv*2.-1.)*tan2; vec3 d=fwd+right*q.x+up*q.y; float len=length(d); d/=len; vec3 c0=vec3(at.x-at.y*.6,.1,0.)-eye; float m=dot(c0,d), h=m*m-dot(c0,c0)+at.w*at.w*1.55; if(h<=0.) discard;
    h=sqrt(h); float a=max(0.,m-h), b=min(m+h,lin(texture(D,uv).r)*len); if(b<=a) discard; const int N=30; float st=(b-a)/float(N), s=a+st*h1(gl_FragCoord.xy*.37+fract(t)*7.), T=1.; vec3 c=vec3(0.);
    for(int k=0;k<N;k++,s+=st){ vec3 p=eye+d*s; float u=(at.x-p.x)/at.y; if(u<=0.||u>=1.06) continue; vec2 w=vec2(p.y/.8,p.z); float R=mix(at.z,at.w,pow(min(u,1.),.72)), r=length(w)/R; if(r>1.15) continue;
      float n=n3(vec3(p.x*.55+t*31.,w*1.5))*.62+n3(vec3(p.x*1.4+t*67.,w*3.7))*.38, e=r+(n-.5)*.26;
      float den=(exp(-pow((e-.80)/.15,2.))*1.0+.20*smoothstep(1.,.5,e)+smoothstep(.80,.985,u)*smoothstep(1.02,.55,e)*smoothstep(.12,.42,r)*.75)*smoothstep(.03,.62,u)*smoothstep(1.06,.985,u)*(.35+1.3*n);
      float al=1.-exp(-den*st*amount*.62); vec3 A=fireA-p,B=fireB-p, nn=normalize(vec3(.4,w.x/max(length(w),.01),w.y/max(length(w),.01))); float g=1./(1.+dot(A,A)*.55)+1./(1.+dot(B,B)*.55);
      c+=T*al*(vec3(.52,.60,.73)*(.38+.62*clamp(dot(nn,moon)*.55+.45,0.,1.))+vec3(1.,.46,.17)*g*ab*.95); T*=1.-al; if(T<.03) break; }
    o=vec4(c,1.-T); }`;

  // lamps: round, never smaller than a pixel, with a faint halo
  const VL = `#version 300 es
  layout(location=0) in vec4 a; layout(location=1) in vec4 col; uniform mat4 VP; uniform vec2 px; uniform float unit; out vec3 c; out vec2 q; out float R;
  void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec4 p=VP*vec4(a.xyz,1.); float r=a.w*unit/p.w, s=max(r,1.15); R=6.; c=col.rgb*col.a*min(1.,pow(r/s,.55)); gl_Position=p+vec4(q*s*R*2.*px*p.w,0.,0.); }`;
  const FL = `#version 300 es
  precision highp float; in vec3 c; in vec2 q; in float R; uniform sampler2D D; uniform vec2 px; uniform float hide; out vec4 o; void main(){ if(hide>.5&&texture(D,gl_FragCoord.xy*px).r<gl_FragCoord.z) discard; float r=length(q)*R; float a=smoothstep(1.35,.55,r)+.16*exp(-r*r*.16)*smoothstep(R,R*.6,r); o=vec4(c*a+vec3(.5)*c*smoothstep(.8,.1,r),0.); }`;

  const FG = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A; uniform vec2 d; uniform float first; out vec4 o;
  void main(){ vec3 c=vec3(0.); if(first>.5){ for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec3 b=texture(A,uv+(vec2(float(i),float(j))-1.5)*d).rgb; c+=b*smoothstep(.16,.60,b.r-b.b*.72); } o=vec4(c/16.,1.); return; }
    float s=0.; for(int i=-11;i<=11;i++){ float w=exp(-float(i*i)/30.); c+=texture(A,uv+float(i)*d).rgb*w; s+=w; } o=vec4(c/s,1.); }`;
  const FC = `#version 300 es
  precision highp float; in vec2 uv; uniform sampler2D A,A1,A2; uniform float amount; uniform vec2 px; out vec4 o; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  void main(){ vec3 c=texture(A,uv).rgb+(texture(A1,uv).rgb*.55+texture(A2,uv).rgb*.80)*amount; float m=max(c.r,max(c.g,c.b)); c=c/(1.+max(0.,m-1.)*.6); c=mix(c,vec3(1.,.91,.76),smoothstep(1.15,3.6,m)*.85); o=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,1.); }`;

  class FlightView {
    constructor(cv) {
      this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser has no WebGL 2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
      const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.slice(0, 200)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
      this.P = { main: prog(VS, FS), edge: prog(VQ, FE), world: prog(VQ, FW), plume: prog(VP_, FP), cone: prog(VQ, FV), lamp: prog(VL, FL), blur: prog(VQ, FG), out: prog(VQ, FC) }; this.empty = gl.createVertexArray(); this.W = this.H = 0;
      const hull = new Mesh(), prof = []; for (let k = 0; k <= 60; k++) prof.push([k / 60, 1]); hull.lathe(prof, 0, TAU, 48, 0); this.hull = this.upload(hull);
      this.lampBuf = gl.createBuffer(); this.lampVao = gl.createVertexArray(); gl.bindVertexArray(this.lampVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lampBuf); for (const [l, o] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
    }
    upload(m) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); return { vao, n: m.i.length }; }
    // the airfield across the runway: tower, three hangars, a mast
    field(rz) {
      const m = new Mesh(), lamps = [], box = (x, z, w, d, h, id) => { m.extrude([[0, z - d / 2], [h, z - d / 2], [h, z + d / 2], [0, z + d / 2]], x - w / 2, x + w / 2, id); };
      const S = rz < 0 ? 1 : -1, Z = rz * S - 210, first = m.n; for (const [k, x] of [-60, 0, 60].entries()) { const X = 250 + x, pts = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14; pts.push([9 + 5.5 * Math.sin(a), 25 * Math.cos(a)]); } const at = m.n; m.extrude([[0, 25], ...pts, [0, -25]], -22, 22, 0.2 + k * 0.2).place(M4.mul(M4.move(X, 0, Z - 26), M4.rotY(PI / 2)), at); for (let i = 0; i < 6; i++) box(X - 20 + i * 8, Z - 3.6, 7.9, 0.5, 10.5, 0.1 + i % 2 * 0.3); lamps.push([[X, 12.4, Z - 2.5], 0.35, [1, 0.72, 0.38], 0.9]); }
      const T = [96, Z - 6]; box(T[0], T[1], 6, 6, 24, 0.15); box(T[0], T[1], 9.5, 9.5, 1.2, 0.5); const ring = (r, y) => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [T[0] + r * Math.cos((i + 0.5) * PI / 4), y, T[1] + r * Math.sin((i + 0.5) * PI / 4)]), wall = (a, b, id) => { for (let i = 0; i < 8; i++) { const q = m.n, n = [Math.cos((i + 1) * PI / 4), 0, Math.sin((i + 1) * PI / 4)]; for (const p of [a[i], b[i], a[i + 1], b[i + 1]]) m.vert(p, n, id + i % 2 * 0.2); m.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } };
      wall(ring(4.6, 24), ring(5.2, 25), 0.3); wall(ring(5.2, 25), ring(6.0, 28.4), 0.55); wall(ring(6.4, 28.4), ring(6.2, 29.4), 0.1); wall(ring(6.2, 29.4), ring(0.3, 30.2), 0.8); box(T[0], T[1], 0.25, 0.25, 36, 0.9); for (let i = 0; i < 9; i++) lamps.push([[T[0] - 4 + i, 26.6, T[1] + 6.2], 0.16, [1, 0.78, 0.46], 0.55]); lamps.push([[T[0], 36.2, T[1]], 0.3, [1, 0.12, 0.08], 0.9]); box(170, Z - 8, 40, 14, 6, 0.4); for (let i = 0; i < 8; i++) if (i !== 2 && i !== 5) lamps.push([[154 + i * 4.6, 3.6, Z - 0.8], 0.16, [1, 0.78, 0.46], 0.5]);
      if (S < 0) { for (let k = first * 8; k < m.v.length; k += 8) { m.v[k + 2] *= -1; m.v[k + 5] *= -1; } for (const l of lamps) l[0][2] *= -1; } // the runway may lie on either side
      this.place = { rz, lamps, parts: [Object.assign(this.upload(m), { fill: 0.075, weight: 0.42, gloss: 0, part: 40 })] };
    }
    load(id) { this.m = Hulls[id](); this.m.parts.forEach((q, k) => Object.assign(q, this.upload(q.m), { part: k, m: null })); }
    size(w, h) {
      if (w === this.W && h === this.H) return; const gl = this.gl; if (this.tex) { [...this.tex, this.sum, ...this.soft.map(q => q.t)].forEach(t => gl.deleteTexture(t)); [this.fb, this.sumFb, ...this.soft.map(q => q.f)].forEach(f => gl.deleteFramebuffer(f)); } this.W = this.cv.width = w; this.H = this.cv.height = h;
      const mk = (a, b, i, f, t, s) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, a, b, 0, f, t, null); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, s); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return x; }, fb = (...t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach(([a, x]) => gl.framebufferTexture2D(gl.FRAMEBUFFER, a, gl.TEXTURE_2D, x, 0)); return f; };
      this.tex = [mk(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST), mk(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.NEAREST), mk(w, h, gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT, gl.NEAREST)]; this.fb = fb([gl.COLOR_ATTACHMENT0, this.tex[0]], [gl.COLOR_ATTACHMENT1, this.tex[1]], [gl.DEPTH_ATTACHMENT, this.tex[2]]); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.sum = mk(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); this.sumFb = fb([gl.COLOR_ATTACHMENT0, this.sum]); this.soft = [6, 6, 24, 24].map(d => { const a = Math.ceil(w / d), b = Math.ceil(h / d), t = mk(a, b, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); return { t, f: fb([gl.COLOR_ATTACHMENT0, t]), w: a, h: b }; });
    }
    // o: eye, look (point), fov (degrees, vertical), pose (matrix of the aircraft), sweep 0..1, ab 0..1, t, runway (z of its middle), world (false = plain ground for checks), k = pixels per screen pixel
    draw(o) {
      const { gl, W, H, P, m } = this, pr = M4.persp(o.fov / 57.2958, W / H, NEAR, FAR), Vm = M4.look(o.eye, o.look), VP = M4.mul(pr, Vm), M = o.pose, one = M4.one(), k = o.k || 2, pt = (A, p) => [0, 1, 2].map(i => A[i] * p[0] + A[4 + i] * p[1] + A[8 + i] * p[2] + A[12 + i]);
      const ax = [Vm[0], Vm[4], Vm[8]], uy = [Vm[1], Vm[5], Vm[9]], fw = [-Vm[2], -Vm[6], -Vm[10]], noz = m.nozzles.map(n => pt(M, n)), aft = [-M[0], -M[1], -M[2]], ty = Math.tan(o.fov / 2 / 57.2958), v = { sweep: o.sweep, gear: o.gear === undefined ? 1 : o.gear }, ab = o.ab;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let u = P.main.u; gl.useProgram(P.main.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, o.eye); const mo = o.moon || [0.35, 0.80, -0.48], ml = Math.hypot(...mo); gl.uniform3fv(u.moon, mo.map(x => x / ml)); gl.uniform3fv(u.fireA, noz[0]); gl.uniform3fv(u.fireB, noz[1]); gl.uniform3fv(u.aft, aft); gl.uniform1f(u.ab, ab); gl.uniform1f(u.lift, o.lift || 1);
      for (const q of m.parts) { if (q.show && !q.show(v)) continue; gl.uniformMatrix4fv(u.M, false, q.turn ? M4.mul(M, q.turn(v)) : M); gl.uniform1f(u.fill, q.fill); gl.uniform1f(u.weight, q.weight); gl.uniform1f(u.warm, q.warm || 0); gl.uniform1f(u.gloss, q.gloss); gl.uniform1f(u.part, q.part); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0); }

      if (o.world !== false) { if (!this.place || this.place.rz !== o.runway) this.field(o.runway); gl.uniformMatrix4fv(u.M, false, one); gl.uniform1f(u.warm, 0); gl.uniform1f(u.lift, 1); for (const q of this.place.parts) { gl.uniform1f(u.fill, q.fill); gl.uniform1f(u.weight, q.weight); gl.uniform1f(u.gloss, 0); gl.uniform1f(u.part, q.part); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0); } }
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sumFb); gl.bindVertexArray(this.empty);
      if (o.world !== false) { u = P.world.u; gl.useProgram(P.world.p); gl.uniform3fv(u.eye, o.eye); gl.uniform3fv(u.right, ax); gl.uniform3fv(u.up, uy); gl.uniform3fv(u.fwd, fw); gl.uniform3fv(u.fireA, noz[0]); gl.uniform3fv(u.fireB, noz[1]); gl.uniform3fv(u.aft, aft); gl.uniform2f(u.tan2, ty * W / H, ty); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.ab, ab); gl.uniform1f(u.rz, o.runway); gl.uniform1f(u.seed, 4.1); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      else { gl.clearColor(0.043, 0.051, 0.063, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const unit = H / 2 / ty;
      const lamps = (list, hide = 0) => { if (!list.length) return; const d = new Float32Array(list.length * 8); list.forEach(([p, r, c, a], i) => d.set([...p, r, ...c, a], i * 8)); u = P.lamp.u; gl.useProgram(P.lamp.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.unit, unit); gl.uniform1f(u.hide, hide); gl.uniform1i(u.D, 2); gl.bindVertexArray(this.lampVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lampBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length); };
      const ahead = p => (p[0] - o.eye[0]) * fw[0] + (p[1] - o.eye[1]) * fw[1] + (p[2] - o.eye[2]) * fw[2] > 1;
      if (o.world !== false) { const L = []; for (let x = -1500; x <= 2400; x += 60) for (const s of [-1, 1]) L.push([[x, 0.4, o.runway + s * 24.5], 0.16, x > 1800 ? [1, 0.72, 0.30] : [1, 0.93, 0.80], 0.9]); for (let z = -22; z <= 22; z += 3) L.push([[2430, 0.4, o.runway + z], 0.16, [1, 0.10, 0.06], 0.9]); for (const [x, z, y] of o.masts || []) L.push([[x, y, z], 0.5, [1, 0.12, 0.08], 0.8]); lamps(L.filter(l => ahead(l[0]))); }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = P.edge.u; gl.useProgram(P.edge.p); ['A', 'B', 'D'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.uniform1i(u[n], i); }); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.lw, k * 0.5); gl.uniform1f(u.ink, o.ink === undefined ? 1 : o.ink); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (o.cone > 0.01 && m.cone) { const inn = (p, at = 0) => { const w = p.map((v, i) => v - at * M[12 + i]); return [0, 1, 2].map(k => w[0] * M[k * 4] + w[1] * M[k * 4 + 1] + w[2] * M[k * 4 + 2]); }; u = P.cone.u; gl.useProgram(P.cone.p); gl.uniform3fv(u.eye, inn(o.eye, 1)); gl.uniform3fv(u.right, inn(ax)); gl.uniform3fv(u.up, inn(uy)); gl.uniform3fv(u.fwd, inn(fw)); gl.uniform3fv(u.moon, inn(mo.map(x => x / ml))); gl.uniform3fv(u.fireA, m.nozzles[0]); gl.uniform3fv(u.fireB, m.nozzles[1]); gl.uniform4f(u.at, ...m.cone); gl.uniform2f(u.tan2, ty * W / H, ty); gl.uniform1f(u.t, (o.t || 0) % 100); gl.uniform1f(u.ab, ab); gl.uniform1f(u.amount, o.cone); gl.uniform1i(u.D, 2); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.blendFunc(gl.ONE, gl.ONE);
      if (ab > 0.01) { u = P.plume.u; gl.useProgram(P.plume.p); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, o.eye); gl.uniform1f(u.t, o.t || 0); gl.uniform1i(u.D, 2); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform4f(u.at, m.plume.r * mix(0.92, 1.06, ab), m.plume.len * (0.35 + 0.65 * ab), 0, 0.5 + 0.8 * ab); gl.bindVertexArray(this.hull.vao); for (const n of m.nozzles) { gl.uniformMatrix4fv(u.M, false, M4.mul(M, M4.move(...n))); for (const l of [1, 0.72, 0.45, 0.22]) { gl.uniform1f(u.layer, l); gl.drawElements(gl.TRIANGLES, this.hull.n, gl.UNSIGNED_INT, 0); } } }
      if (o.world !== false) lamps(this.place.lamps.filter(l => ahead(l[0])), 1);
      if (ab > 0.02) { const L = noz.map(p => { const d = o.eye.map((v, i) => v - p[i]), l = Math.hypot(...d), c = Math.max(0, (d[0] * aft[0] + d[1] * aft[1] + d[2] * aft[2]) / l); return [p.map((v, i) => v + d[i] / l * 0.6), 0.34, [1.7, 0.95, 0.5], ab * c * c * Math.min(1, l / 260)]; }).filter(l => l[3] > 0.01 && ahead(l[0])); lamps(L, 1); } // looking into the fire from far behind
      if (o.lamps !== false) lamps(m.lamps.filter(l => !l[2] || l[2](o.sweep)).map(([p, c]) => { const w = pt(M, p), d = [0, 1, 2].map(i => o.eye[i] - w[i]), l = Math.hypot(...d); return [w.map((x, i) => x + d[i] / l * 0.25), 0.07, c, 0.9]; }).filter(l => ahead(l[0])), 1); gl.disable(gl.BLEND);

      u = P.blur.u; gl.useProgram(P.blur.p); gl.bindVertexArray(this.empty); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.A, 0); const S = this.soft, go = (src, to, dx, dy, first) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(u.d, dx, dy); gl.uniform1f(u.first, first); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      go(this.sum, S[0], 1.5 / W, 1.5 / H, 1); go(S[0].t, S[1], 1 / S[0].w, 0, 0); go(S[1].t, S[0], 0, 1 / S[0].h, 0); go(S[0].t, S[2], 1 / S[2].w, 0, 0); go(S[2].t, S[3], 0, 1 / S[2].h, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); u = P.out.u; gl.useProgram(P.out.p); [this.sum, S[0].t, S[3].t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(u.A, 0); gl.uniform1i(u.A1, 1); gl.uniform1i(u.A2, 2); gl.uniform1f(u.amount, 0.9); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  window.FlightView = FlightView;
})();
