/* 百年星光 · 春節首頁
   畫面全部畫在一張 canvas 上：夜空與湖、煙花、銅與玻璃的時間膠囊、602 個名字、賀卡。
   賀卡的文字只放在連結的 # 後面，不會送到任何伺服器，也不留存。 */
(() => {
'use strict';
const $ = i => document.getElementById(i), cv = $('v'), cx = cv.getContext('2d'), gc = document.createElement('canvas');
const gl = gc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const JP = document.documentElement.dataset.site === 'japan', KEY = JP ? 'kansai-guide-language' : 'lc-lang';
const img = s => { const i = new Image; i.src = s; return i };
const BG = img('bg.jpg'), BACK = img('back.webp'), FRONT = img('front.webp'), LID = img('lid.webp'), DIG = img('digits.png');
const cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }, mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
let R = Math.random;

/* ---------- 語言 ---------- */
const L = window.NY_LANG, D = {};                       // D: 目前語言的里程碑說明
let lang = 'zh', S = L.zh;
const say = (k, n) => S[k].replace('{n}', n);
const SERIF = { zh: '"Noto Serif TC","Songti TC","PMingLiU"', ja: '"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho"', ko: '"Noto Serif KR","AppleMyungjo","Batang"' };
const serif = () => (SERIF[lang] || '"CG","Noto Serif"') + ',serif';

/* ---------- 狀態 ---------- */
let MS = [], TR = {}, idx = 0, yaw = .3, vy = 0, goal = null, mode = 'cap', FT = 1, LV = .5, lid = 0, zF = 0, zC = 0, playing = false;
let W = 1, HH = 1, dpr = 1, cap = 2, recording = false, year = 1928, glint = 0, hello = 0, show = 0, showT = 0;
const card = { t: '', w: '', n: 'Ludwig Cheung', own: false, from: false };   // own: 訪客自己寫的, from: 朋友寄來的

const NAMES = [['HARTLEY', '拉爾夫·哈特利', 'Ralph Hartley'], ['TURING', '艾倫·圖靈', 'Alan Turing'], ['McCULLOCH & PITTS', '麥卡洛克與皮茨', 'Warren McCulloch, Walter Pitts'], ['SHANNON', '克勞德·香農', 'Claude Shannon'], ['McCARTHY', '約翰·麥卡錫', 'John McCarthy'], ['ROSENBLATT', '法蘭克·羅森布拉特', 'Frank Rosenblatt'], ['HINTON', '傑佛瑞·辛頓', 'Geoffrey Hinton'], ['CORTES & VAPNIK', '科爾特斯與瓦普尼克', 'Corinna Cortes, Vladimir Vapnik'], ['LECUN', '楊立昆', 'Yann LeCun'], ['BENGIO', '約書亞·本吉奧', 'Yoshua Bengio'], ['KAIMING HE', '何愷明', 'Kaiming He'], ['HASSABIS', '德米斯·哈薩比斯', 'Demis Hassabis'], ['VASWANI', '阿希什·瓦斯瓦尼', 'Ashish Vaswani']];
const PAL = [[1, .74, .32], [1, .20, .20], [1, .50, .22], [1, .42, .60], [.34, 1, .66], [1, .90, .66], [1, .30, .44], [1, .62, .20]];

/* ---------- 一台相機：靜態圖層就是用它算的，1080 x 1920 的設計座標 ---------- */
const L0 = Math.hypot(.5, 6), Zy = .5 / L0, Zz = -6 / L0, Yy = 6 / L0, Yz = .5 / L0, FC = 2560;
const pj = (x, y, z) => { const dy = y - .75, dz = z - 6, k = FC / (dy * Zy + dz * Zz); return [540 + k * x, 960 - k * (dy * Yy + dz * Yz), k] };
const TH = [{ R: .432, em: .0636, al: 1, w: 1, px: 40 }, { R: .436, em: .0263, al: .80, w: 1, px: 18 }, { R: .325, em: .0427, al: .46, w: -.9, px: 27 }, { R: .205, em: .0300, al: .30, w: 1.8, px: 20 }];
let K = 1, OX = 0, OY = 0, dockTop = 0;
const X = x => OX + K * x, Y = y => OY + K * y;

/* ---------- 顯示卡上的三種光：膠囊裡的光點、煙花的火花、用火花寫的名字 ---------- */
const POS = 'gl_Position=vec4(P.x/res.x*2.-1.,1.-P.y/res.y*2.,0.,1.);';
const VS_CAP = `attribute vec4 p;attribute vec4 c;attribute float w;uniform vec2 res,o;uniform float K,yaw,T,lv,g;varying vec3 v;
void main(){float a=p.z+yaw*w+T*.12*w,y=p.y;if(w>2.5)y=.485+1.41*fract((p.y-.485)/1.41+T*.014*(.4+p.w));vec3 q=vec3(p.x*sin(a),y,p.x*cos(a));float dy=q.y-.75,dz=q.z-6.,k=2560./(dy*${Zy}+dz*${Zz});
 vec2 P=o+K*vec2(540.+k*q.x,960.-k*(dy*${Yy}+dz*${Yz}));${POS}
 float lit=1.-smoothstep(lv-.04,lv+.04,y);lit*=.55+.5*sin(T*(1.2+p.w*3.)+p.w*103.);lit*=mix(.28,1.,smoothstep(-.35,.6,cos(a)));float run=.5+.5*cos(6.2832*((y-.485)*2.2-T*.42));if(w<2.5)lit*=.8+1.5*pow(run,8.);lit*=1.+1.6*exp(-abs(lv-y)*18.)*step(lv,1.8);
 float s=c.w*K*k/470.;float m=max(s,1.5);lit*=s*s/(m*m);gl_PointSize=m*2.2;v=c.rgb*lit*g;if(lit<.004)gl_Position=vec4(9.);}`;
const FS_DOT = `precision mediump float;varying vec3 v;void main(){vec2 u=gl_PointCoord*2.-1.;float d=max(0.,1.-dot(u,u));gl_FragColor=vec4(v*d*d,0.);}`;
const FS_GEM = `precision mediump float;varying vec3 v;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);gl_FragColor=vec4(v*(exp(-d*15.)+.11*max(0.,1.-d)*exp(-d*2.2)),0.);}`;
// 一顆火花：d 是方向，d.w 是隨機數；ty 0 牡丹 1 環與心 2 雙色 3 垂柳 4 閃爍 5 噴泉
const SPARK = `attribute vec4 d;uniform vec2 res,o;uniform float t,R,G,tl,L,px,ty,tilt,den;uniform vec3 c1,c2;
vec3 dir;float sp,life;vec3 col;
void pick(){dir=d.xyz;sp=.88+.16*d.w;col=c1;life=L*(.80+.28*fract(d.w*7.3));
 if(ty>.5&&ty<1.5){if(d.w<.55){float b=atan(dir.y,dir.x);vec2 e=vec2(cos(b),.42*sin(b));dir=vec3(e.x*cos(tilt)-e.y*sin(tilt),e.x*sin(tilt)+e.y*cos(tilt),sin(b));sp=1.;}else{sp*=.44;col=c2;}}
 if(ty>1.5&&ty<2.5&&d.w<.42){sp*=.52;col=c2;}
 if(ty>4.5){dir=vec3(d.x*.30,-1.,d.z);sp=.45+.62*d.w;life=1.25;}}
vec2 at(float u){return o+R*sp*(1.-exp(-2.7*u))*dir.xy+vec2(0.,G*u*u);}
float now(){return ty>4.5?fract(t*.72+d.w*13.7+d.y*3.1)*1.25:t;}
float open(float n){float f=1.-exp(-2.7*n);return mix(den*.045,1.,smoothstep(.06,.90,f));}
vec3 heat(float u,float n){return mix(mix(mix(vec3(1.,.97,.88),col,.6),col,smoothstep(0.,.16,u)),col*vec3(.75,.42,.34),smoothstep(.62,1.,n));}`;
const VS_TAIL = `${SPARK}attribute vec2 q;varying vec4 v;
void main(){pick();float n=now(),u=n-q.x*tl,k=max(u,0.);vec2 p=at(k),e=at(k+.012)-p;float l=length(e);e=l>1e-4?vec2(-e.y,e.x)/l:vec2(1.,0.);
 float w=px*mix(1.15,.35,q.x)+.7;vec2 P=p+e*q.y*w;${POS}
 float f=clamp(1.-n/life,0.,1.),a=pow(f,1.15)*pow(1.-q.x,1.6)*step(0.,u)*(.72+.34*d.z)*(ty>4.5?.55*(1.-f*.3):open(n));v=vec4(heat(n,n/life)*a,q.y);}`;
const FS_TAIL = `precision mediump float;varying vec4 v;void main(){float e=1.-v.w*v.w;gl_FragColor=vec4(v.rgb*e*e,0.);}`;
const VS_HEAD = `${SPARK}varying vec3 v;
void main(){pick();float n=now();vec2 P=at(n);${POS}float f=clamp(1.-n/life,0.,1.),fl=ty>3.5&&ty<4.5?smoothstep(.30,.42,n/life)*(1.9*step(.55,fract(sin(floor(n*22.)*12.9+d.w*78.2)*43758.5))-.55)+1.:.86+.14*sin(n*31.+d.w*60.);
 float a=pow(f,.8)*max(fl,0.)*(.80+.30*d.z)*(ty>4.5?.5:open(n));if(a<.004)gl_Position=vec4(9.);v=mix(heat(n,n/life),vec3(1.,.96,.86),.50*f*smoothstep(.05,.5,n))*a;gl_PointSize=px*(7.+3.*f);}`;
const VS_NAME = `attribute vec4 p;uniform vec2 res,o;uniform float u,t,px,hold,mono;uniform vec3 c1;varying vec3 v;
void main(){float e=exp(-5.2*t),k=1.-e*(1.+p.z*.4),f=max(0.,t-hold);vec2 P=o+p.xy*u*k+vec2(cos(p.w),sin(p.w))*e*40.*u;P+=vec2(f*(p.z-.5)*34.,f*f*(40.+150.*p.z))*u;${POS}
 float tw=.70+.42*sin(t*9.+p.z*80.);v=(mono>1.5?mix(vec3(1.,.93,.78),c1,.80)*.95:mono>.5?mix(vec3(1.,.95,.86),c1,.92)*.60:p.y>18.?vec3(1.,.95,.86):mix(vec3(1.,.93,.78),c1,.46))*(1.-smoothstep(hold,hold+.95,t))*smoothstep(0.,.32,t)*tw;gl_PointSize=px*(4.6+2.4*p.z);}`;
let P = {}, B = {}, nCap = 0, SP_N = 260, SP_S = 9, nIdx = 0;
function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
  gl.linkProgram(p); const u = {}, a = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n) }
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n) }
  return { p, u, a }
}
const vbo = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b };
function bind(pr, b, stride, list) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, s, o] of list) { const l = pr.a[n]; if (l == null) continue; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, stride, o) } }
function init() {
  P = { cap: prog(VS_CAP, FS_DOT), tail: prog(VS_TAIL, FS_TAIL), head: prog(VS_HEAD, FS_GEM), name: prog(VS_NAME, FS_GEM) }; B = {}; names.forEach(n => n.b = null);
  const d = [], g = () => R() + R() + R() - 1.5, put = (r, y, a, c, b, s, w) => d.push(r, y, a, R(), c[0] * b, c[1] * b, c[2] * b, s, w);
  for (let i = 0; i < 9000; i++) { const s = i & 1, h = R(), l = R(), sp = l < .5 ? .004 : .02; put((s ? .385 : .47) + g() * sp * .5, .485 + 1.41 * h + g() * sp, TAU * 4.5 * h * (s ? -1 : 1) + s * Math.PI, s ? (R() < .6 ? [1, .52, .34] : [1, .74, .50]) : (R() < .75 ? [1, .72, .32] : [1, .9, .66]), (l < .5 ? .95 : .5 * R() + .2) * (s ? .6 : 1), l < .5 ? 1.9 : 1.1 + 1.4 * R(), s ? -.9 : 1) }
  for (let i = 0; i < 4200; i++) put(Math.sqrt(R()) * .46, .485 + 1.41 * R(), R() * TAU, R() < .6 ? [1, .84, .55] : [1, .60, .46], .10 + .8 * R() ** 4, 1.2 + 1.6 * R(), 3);
  for (let i = 0; i < 700; i++) put(Math.abs(g()) * .03, .485 + 1.41 * R(), R() * TAU, [1, .88, .62], .42, 2.6, 2);
  nCap = d.length / 9; B.cap = vbo(new Float32Array(d));
  const h = [], t = [], ix = [];
  for (let i = 0; i < SP_N; i++) {
    const y = 1 - (i + .5) / SP_N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * .25, e = [r * Math.cos(a), y, r * Math.sin(a), R()]; h.push(...e);
    for (let j = 0; j < SP_S; j++) { const b = t.length / 6; t.push(...e, j / (SP_S - 1), -1, ...e, j / (SP_S - 1), 1); if (j < SP_S - 1) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
  }
  B.head = vbo(new Float32Array(h)); B.tail = vbo(new Float32Array(t)); B.ix = vbo(new Uint16Array(ix), gl.ELEMENT_ARRAY_BUFFER); nIdx = ix.length
}
gc.addEventListener('webglcontextlost', e => e.preventDefault()); gc.addEventListener('webglcontextrestored', init);
function start(w, h) { gl.viewport(0, HH - h, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE) }
function drawCapsuleLight(T) {
  const p = P.cap, u = p.u; start(W, HH); gl.useProgram(p.p); bind(p, B.cap, 36, [['p', 4, 0], ['c', 4, 16], ['w', 1, 32]]);
  gl.uniform2f(u.res, W, HH); gl.uniform2f(u.o, OX, OY); gl.uniform1f(u.K, K); gl.uniform1f(u.yaw, yaw); gl.uniform1f(u.T, T); gl.uniform1f(u.lv, LV); gl.uniform1f(u.g, 1.45 + glint); gl.drawArrays(gl.POINTS, 0, nCap); cx.drawImage(gc, 0, 0)
}

/* ---------- 煙花 ---------- */
let rockets = [], bursts = [], names = [], nk = 0, fount = 0;
const TINT = PAL.map(c => { const e = document.createElement('canvas'); e.width = e.height = 128; const g = e.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64), k = c.map(v => Math.round(v * 255)).join(); r.addColorStop(0, `rgba(${k},.9)`); r.addColorStop(.25, `rgba(${k},.34)`); r.addColorStop(1, `rgba(${k},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return e });
function pts(a, b, br) {                                      // 把兩行字變成火花的位置
  const w = 600, h = 210, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.textAlign = 'center'; g.fillStyle = '#fff';
  const put = (s, y, f, font) => { do { g.font = font.replace('$', f); f -= 2 } while (g.measureText(s).width > 570 && f > 20); g.fillText(s, 300, y) };
  if (a) put(a, br ? 112 : 105, br ? 132 : 118, br ? '400 $px "YB",serif' : '600 $px "CG",serif'); if (b) put(b, a ? 188 : 150, a ? (SERIF[lang] ? 60 : 50) : 140, br && latin(b) ? '600 $px "CG",serif' : `700 $px ${serif()}`);
  const d = g.getImageData(0, 0, w, h).data, o = [];
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 120) o.push([x - 300 + R() * 1.6 - .8, y - 105 + R() * 1.6 - .8]);
  while (o.length > 4200) o.splice(Math.floor(R() * o.length), 1);
  return new Float32Array(o.flatMap(p => [p[0], p[1], R(), R() * TAU]))
}
const shoot = (x, y, named = true, delay = 0, k = 1, ty = null, ci = null) => rockets.push({ x, y, t: -delay, named, k, ty, ci: ci ?? Math.floor(R() * 8) });
function burst(r) {
  const base = Math.min(W, HH * .62), ty = r.ty ?? [0, 0, 2, 3, 4, 1, 0, 3][Math.floor(R() * 8)], will = ty === 3, c = will ? 0 : r.ci;
  bursts.push({ x: r.x, y: r.y, t: 0, ty, ci: c, c1: PAL[c], c2: PAL[(c + 3 + Math.floor(R() * 3)) % 8], R: base * (r.named ? .30 : .235) * r.k * (will ? 1.12 : 1), L: will ? 3.1 : 1.75 + R() * .55, G: base * (will ? .062 : .040), tl: will ? .85 : .30 + R() * .10, tilt: R() * 3 });
  if (bursts.length > 18) bursts.shift();
  if (r.named) sign(r)
}
const shade = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(3,8,24,1)'); r.addColorStop(.55, 'rgba(3,8,24,.72)'); r.addColorStop(1, 'rgba(3,8,24,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c })();
function flare(x, y, r, a) { cx.globalAlpha = a; cx.drawImage(glow, x - r, y - r, r * 2, r * 2); cx.drawImage(glow, x - r * 1.7, y - r * .035, r * 3.4, r * .07); cx.drawImage(glow, x - r * .035, y - r * 1.7, r * .07, r * 3.4); cx.globalAlpha = 1 }
function fireworks(dt, T) {
  const z = dpr, mouth = pj(0, 2, 0);
  rockets = rockets.filter(r => {
    r.t += dt; if (r.t < 0) return true; const e = r.t / .75; if (e >= 1) { burst(r); return false }
    const q = 1 - (1 - e) ** 2, y = mix(mode === 'fire' ? Y(mouth[1]) : Y(1180), r.y, q), x = mix(mode === 'fire' ? X(540) : r.x, r.x, q); cx.globalAlpha = .8 * (1 - e * .5); cx.drawImage(glow, x - 6 * z, y - 12 * z, 12 * z, 58 * z); cx.globalAlpha = 1; return true
  });
  bursts = bursts.filter(b => (b.t += dt) < b.L * 1.1); names = names.filter(n => (n.t += dt) < n.hold + 1);
  for (const b of bursts) {                              // 照亮夜空
    const a = b.t < .10 ? b.t / .10 : Math.max(0, 1 - (b.t - .10) / 1.1), r = b.R * 2.1; if (a > 0) { cx.globalAlpha = .30 * a * a; cx.drawImage(TINT[b.ci], b.x - r, b.y - r, r * 2, r * 2) }
    if (b.t < .2) flare(b.x, b.y, b.R * (.35 + 1.2 * b.t), (1 - b.t / .2) * .85)
  }
  cx.globalAlpha = 1; fount = cl(fount + (mode === 'fire' ? dt : -dt * 1.4), 0, 1);
  if (!gl || !(bursts.length || names.length || fount > .01)) return;
  const q = Math.min(1, 1300 / W), w = Math.round(W * q), h = Math.round(HH * q), px = Math.max(1, Math.min(W, HH) / 1080 * 1.7) * q; start(w, h);
  const all = bursts.map(b => b); if (fount > .01) all.push({ x: X(540), y: Y(mouth[1] + 26), t: T, R: K * 1010, G: K * 560, tl: .13, L: 9, ty: 5, tilt: 0, c1: PAL[0].map(v => v * fount), c2: PAL[0] });
  for (const [pr, tail] of [[P.tail, 1], [P.head, 0]]) {
    if (!all.length) break; const u = pr.u; gl.useProgram(pr.p); if (tail) { bind(pr, B.tail, 24, [['d', 4, 0], ['q', 2, 16]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.ix) } else bind(pr, B.head, 16, [['d', 4, 0]]);
    gl.uniform2f(u.res, w, h); gl.uniform1f(u.px, px); gl.uniform1f(u.den, Math.sqrt(260 / SP_N));
    for (const b of all) { gl.uniform2f(u.o, b.x * q, b.y * q); gl.uniform1f(u.t, b.t); gl.uniform1f(u.R, b.R * q); gl.uniform1f(u.G, b.G * q); gl.uniform1f(u.tl, b.tl); gl.uniform1f(u.L, b.L); gl.uniform1f(u.ty, b.ty); gl.uniform1f(u.tilt, b.tilt); gl.uniform3fv(u.c1, b.c1); gl.uniform3fv(u.c2, b.c2); tail ? gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0) : gl.drawArrays(gl.POINTS, 0, SP_N) }
  }
  const show = () => cx.drawImage(gc, 0, 0, w, h, 0, 0, W, HH), m = Y(1178), mirror = () => { cx.save(); cx.beginPath(); cx.rect(0, m, W, HH - m); cx.clip(); cx.translate(0, m * 2); cx.scale(1, -1); cx.globalAlpha = .20; show(); cx.restore() };   // 湖面倒影
  show(); mirror();
  if (names.length) {
    cx.globalCompositeOperation = 'source-over'; for (const n of names) { if (n.w === 0) continue; cx.globalAlpha = .62 * ss(0, .35, n.t) * (1 - ss(n.hold, n.hold + .8, n.t)); const a = n.w ?? 380, b = n.h ?? 190; cx.drawImage(shade, n.x - a * n.u, n.y + (n.dy ?? 22) * n.u - b * n.u, a * 2 * n.u, b * 2 * n.u) } cx.globalAlpha = 1; cx.globalCompositeOperation = 'lighter'; start(w, h);
    const u = P.name.u; gl.useProgram(P.name.p); gl.uniform2f(u.res, w, h); gl.uniform1f(u.px, px * 1.3); for (const n of names) { n.b ??= vbo(n.p); bind(P.name, n.b, 16, [['p', 4, 0]]); gl.uniform2f(u.o, n.x * q, n.y * q); gl.uniform1f(u.u, n.u * q); gl.uniform1f(u.t, n.t); gl.uniform1f(u.hold, n.hold); gl.uniform1f(u.mono, n.mono || 0); gl.uniform3fv(u.c1, n.c); gl.drawArrays(gl.POINTS, 0, n.p.length / 4) } show(); mirror() }
}

/* ---------- 名字：先畫進一張圖，之後每一格只貼圖 ---------- */
const AT = document.createElement('canvas'); AT.width = AT.height = 2048; const ac = AT.getContext('2d'); let SPR = [];
function atlas() {
  ac.clearRect(0, 0, 2048, 2048); SPR = []; let x = 0, y = 0; ac.textBaseline = 'middle'; ac.shadowColor = 'rgba(2,6,20,.95)';
  for (let t = 0; t < 4; t++) {
    const p = TH[t].px, h = Math.ceil(p * 1.6), pad = Math.ceil(p * .3), font = q => `700 ${q}px Inter,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; ac.shadowBlur = p * .28; x = 0;
    MS.forEach((m, i) => {
      if (m[7] !== t) return; const s = label(i); ac.font = font(p); let tw = ac.measureText(s).width; const lim = ac.measureText(m[1]).width * 1.9; if (tw > lim) { ac.font = font(p * lim / tw); tw = lim }
      const w = Math.ceil(tw) + pad * 2; if (x + w > 2048) { x = 0; y += h } ac.fillStyle = m[8]; for (let q = 0; q < 2; q++) ac.fillText(s, x + pad, y + h / 2); SPR[i] = [x, y, w, h, p]; x += w
    }); y += h
  }
}
const word = (i, k) => (lang !== 'zh' && (TR[lang] || TR.en)?.[i][k]) || MS[i][k + 1], label = i => word(i, 0), note = i => word(i, 1), org = i => word(i, 2);
const V = []; let hit = [];
function drawNames(dt) {
  hit = []; const ord = [[], [], [], []]; let top = .45;
  MS.forEach((m, i) => { const h = (m[5] - .555) / 1.295, on = i <= idx && h <= FT + .01 ? 1 : 0; let v = V[i] ?? 0; v += cl(on - v, -dt * 1.5, dt * (recording ? 9 : 1.7)); V[i] = v; if (v <= .01) return; if (v > .6 && m[5] > top) top = m[5]; const t = TH[m[7]], e = 1 - (1 - v) ** 2.4, a = m[6] + yaw * t.w + (1 - e) * 1.6, r = mix(.16, t.R, e), y = mix(2.0, m[5], e), c = Math.cos(a), f = mix(m[7] > 1 ? .10 : .05, 1, ss(-.02, .42, c)); ord[m[7] > 1 ? 3 - m[7] : c > 0 ? 3 : 2].push([i, a, r, y, c, f * t.al * Math.min(1, v * 1.6)]) });
  LV += (top + .05 - LV) * Math.min(1, dt * 5); const sel = mode === 'cap' && !playing;
  for (const o of ord) for (const [i, a, r, y, c, al] of o) { const s = SPR[i]; if (!s || al < .03) continue; const t = TH[MS[i][7]], p = pj(r * Math.sin(a), y, r * c), me = sel && i === idx, k = t.em * p[2] * K / s[4] * (me ? 1.3 : 1), cc = Math.max(.05, Math.abs(c)) * (c < 0 ? -1 : 1), px = X(p[0]), py = Y(p[1]); cx.globalAlpha = me ? 1 : al; cx.setTransform(k * cc, -k * .045 * t.w * c, 0, k, px, py); cx.drawImage(AT, s[0], s[1], s[2], s[3], -s[2] / 2, -s[3] / 2, s[2], s[3]); if (c > .1 && V[i] > .95) hit.push([i, px, py, s[2] * k * c / 2, s[3] * k / 2]) }
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1
}
const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,246,220,1)'); r.addColorStop(.12, 'rgba(255,225,160,.75)'); r.addColorStop(.4, 'rgba(255,190,100,.16)'); r.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c })();
const lamp = (() => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); let r = g.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, 'rgba(255,150,60,.42)'); r.addColorStop(1, 'rgba(255,110,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96); r = g.createRadialGradient(48, 56, 2, 48, 50, 17); r.addColorStop(0, '#ffe9b0'); r.addColorStop(.45, '#ffab4a'); r.addColorStop(1, '#e8641c'); g.fillStyle = r; g.beginPath(); g.moveTo(38, 33); g.quadraticCurveTo(48, 27, 58, 33); g.quadraticCurveTo(64, 46, 56, 62); g.lineTo(40, 62); g.quadraticCurveTo(32, 46, 38, 33); g.fill(); return c })();
const flakes = Array.from({ length: 150 }, () => ({ x: R(), y: R(), z: R(), p: R() * 9 })), LAN = Array.from({ length: 34 }, () => ({ x: R() * 2 - 1, z: .35 + .65 * R(), v: .6 + .7 * R(), p: R() * 9, o: R() }));

/* ---------- 春節布景：梅枝、燈籠、春聯、羊燈、河燈、鞭炮、花瓣 ---------- */
const SP = Object.fromEntries(['mei1', 'mei2', 'lan1', 'lan2', 'lan3', 'lian1', 'lian2', 'heng', 'pao', 'yang1', 'yang2', 'deng'].map(n => [n, img(n + '.webp')])), LINE = img('yang-line.png');
const ok = i => i.complete && i.naturalWidth > 0;
let FX = null;                                            // 錄影片時由影片腳本指定布景的位置
let cny = 0, rest = 0;                                    // cny：年份翻到 2027 以後，羊燈和春聯才一起出來；rest：時間軸停在最後一個名字的時間
function put(i, x, y, w, flip) { if (!ok(i)) return; const h = w * i.naturalHeight / i.naturalWidth; if (flip) { cx.save(); cx.translate(x + w, y); cx.scale(-1, 1); cx.drawImage(i, 0, 0, w, h); cx.restore() } else cx.drawImage(i, x, y, w, h) }
const ember = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,176,84,.95)'); r.addColorStop(.28, 'rgba(255,92,38,.42)'); r.addColorStop(1, 'rgba(220,30,16,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c })();
function halo(x, y, r, a) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = a; cx.drawImage(ember, x - r, y - r, r * 2, r * 2); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over' }
const DENG = Array.from({ length: 14 }, (_, i) => ({ x: (i * .618 + .13) % 1, z: ((i * 5) % 14 + .5) / 14, p: R() * 9, v: (.6 + .8 * R()) * (i & 1 ? 1 : -1) })).sort((a, b) => a.z - b.z);
function river(T) {                                       // 湖上的蓮花燈，連同倒影
  if (!ok(SP.deng)) return; const span = FX ? FX.span : Math.max(W / K, 1500) * 1.12;
  for (const d of DENG) {
    const y = 1197 + 205 * d.z ** 1.7, w = K * (17 + 58 * d.z ** 1.4), x = X(540 + ((((d.x + T * .0030 * d.v) % 1) + 1) % 1 - .5) * span), h = w * .75, b = Y(y + Math.sin(T * 1.1 + d.p) * 2.4 * d.z);
    halo(x, b - h * .5, w * 1.25, .26 + .06 * Math.sin(T * 5 + d.p)); cx.save(); cx.translate(x, b); cx.scale(1, -1.25); cx.globalAlpha = .30; cx.drawImage(SP.deng, -w / 2, -h * .10, w, h); cx.restore(); cx.globalAlpha = .96; cx.drawImage(SP.deng, x - w / 2, b - h * .92, w, h); cx.globalAlpha = 1
  }
}
function goats(T) {                                       // 一對羊燈，站在膠囊兩旁
  const a = FX ? FX.goat : ss(0, .7, cny); if (a < .02 || !ok(SP.yang1)) return; const off = FX ? 402 : Math.min(402, W / K / 2 - 104), w = K * (off < 402 ? Math.max(200, 258 - (402 - off) * .6) : 258), h = w * .86, y = Y(1573) - h;
  for (const f of [-1, 1]) {
    const x = X(540 + f * off) - w / 2; halo(x + w / 2, y + h * .5, w * .86, a * (.34 + .05 * Math.sin(T * 2.3 + f * 2))); cx.save(); cx.translate(0, 2 * (y + h) - h * .05); cx.scale(1, -1); cx.globalAlpha = a * .16; put(f < 0 ? SP.yang1 : SP.yang2, x, y, w); cx.restore(); cx.globalAlpha = a; put(f < 0 ? SP.yang1 : SP.yang2, x, y, w); cx.globalAlpha = 1
  }
}
let roll = 0;
function couplets(dt, T) {                                // 春聯：橫批從左往右讀，所以上聯「一元復始」在左，下聯「萬象更新」在右
  roll = FX ? FX.roll : cl(roll + (cny > 0 ? dt / 1.25 : -dt * 3), 0, 1); if (roll <= 0) return; const e = 1 - (1 - roll) ** 3, w = K * 132, off = FX ? 438 : Math.min(438, W / K / 2 - 68), top = FX ? 392 : mix(620, 392, Math.min(1, zC + zF));
  for (const [i, x] of [[SP.lian1, 540 + off], [SP.lian2, 540 - off]]) {
    if (!ok(i)) continue; const iw = i.naturalWidth, f = iw / 170, k = w / 170, bot = 40 + (720 - 40) * e; cx.save(); cx.translate(X(x), Y(top)); cx.rotate(still ? 0 : .006 * Math.sin(T * .8 + (x > 540 ? 978 : 102))); cx.globalAlpha = 1;
    cx.shadowColor = 'rgba(2,4,14,.75)'; cx.shadowBlur = 18 * k; cx.drawImage(i, 0, 0, iw, bot * f, -w / 2, 0, w, bot * k); cx.shadowBlur = 0; cx.drawImage(i, 0, 716 * f, iw, 32 * f, -w / 2, (bot - 6) * k, w, 32 * k); cx.restore()
  }
  cx.globalAlpha = 1
}
const HANG = [[() => SP.lan3, .49, .30, .19, 2.0, 1], [() => SP.lan1, .165, .17, .31, 0, 0], [() => SP.lan3, -.43, .22, .19, 3.4, 1], [() => SP.lan2, -.165, .15, .31, 1.1, 0]];
function corner(T) {                                      // 梅枝從兩角伸進來，枝上掛燈籠
  const c = FX ? FX.c : zC, m = Math.min(W, HH * .66), bw = FX ? FX.bw : m * mix(mix(.40, .34, zF), .36, zC), ty = FX ? FX.ty : recording ? bw * .02 * zC - bw * .08 * (1 - zC) : 50 * dpr - zC * bw * .06, sw = still ? 0 : .008 * Math.sin(T * .55);
  cx.save(); cx.translate(0, ty); cx.rotate(sw); put(SP.mei1, -bw * .06, 0, bw); cx.restore(); cx.save(); cx.translate(W, ty); cx.scale(-1, 1); cx.rotate(sw); put(SP.mei2, -bw * .06, 0, bw * .94); cx.restore();
  for (const [im, px, py, s, p, small] of HANG) {
    const i = im(), a = small ? (FX ? FX.small : (1 - zC) * (1 - zF) * (1 - ss(0, .8, hello))) : 1; if (!ok(i) || a < .02) continue; const w = bw * s * (small ? 1 : mix(1, 1.16, c)), x = px < 0 ? W + px * bw : px * bw, y = ty + bw * (small ? py : mix(py, -.03, c));
    halo(x, y + w * .64, w * 1.18, a * (.40 + .06 * Math.sin(T * 2.6 + p * 3))); cx.save(); cx.translate(x, y); cx.rotate(still ? 0 : .050 * Math.sin(T * .95 + p)); cx.globalAlpha = a; put(i, -w / 2, 0, w); cx.restore(); cx.globalAlpha = 1
  }
}
let pop = 9, bits = [];
const scrap = (x, y, n, v) => { for (; n > 0; n--) { const a = R() * TAU, s = v * (.25 + R()); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .5, r: (1.6 + 2.6 * R()) * dpr, a: R() * TAU, w: 3 + 7 * R(), t: 0, c: R() < .8 ? (R() < .5 ? '#d8201f' : '#ff4a35') : '#ffcf6a' }) } if (bits.length > 190) bits.splice(0, bits.length - 190) };
function crackers(dt, T) {                                // 放煙花前先放兩串鞭炮，紅紙屑落下來
  if (pop < 7) {
    pop += dt; const w = Math.min(W * .088, 62 * dpr), L = HH * .44, q = cl((pop - .5) / 4.6, 0, 1), top = (FX || recording ? 0 : 52 * dpr) + HH * .10, a = ss(0, .3, pop);
    if (ok(SP.pao) && q < 1) for (const f of [-1, 1]) {
      const x = W / 2 + f * W * .452, ih = SP.pao.naturalHeight, len = L * (1 - q) * a, vis = Math.min(1, len / (w * ih / SP.pao.naturalWidth)); cx.save(); cx.translate(x, top); cx.rotate(q > 0 ? .02 * Math.sin(T * 31 + f) : 0); cx.drawImage(SP.pao, 0, 0, SP.pao.naturalWidth, ih * vis, -w / 2, 0, w, len); cx.restore();
      if (q > 0) { const y = top + len; cx.globalCompositeOperation = 'lighter'; for (let n = 0; n < 3; n++) flare(x + (R() - .5) * w * 1.7, y + (R() - .4) * w * 1.6, w * (.5 + 1.0 * R()), .55 + .45 * R()); cx.globalCompositeOperation = 'source-over'; scrap(x, y, R() < dt * 34 ? 3 : 0, W * .28) }
    }
  }
  bits = bits.filter(b => (b.t += dt) < 4.5 && b.y < HH + 20); for (const b of bits) { b.vx *= 1 - 1.6 * dt; b.vy += (HH * .16 - b.vy * 1.4) * dt; b.x += b.vx * dt + Math.sin(b.t * b.w + b.a) * dpr * .5; b.y += b.vy * dt; cx.globalAlpha = 1 - ss(3.4, 4.5, b.t); cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a + b.t * b.w * .5); cx.fillStyle = b.c; cx.fillRect(-b.r, -b.r * .6 * Math.abs(Math.cos(b.t * b.w)), b.r * 2, b.r * 1.2 * Math.abs(Math.cos(b.t * b.w)) + .6); cx.restore() } cx.globalAlpha = 1
}
const PETAL = (() => { const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'), r = g.createRadialGradient(12, 21, 1, 20, 20, 19); r.addColorStop(0, '#d92a48'); r.addColorStop(.6, '#f58a9b'); r.addColorStop(1, '#ffdce0'); g.fillStyle = r; g.beginPath(); g.moveTo(1, 21); g.bezierCurveTo(7, 7, 24, 1, 36, 8); g.quadraticCurveTo(34, 13, 39, 17); g.bezierCurveTo(39, 29, 27, 39, 14, 34); g.bezierCurveTo(7, 31, 3, 27, 1, 21); g.fill(); return c })();
const PET = Array.from({ length: 26 }, () => ({ x: R(), y: R(), z: .3 + .7 * R(), p: R() * 9 }));
function petals(dt, T) { for (const f of PET) { if (!still) { f.y += dt * (.022 + .034 * f.z); if (f.y > 1.03) { f.y = -.03; f.x = R() } } const s = (2.6 + 4.6 * f.z) * dpr * (recording ? 1.5 : 1), x = (f.x + .035 * Math.sin(T * .7 + f.p) + .012 * Math.sin(T * 2.1 + f.p * 2)) * W; cx.save(); cx.translate(x, f.y * HH); cx.rotate(T * .8 * (f.p > 4 ? 1 : -1) + f.p); cx.scale(1, .45 + .5 * Math.abs(Math.sin(T * 1.3 + f.p))); cx.globalAlpha = .55 + .4 * f.z; cx.drawImage(PETAL, -s, -s * .8, s * 2, s * 1.6); cx.restore() } cx.globalAlpha = 1 }
let YANG = null;
function yang() {                                         // 羊的線稿變成火花的位置，三種顏色
  if (YANG || !ok(LINE)) return YANG; const w = 500, h = 430, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(LINE, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, o = [[], [], []];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) if (d[(y * w + x) * 4 + k] > 130) o[k].push([(x - 250) * .96, (y - 222) * .96]);
  const n = o.reduce((a, b) => a + b.length, 0), keep = Math.min(1, 6200 / n); return YANG = o.map(q => new Float32Array(q.filter(() => R() < keep).flatMap(p => [p[0] + R() * .8, p[1] + R() * .8, R(), R() * TAU])))
}
const SEQ = ['a', 0, 1, 'y', 2, 3, 'b', 4, 5, 6, 'y', 7, 8, 'a', 9, 10, 'b', 11, 12];
function sign(r) {                                        // 夜空中的字：新年快樂、春節快樂、羊，和人名輪流出現
  const k = SEQ[nk++ % SEQ.length], u = Math.min(W, HH * .62) / 640, o = { x: W / 2, y: r.y, t: 0, hold: 2.1, u, c: PAL[r.ci] };
  if (k === 'y' && yang()) { const y = Math.max(r.y, 280 * u + (recording ? 0 : 50 * dpr)); [[1, .76, .34], [1, .95, .84], [1, .20, .16]].forEach((c, i) => names.push({ ...o, y, hold: 3.0, p: YANG[i], c, mono: 1, w: i ? 0 : 330, h: i ? 0 : 280, dy: 0 })) }
  else if (typeof k === 'string') { const a = k === 'b' ? '春節快樂' : '新年快樂'; names.push({ ...o, hold: 2.5, c: k === 'b' ? [1, .26, .13] : PAL[0], mono: k === 'b' ? 2 : 0, p: pts(a, k === 'b' ? S.g2 : S.g1, 1) }) }
  else { const m = NAMES[k]; names.push({ ...o, p: pts(m[0], lang === 'zh' ? m[1] : m[2]) }) }
  while (names.length > 6) names.shift()
}
const BRUSH = new Set('、。一丁七三中久事二人來們健元光切利到功升吉喜國圓團在堂大好如子孫安家富寶小平年幸康心快恭想意愛愿成我招新旦星春是月有未樂歡步泰滿發百的祝神祥福節精納羊美舊萬財貴賀身辭迎進運都長開闔陽零順願餘馬體高！，'), brush = s => [...s].every(c => BRUSH.has(c) || c === ' ' || c === '\u3000');
const fitsLintel = s => brush(s) && [...s].length <= 6;
function lintel(s, u = 1) {                               // 橫批
  if (!ok(SP.heng)) return; const w = K * 640, h = w * SP.heng.naturalHeight / SP.heng.naturalWidth, x = X(540) - w / 2, y = Y(116), l = [...s], px = K * Math.min(118, 470 / l.length), gap = px * .20, a = cx.globalAlpha;
  if (u <= 0) return; if (u < 1) { cx.save(); cx.beginPath(); cx.rect(X(540) - w / 2 * u, y - h, w * u, h * 3); cx.clip() } cx.shadowColor = 'rgba(2,4,14,.7)'; cx.shadowBlur = K * 20; put(SP.heng, x, y, w); cx.shadowBlur = 0; cx.font = `400 ${px}px "YB",serif`; cx.textAlign = 'left'; const wd = l.map(c => cx.measureText(c).width), tw = wd.reduce((p, q) => p + q, gap * (l.length - 1)), b = y + h / 2 + px * .37; let p = X(540) - tw / 2;
  const g = cx.createLinearGradient(0, b - px * .9, 0, b + px * .1); g.addColorStop(0, '#fff6cf'); g.addColorStop(.5, '#ffdc7e'); g.addColorStop(1, '#f6b64a'); l.forEach((c, i) => { cx.globalAlpha = a * .5; cx.fillStyle = '#4a0004'; cx.fillText(c, p + K * 2.5, b + K * 3.5); cx.globalAlpha = a; cx.fillStyle = g; cx.fillText(c, p, b); p += wd[i] + gap });
  if (u < 1) { cx.restore(); const i = SP.heng, k = i.naturalWidth / 700; for (const [sx, f] of [[22, -1], [658, 1]]) cx.drawImage(i, sx * k, 0, 24 * k, i.naturalHeight, X(540) + f * w / 2 * u - w * 12 / 700, y, w * 24 / 700, h) }
}

/* ---------- 賀卡上的字 ---------- */
function text(s, y, px, font, col, sp = 0, lim = .92) {
  cx.font = font.replace('$', px); while (cx.measureText(s).width + sp * px * [...s].length > W * lim && px > 8) { px *= .95; cx.font = font.replace('$', px) }
  cx.fillStyle = col; cx.shadowColor = '#02060f'; cx.shadowBlur = px * .4;
  for (let q = 0; q < 2; q++) { if (sp) { const l = [...s], w = l.reduce((a, c) => a + cx.measureText(c).width + sp * px, -sp * px); let x = X(540) - w / 2; cx.textAlign = 'left'; for (const c of l) { cx.fillText(c, x, y); x += cx.measureText(c).width + sp * px } } else { cx.textAlign = 'center'; cx.fillText(s, X(540), y) } }
  cx.shadowBlur = 0
}
const CJK = /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/, latin = s => !CJK.test(s);
function wrap(s) {
  const lim = Math.min(K * 960, W * .92), o = [], wd = t => cx.measureText(t).width;
  if (!s.includes('\n') && wd(s) > lim && wd(s) < lim * 1.9) {            // 兩行時優先在標點或空格後斷開，兩行長短接近
    const c = [...s]; let best = null; for (let i = 2; i < c.length - 1; i++) if (/[\s，、。；：！？,;!?]/.test(c[i - 1])) { const a = c.slice(0, i).join('').trim(), b = c.slice(i).join('').trim(), d = Math.max(wd(a), wd(b)); if (d <= lim && (!best || d < best[0])) best = [d, a, b] }
    if (best) return best.slice(1)
  }
   for (const part of s.split('\n')) { let l = ''; for (const w of part.match(/[^\s\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]+\s*|\s+|./gu) || []) { if (wd(l + w) > lim && l) { o.push(l.trim()); l = '' } l += w } if (l.trim()) o.push(l.trim()) } return o.slice(0, 3) }
function greeting(a) {                                    // 標題、年份、祝福、署名
  cx.globalAlpha = a; const cjk = `700 $px ${SERIF[lang] || SERIF.zh},serif`, cg = `600 $px "CG",${serif()}`, f = s => latin(s) ? cg : cjk;
  const g = cx.createLinearGradient(0, Y(1540), 0, Y(1700)); g.addColorStop(0, 'rgba(2,6,16,0)'); g.addColorStop(1, 'rgba(2,6,16,.78)'); cx.fillStyle = g; cx.fillRect(0, Y(1540), W, HH);
  const T = card.t || S.g; lintel(fitsLintel(T) ? T : '羊年大吉'); if (!fitsLintel(T)) text(T, Y(358), K * 82, f(T), '#ffdf9c', latin(T) ? .01 : .05, .70); text(S.y, Y(1662), K * (S.y.length > 6 ? 92 : 118), brush(S.y) ? '400 $px "YB",serif' : f(S.y), '#ffd68c', brush(S.y) ? .03 : 0);
  const w = card.w || (card.own || card.from ? '' : S.w), z = latin(w) ? 54 : 47; cx.font = f(w).replace('$', K * z); const l = wrap(w); l.forEach((s, i) => text(s, Y(1738 + 60 * i), K * z, f(w), '#fff8e8'));
  if (card.n) text(card.n, Y(1738 + 60 * l.length + 16), K * 54, f(card.n), '#ffd68c'); cx.globalAlpha = 1
}

/* ---------- 版面（實際像素） ---------- */
function size() { dpr = Math.min(devicePixelRatio || 1, cap); if (recording) return; W = cv.width = Math.round(innerWidth * dpr); HH = cv.height = Math.round(innerHeight * dpr); gc.width = W; gc.height = HH; measure() }
function measure() { dockTop = $('dock').getBoundingClientRect().top * dpr }
addEventListener('resize', size);
function layout() {
  if (recording) { K = 1; OX = OY = 0; return }
  const top = 62 * dpr, av = Math.max(120, dockTop - top);
  const a = [Math.min(av / 1200, W / 800)]; a[1] = W / 2 - 540 * a[0]; a[2] = dockTop - 1572 * a[0];
  const f = [Math.min(av * .46 / 1200, W / 1040)]; f[1] = W / 2 - 600 * f[0]; f[2] = dockTop - 1560 * f[0] + 10 * dpr;
  const c = [Math.min((dockTop - 62 * dpr) / 1740, W / 1000)]; c[1] = W / 2 - 540 * c[0]; c[2] = (dockTop + 52 * dpr) / 2 - 1000 * c[0];
  [K, OX, OY] = [0, 1, 2].map(i => mix(mix(a[i], f[i], zF), c[i], zC))
}
const lay = (im, x, y, w, h) => { if (im.complete && im.naturalWidth) cx.drawImage(im, X(x), Y(y), K * w, K * h) };

/* ---------- 每一格 ---------- */
let last = 0, slow = 0, seen = 0, auto = .2, slot = 0, pf = 0, drag = null, moved = 0;
function draw(now) {
  const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw); last = now; const T = now / 1000;
  if (!recording && raw > 0 && raw < .4 && ++seen > 40) { slow += (raw - slow) * .04; if (slow > .034 && cap > 1) { cap = Math.max(1, cap - .5); slow = 0; seen = 0; size() } }   // 舊機器自動降低解析度
  if (!drag) { if (goal != null) { yaw += (goal - yaw) * Math.min(1, dt * 4) } else yaw += (still ? 0 : .13 * dt) + vy; vy *= .94 }
  const to = (v, g, r) => v + (g - v) * Math.min(1, dt * r); zF = to(zF, mode === 'fire' ? 1 : 0, 2.4); zC = to(zC, mode === 'card' ? 1 : 0, 2.4);
  lid += cl((mode === 'fire' || (mode === 'cap' && idx < 601) ? 1 : 0) - lid, -dt / 1.1, dt / 1.1); FT += cl((mode === 'fire' ? -.02 : 1.02) - FT, -dt * .30, dt * (recording ? 9 : .9)); glint *= Math.exp(-dt * 1.8);
  if (hello > 0) { hello -= dt; if (hello <= 0 && show) setPlay(true) }
  if (playing) { pf += dt * 22; if (pf >= 601) { pf = 601; setPlay(false); if (show) next() } if (Math.floor(pf) !== idx) go(Math.floor(pf), true) }
  if (show > 1 && mode === 'fire' && (showT -= dt) < 0) next();
  layout(); paint(dt, T)
}
function paint(dt, T) {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  { const ax = X(540), ay = Y(1173), k = Math.max(K, ax / 1900, (W - ax) / 1900, ay / 1623, (HH - ay) / 1377); cx.fillStyle = '#030816'; cx.fillRect(0, 0, W, HH); if (BG.complete && BG.naturalWidth) cx.drawImage(BG, ax - k * 1900, ay - k * 1623, k * 3800, k * 3000) }
  cx.globalCompositeOperation = 'lighter';
  { const la = Math.max(zC, .55); for (const l of LAN) { const t = (l.o + T * .012 * l.v) % 1, x = X(540) + l.x * Math.max(W * .55, K * 700) + Math.sin(T * .4 + l.p) * 8 * dpr, y = Y(1190) - t * K * 1250, s = K * 62 * l.z; cx.globalAlpha = la * ss(0, .08, t) * (1 - ss(.8, 1, t)) * (.75 + .2 * Math.sin(T * 3 + l.p)); cx.drawImage(lamp, x - s, y - s, s * 2, s * 2) } cx.globalAlpha = 1 }
  fireworks(dt, T); cx.globalCompositeOperation = 'source-over'; river(T);
  { const m = Y(1512); cx.save(); cx.translate(0, m * 2); cx.scale(1, -1); cx.globalAlpha = .20; lay(FRONT, 7, 604, 1063, 977); if (lid < .02) lay(LID, 294, 388, 493, 299); cx.restore(); cx.globalAlpha = 1 }
  lay(BACK, 310, 597, 461, 713);
  cx.globalCompositeOperation = 'lighter';
  if (gl && nCap) drawCapsuleLight(T);
  { const a = pj(0, .49, 0), b = pj(0, Math.min(1.9, LV), 0), h = K * (a[1] - b[1]); if (h > 4) { cx.globalAlpha = .60 + .4 * Math.min(1, glint); cx.drawImage(glow, X(540) - K * 120, Y(b[1]) - h * .12, K * 240, h * 1.24); cx.globalAlpha = 1 } }
  if (mode === 'fire') { const p = pj(0, 1.96, 0), e = ss(.55, 1, lid); cx.globalAlpha = .75 * e; cx.drawImage(glow, X(p[0]) - K * 300, Y(p[1]) - K * 210, K * 600, K * 420); if (cl((LV - .5) / 1.35, 0, 1) < .12) { const c = pj(0, 1.16, 0); flare(X(c[0]), Y(c[1]), K * (120 + 14 * Math.sin(T * 2.4)), .9) } cx.globalAlpha = 1 }
  cx.globalCompositeOperation = 'source-over'; if (MS.length) drawNames(dt);
  lay(FRONT, 7, 604, 1063, 977);
  rest = mode === 'cap' && idx > 600 && !playing && !drag ? rest + dt : 0; year += ((mode !== 'cap' || rest > 1.4 ? 2027 : MS[idx]?.[0] ?? 1928) - year) * Math.min(1, dt * 9); drum(year); cny = cl(cny + (year > 2026.97 ? dt / .9 : -dt * 3), 0, 1);
  { const e = ss(.25, 1, lid), up = Math.sin(Math.PI * Math.min(1, lid * 1.02) ** .7) * 300 * (lid > 0 ? 1 : 0), x = mix(294, 745, e), y = 388 + 820 * e * e * (1.6 - .6 * e) - up; cx.save(); cx.translate(X(x + 246), Y(y + 150)); cx.rotate(.10 * e + .5 * Math.sin(Math.PI * e)); cx.scale(mix(1, .94, e), mix(1, .94, e)); if (LID.complete && LID.naturalWidth) cx.drawImage(LID, -K * 246, -K * 150, K * 493, K * 299); cx.restore() }
  goats(T);
  if (mode === 'cap' && !playing && MS.length) { const h = hit.find(h => h[0] === idx); if (h) { cx.globalCompositeOperation = 'lighter'; flare(h[1] - h[3] - 8 * dpr, h[2], 16 * dpr, .9); cx.globalCompositeOperation = 'source-over' } }
  cx.fillStyle = '#dbe9ff'; for (const f of flakes) { if (!still) f.y = (f.y + dt * (.018 + .035 * f.z)) % 1; cx.globalAlpha = .12 + .5 * f.z; const z = (1 + f.z * 1.5) * dpr; cx.beginPath(); cx.arc((f.x + .012 * Math.sin(T * .6 + f.p)) * W, f.y * HH, z * .7, 0, 7); cx.fill() } cx.globalAlpha = 1;
  petals(dt, T); corner(T); couplets(dt, T); crackers(dt, T);
  if (zC > .5) greeting(ss(.6, 1, zC));
  if (hello > 0) { const a = ss(0, .7, hello) * ss(4.2, 3.5, hello), z = Math.min(W * .172, 116 * dpr), y = Math.max(Y(262), 126 * dpr); cx.globalAlpha = a; [S.h1, S.h2].forEach((s, i) => text(s, y + i * z * 1.12, z, brush(s) ? '400 $px "YB",serif' : latin(s) ? `600 $px "CG",serif` : `700 $px ${serif()}`, '#ffdf9c', latin(s) ? .01 : .06, .77)); cx.globalAlpha = 1 }
  if (!still) {
    if (mode === 'card' && (auto -= dt) < 0) { auto = .40 + R() * .25; slot ^= 1; const s = slot ? R() * .24 + .02 : .98 - R() * .24; shoot(recording ? W * s : X(540) + (s - .5) * Math.max(K * 1080, Math.min(W, K * 1700)), Y(mix(430, 980, R())), false, 0, .74 + .4 * R()) }
    if (mode === 'fire' && (auto -= dt) < 0) { auto = .56; slot = (slot + 1) % 5; const m = Y(pj(0, 2, 0)[1]); if (slot % 5 === 0) shoot(W / 2, mix(HH * .27, m * .62, (nk & 1) * .8), true); shoot(W * (R() < .5 ? .05 + .27 * R() : .68 + .27 * R()), mix(HH * .10, m * .92, R()), false, .1, .8 + .5 * R()) }
    if (hello > .8 && (auto -= dt) < 0) { auto = .5; slot ^= 1; shoot(W * (slot ? .06 + .24 * R() : .70 + .24 * R()), mix(HH * .16, Y(900), R()), false, 0, .8 + .4 * R()) }
  }
}
function drum(year) {                                    // 底座上的年份轉輪
  if (!(DIG.complete && DIG.naturalWidth)) return; const v = Math.abs(year - Math.round(year)) < .02 ? Math.round(year) : year, o = v % 10, c1 = Math.max(0, o - 9), t = Math.floor(v / 10) % 10 + c1, c2 = Math.max(0, t - 9), h = Math.floor(v / 100) % 10 + c2, w = K * 37, g = K * 57;
  [Math.floor(v / 1000), h, t, o].forEach((d, i) => { const u = (i - 1.5) * .178, x = X(540 + 475.4 * .556 * Math.sin(u)) - w / 2, y = Y(1404) - g / 2, q = ((d % 10) + 10) % 10, n = Math.floor(q), f = q - n; cx.save(); cx.beginPath(); cx.rect(x, y - 1, w, g + 2); cx.clip(); for (const j of [0, 1]) if (j === 0 || f > 0) cx.drawImage(DIG, ((n + j) % 10) * 56, 0, 56, 84, x - w * .02, y + (j - f) * g, w * 1.04, g); cx.restore() })
}
const loop = now => { draw(now); requestAnimationFrame(loop) };

/* ---------- 操作 ---------- */
function info() { const m = MS[idx]; if (!m) return; $('y').textContent = m[0]; $('t').textContent = label(idx); $('e').textContent = (org(idx) ? org(idx) + S.sep : '') + note(idx) + ' '; if (m[4]) { const a = document.createElement('a'); a.href = m[4]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = S.src; $('e').append(a) } }
function go(i, quiet) { idx = cl(i, 0, 601); info(); $('n').textContent = `${idx + 1} / 602`; $('r').value = idx; $('r').style.setProperty('--p', idx / 6.01 + '%'); $('r').setAttribute('aria-valuetext', `${MS[idx][0]} ${label(idx)}`); if (!quiet) { pf = idx; setPlay(false); const t = TH[MS[idx][7]], g = -MS[idx][6] / t.w, p = TAU / Math.abs(t.w); goal = g + Math.round((yaw - g) / p) * p } else goal = null }
function setPlay(v) { playing = v; $('play').textContent = v ? S.pause : S.play; $('play').setAttribute('aria-pressed', v) }
function setMode(m) {
  if (m !== mode) msg(''); if (m === 'card' && mode !== 'card') setTimeout(() => glint = 1.6, still ? 0 : 1100);
  mode = m; goal = null; if (m === 'fire') pop = 0; if (m === 'card') setTimeout(() => { for (const x of [.10, .90]) scrap(W * x, HH * .2, still ? 0 : 26, W * .34) }, 700); if (m !== 'cap') { setPlay(false); if (m === 'card') go(601, true); auto = .1 }
  $('fire').setAttribute('aria-pressed', m === 'fire'); $('card').setAttribute('aria-pressed', m === 'card'); document.body.classList.toggle('card', m === 'card'); document.body.classList.toggle('fw', m === 'fire'); bar(); requestAnimationFrame(measure)
}
function next() { show++; if (show === 2) { setMode('fire'); showT = 15 } else { show = 0; setMode('card') } }          // 開場：時間軸 → 煙花 → 賀卡
const stop = () => { show = 0; hello = 0 };
const msg = s => { $('msg').textContent = s };
$('r').oninput = e => { stop(); if (mode !== 'cap') setMode('cap'); go(+e.target.value) };
$('prev').onclick = () => { stop(); setMode('cap'); go(idx - 1) }; $('next').onclick = () => { stop(); setMode('cap'); go(idx + 1) };
$('play').onclick = () => { stop(); if (playing) return setPlay(false); setMode('cap'); if (idx >= 601) go(0, true); pf = idx; setPlay(true) };
$('fire').onclick = () => { stop(); setMode(mode === 'fire' ? 'cap' : 'fire') }; $('card').onclick = () => { stop(); setMode(mode === 'card' ? 'cap' : 'card') };
cv.onpointerdown = e => { stop(); drag = [e.clientX, e.clientY]; moved = 0; vy = 0; goal = null; try { cv.setPointerCapture(e.pointerId) } catch { } };
cv.onpointermove = e => { if (!drag) return; const d = e.clientX - drag[0]; moved += Math.abs(d) + Math.abs(e.clientY - drag[1]); yaw += d * .0085; vy = d * .0085 * .5; drag = [e.clientX, e.clientY] };
cv.onpointercancel = () => drag = null;
cv.onpointerup = e => {
  const tap = drag && moved < 8; drag = null; if (!tap) return; const x = e.clientX * dpr, y = e.clientY * dpr; if (mode === 'fire') return shoot(x, y); if (mode !== 'cap') return;
  let b = 22 * dpr, k = -1; for (const [i, hx, hy, w, h] of hit) { const d = Math.hypot(Math.max(0, Math.abs(x - hx) - w), Math.max(0, Math.abs(y - hy) - h)) + (MS[i][7] === 0 ? 0 : MS[i][7] === 1 ? 5 * dpr : 11 * dpr); if (d < b) { b = d; k = i } }
  if (k >= 0) go(k)
};
addEventListener('keydown', e => { if (e.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { stop(); setMode('cap'); go(idx + d) } });
document.querySelectorAll('dialog').forEach(d => { d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close() }); d.addEventListener('close', () => { for (const v of d.querySelectorAll('video')) v.pause() }) });
function fillList() {
  const q = $('q').value.trim().toLowerCase(), rows = MS.map((m, i) => [m, i]).filter(([m, i]) => !q || [m[0], m[1], m[2], m[3], m[9], label(i), note(i), org(i)].join(' ').toLowerCase().includes(q));
  $('ol').replaceChildren(...rows.map(([m, i]) => { const l = document.createElement('li'), b = document.createElement('button'), y = document.createElement('b'), n = document.createElement('span'), s = document.createElement('small'); y.textContent = m[0]; n.textContent = label(i); s.textContent = note(i); b.append(y, n, s); b.onclick = () => { $('dl').close(); stop(); setMode('cap'); go(i) }; l.append(b); return l }));
  if (!rows.length) { const l = document.createElement('li'); l.textContent = S.none; $('ol').append(l) }
}
$('list').onclick = () => { stop(); fillList(); $('dl').showModal(); $('ol').children[idx]?.scrollIntoView({ block: 'center' }) }; $('q').oninput = fillList;
$('film').onclick = () => { stop(); setPlay(false); $('film-v').poster = 'poster.jpg'; $('df').showModal(); $('film-v').play().catch(() => { }) };

/* ---------- 電子賀卡 ---------- */
const clean = (s, n) => [...String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ')].slice(0, n).join('').trim(), LIM = [32, 90, 24];
const pack = a => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(a)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = s => { try { const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); return Array.isArray(a) ? a : null } catch { return null } };
const mine = () => [lang, card.t === S.g ? '' : card.t, card.w === S.w ? '' : card.w || (card.own ? ' ' : ''), card.n];
const home = () => window.NY.live ? location.origin + location.pathname : JP ? 'https://japan.heylc.me/spring/' : 'https://heylc.me/spring/';
function read(h) { const a = h.startsWith('#c=') && unpack(h.slice(3)); if (!a) return false; if (L[a[0]] && !saved()) setLang(a[0], true); card.t = clean(a[1], LIM[0]); card.w = a[2] === ' ' ? '' : clean(a[2], LIM[1]) || L[a[0]]?.w || S.w; if (!card.t) card.t = L[a[0]]?.g || S.g; card.n = clean(a[3], LIM[2]); card.own = false; card.from = true; return true }
function bar() { const f = card.from; $('write').textContent = f ? S.back : S.write; $('send').hidden = f }
function form(note = '') { $('c1').value = card.own ? card.t : S.g; $('c2').value = card.own ? card.w : S.w; $('c3').value = card.own ? card.n : ''; $('need').textContent = note; $('ed').showModal(); if (note) $('c3').focus() }
function take() { card.t = clean($('c1').value, LIM[0]); card.w = clean($('c2').value.replace(/\n/g, ' '), LIM[1]); card.n = clean($('c3').value, LIM[2]); card.own = true; card.from = false; fonts(card.t + card.w + card.n); bar() }
$('write').onclick = () => form(); $('ed').addEventListener('close', () => { if (card.own || $('c3').value.trim() || $('c1').value !== S.g || $('c2').value !== S.w) take() });
async function send() {
  if (!card.own || !card.n) return form(S.need);
  const url = home() + '#c=' + pack(mine()), t = say('share', card.n);
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ title: S.t, text: t, url }); return } catch (e) { if (e.name === 'AbortError') return } }
  try { await navigator.clipboard.writeText(t + '\n' + url); msg(S.copied) } catch { $('lk').value = url; $('dk').showModal(); $('lk').select() }
}
$('send').onclick = send; $('go').onclick = () => { take(); if (!card.n) { $('need').textContent = S.need; $('c3').focus(); return } $('ed').close(); send() };
let blob = null, bname = '', burl = '';
const enter = () => { const b = $('still'); b.width = W >> 1; b.height = HH >> 1; b.getContext('2d').drawImage(cv, 0, 0, b.width, b.height); b.hidden = false; document.body.classList.add('rec'); recording = true; W = cv.width = 1080; HH = cv.height = 1920; gc.width = W; gc.height = HH; dpr = 2; bursts = []; rockets = []; names = [] }, leave = () => { recording = false; $('still').hidden = true; document.body.classList.remove('rec'); size() }, wait = t => new Promise(r => setTimeout(r, t));
function done(b, name) { blob = b; bname = name; if (burl) URL.revokeObjectURL(burl); burl = URL.createObjectURL(b); const v = b.type.startsWith('video'); $('oi').hidden = v; $('ov').hidden = !v; if (v) { $('ov').src = burl; $('ov').play().catch(() => { }) } else $('oi').src = burl; $('hold').hidden = v; $('do').showModal() }
async function keep() {
  const f = new File([blob], bname, { type: blob.type });
  if (window.NY.save) return window.NY.save(bname, blob).catch(() => { });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return } catch (e) { if (e.name === 'AbortError') return } }
  const a = document.createElement('a'); a.href = burl; a.download = bname; document.body.append(a); a.click(); a.remove()
}
$('keep').onclick = keep;
$('pic').onclick = async () => { enter(); for (let i = 0; i < 6; i++) shoot(W * [.13, .87, .17, .84, .10, .91][i], [560, 640, 980, 930, 300, 330][i], false, i * .10, .85, [0, 3, 2, 0, 4, 0][i], [2, 0, 3, 7, 5, 6][i]); await wait(1450); const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', .93)); leave(); b ? done(b, 'spring-festival-card-2027.jpg') : msg(S.fail) };
$('vid').onclick = async () => {
  const type = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type || !cv.captureStream) return msg(S.norec);
  const AC = window.AudioContext || window.webkitAudioContext, A = AC && new AC(), bs = document.querySelectorAll('#dock button,header a,header select'); bs.forEach(b => b.disabled = true); let src = null;
  try {
    let tune = null; try { const buf = await A.decodeAudioData(await (await fetch('card.mp3')).arrayBuffer()), out = A.createMediaStreamDestination(); src = A.createBufferSource(); src.buffer = buf; src.connect(out); tune = out.stream.getAudioTracks()[0] } catch { src = null }
    enter(); await wait(120); const st = cv.captureStream(30); if (tune) st.addTrack(tune);          // 先換成 1080 x 1920 再開始錄，尺寸中途不變
    const ch = [], rec = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 1e7 }); rec.ondataavailable = e => e.data.size && ch.push(e.data); const end = new Promise((r, j) => { rec.onstop = r; rec.onerror = j });
    rec.start(500); src?.start(); for (let i = 10; i > 0; i--) { msg(say('rec', i)); await wait(1000) } rec.stop(); await end; leave(); msg(''); done(new Blob(ch, { type: type.split(';')[0] }), 'spring-festival-card-2027.' + (type.includes('mp4') ? 'mp4' : 'webm'))
  } catch { leave(); msg(S.fail) }
  A?.close(); bs.forEach(b => b.disabled = false)
};

/* ---------- 換語言：與兩個網站共用同一個設定 ---------- */
const saved = () => { try { const v = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY); return L[v] ? v : null } catch { return null } };
const loadedFonts = {};
function fonts(extra = '') {
  const fam = { zh: 'Noto+Serif+TC', ja: 'Noto+Serif+JP', ko: 'Noto+Serif+KR' }[lang] || 'Noto+Serif';
  if (!loadedFonts[fam]) { loadedFonts[fam] = 1; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Inter:wght@700&family=${{ ja: 'Noto+Sans+JP', ko: 'Noto+Sans+KR' }[lang] || 'Noto+Sans+TC'}:wght@400;700;900&family=${fam}:wght@600;700&display=swap`; l.onload = () => fonts(); document.head.append(l); return }
  const F = document.fonts, s = NAMES.map(n => n[1]).join('') + S.g + S.w + extra; F?.load(`700 40px ${SERIF[lang] || '"Noto Serif"'}`, s).catch(() => { }); F?.load('600 40px "CG"', S.g + extra).catch(() => { }); F?.load('400 40px "YB"', '新年快樂春節羊大吉').catch(() => { }); F?.load('700 40px Inter').then(atlas).catch(() => { })
}
async function setLang(c, quiet) {
  lang = L[c] ? c : 'zh'; S = L[lang]; document.documentElement.lang = S.html; document.title = `${S.t} · Ludwig Cheung`; if (!quiet) try { localStorage.setItem(KEY, lang) } catch { }
  document.querySelectorAll('[data-t]').forEach(e => e.textContent = S[e.dataset.t]); document.querySelectorAll('[data-p]').forEach(e => e.placeholder = S[e.dataset.p]); document.querySelectorAll('[data-a]').forEach(e => e.setAttribute('aria-label', S[e.dataset.a]));
  $('enter').textContent = S.enter[+JP]; $('lang').value = lang; ac.font = '600 14px sans-serif'; $('lang').style.setProperty('--w', Math.ceil(ac.measureText(S.name).width) + 60 + 'px'); setPlay(playing); bar(); fonts(card.t + card.w + card.n);
  if (lang !== 'zh' && !TR[lang]) { const l = lang; for (const f of [l, 'en']) try { TR[f] ??= await (await fetch(f + '.json')).json(); break } catch { } if (l !== lang) return }
  if (MS.length) { atlas(); go(idx, true) } requestAnimationFrame(measure)
}
$('lang').append(...Object.keys(L).map(k => { const o = document.createElement('option'); o.value = k; o.textContent = L[k].name; o.lang = L[k].html; return o })); $('lang').onchange = e => { setLang(e.target.value); if (!card.own && !card.from) { card.t = card.w = '' } };

/* ---------- 開始 ---------- */
async function boot(st = {}) {
  MS = await (await fetch('cap.json')).json(); if (gl) init();
  const got = read(location.hash); await setLang(got ? lang : saved() || 'zh', true); size(); go(st.idx ?? 0, true); year = MS[idx][0];
  if (got) { V.length = 0; go(601, true); setMode('card'); msg(card.n ? say('got', card.n) : S.got0) }
  else if (st.idx == null) { if (still) setMode('card'); else { show = 1; hello = 4.2; pf = 0 } }
  $('film').hidden = Date.now() < window.NY.film; document.body.classList.toggle('nofilm', $('film').hidden);
  new ResizeObserver(measure).observe($('dock')); requestAnimationFrame(loop);
  if (window.NY.live) setInterval(() => { if (!window.NY.open() && !recording && !document.querySelector('dialog[open]')) location.replace(window.NY.next()) }, 5000)
}
addEventListener('hashchange', () => { if (read(location.hash)) { stop(); setMode('card'); bar(); msg(card.n ? say('got', card.n) : S.got0) } });

window.__ny = boot;
window.NY.boot ? window.NY.boot(boot) : boot();
})();
