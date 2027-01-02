// Os quatro vetores da matriz de instância guardam dados da animação, não uma matriz:
// world0 = x, y, z, direção | world1 = estado, tempo, passo, semente (negativa em montados)
// world2 = cor do exército, seleção | world3 = escala, inclinação x, inclinação z, mergulho
// O atributo "tangent" leva: camada da textura, u, v e brilho.
const COMMON = `
precision highp float;
uniform vec3 sun; uniform vec3 cam; uniform vec3 fogCol; uniform float time;
`;
const NOISE = `
float h2(vec2 p){ p = fract(p*vec2(0.1031,0.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float dryness(vec2 q){ return smoothstep(0.40,0.80, ns(q*0.018+3.0)*0.55+ns(q*0.05)*0.35+ns(q*0.21)*0.12); }
float roadAt(float x){ return -46.0 + 46.0*sin(x*0.007) + 14.0*sin(x*0.021); }
`;
const LIGHT = `
// Sombra que um soldado projeta no outro: mapa visto do sol, só perto da câmera.
uniform highp sampler2D sunMap; uniform float sunOn;
float sunlit(vec3 l){
  vec2 e = abs(l.xy-0.5); float edge = smoothstep(0.44,0.5,max(e.x,e.y)); if(sunOn < 0.5 || edge > 0.99) return 1.0;
  float t = 0.8/1536.0, z = l.z-0.0009, s = 0.0; for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-t:t, (i==0||i==2)?-t:t)*(i==0||i==3?1.0:1.6); s += clamp((texture(sunMap,l.xy+o).r-z)*1400.0+1.0,0.0,1.0); }
  return mix(s*0.25,1.0,edge); }
vec3 ambient(vec3 n){ return mix(vec3(0.40,0.33,0.25), vec3(0.47,0.56,0.72), n.y*0.5+0.5); }
vec3 lit(vec3 base, vec3 n, float shade, float ao){
  float d = max(dot(n, -sun), 0.0);
  return base * (ambient(n)*0.68*ao + vec3(2.78,2.24,1.54)*d*shade*mix(0.3,1.0,ao));
}
vec3 finish(vec3 c, vec3 ray, float dist){
  float f = 1.0 - exp(-pow(dist*0.00046, 1.45));
  vec3 fc = fogCol + vec3(0.36,0.22,0.06)*pow(max(dot(ray,-sun),0.0),6.0);
  c = mix(c, fc, clamp(f,0.0,1.0)) * 1.12;
  c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  c = pow(clamp(c,0.0,1.0), vec3(1.0/2.2));
  float l = dot(c, vec3(0.3,0.59,0.11)); c = mix(vec3(l), c, 0.9); c += (vec3(0.02,0.008,-0.012)*l + vec3(-0.012,0.0,0.018)*(1.0-l)); return clamp(c, 0.0, 1.0);
}
float cloud(vec2 p){ vec2 q = p*0.0075 + vec2(time*0.012, time*0.006);
  float v = sin(q.x*1.7+sin(q.y*1.3))*sin(q.y*1.9+sin(q.x*0.9)*1.4); return 0.66 + 0.34*smoothstep(-0.35,0.25,v); }
`;

export const soldierVS = `${COMMON}
attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 uv; attribute vec2 uv2; attribute vec4 tangent;
attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
uniform mat4 viewProjection; uniform mat4 sunVP; uniform float shadow; varying vec3 vL;
varying vec3 vN; varying vec4 vC; varying vec3 vP; varying vec4 vT; varying vec4 vM; varying vec3 vS;
vec3 rx(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, p.y*c-p.z*s, p.y*s+p.z*c); }
vec3 rz(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x*c-p.y*s, p.x*s+p.y*c, p.z); }
void main(){
  vec3 p = position, n = normal; float tag = uv.x, st = world1.x, t = world1.y, ph = world1.z, seed = abs(world1.w), horse = step(world1.w,-0.0001);
  bool weapon = tag > 8.5 && tag < 9.7; float spear = step(9.2,tag);
  vec3 piv = vec3(uv2.y, uv.y, weapon ? 0.0 : uv2.x);
  float walk = step(0.5,st)*step(st,1.5), run = step(1.5,st)*step(st,2.5), fight = step(2.5,st)*step(st,3.5);
  float dead = step(3.5,st)*step(st,4.5), thr = step(4.5,st)*step(st,5.5), brace = step(5.5,st)*step(st,6.5);
  float cheer = step(7.5,st)*step(st,8.5), down = step(8.5,st)*step(st,9.5), block = step(9.5,st)*step(st,10.5)*(1.0-smoothstep(0.2,0.4,t)), shell = step(10.5,st);
  float sw = sin(ph), amp = (walk*0.5 + run*0.85 + step(10.5,st)*0.4), idle = sin(time*1.4+seed*40.0)*0.035, low = position.y;
  // Braço da arma: ombro (arm), cotovelo (el) e inclinação final da arma (W).
  float arm = 0.1+idle, el = -1.0, W = mix(0.45, 0.05, spear)+idle*0.6+(seed-0.5)*0.12;
  arm = mix(arm, 0.05+sw*0.3*(1.0-horse), walk); arm = mix(arm, 0.1+sw*0.55*(1.0-horse), run); el = mix(el,-1.25,run); W = mix(W, mix(0.75,1.25,spear), run);
  float hit = smoothstep(0.0,0.14,t)*(1.0-smoothstep(0.2,0.75,t)), cut = step(0.55,fract(seed*13.0))*(1.0-spear);
  vec3 a0 = mix(vec3(0.65,-1.75,1.45), vec3(-2.1,-1.1,-0.4), cut), a1 = mix(vec3(-1.15,-0.12,1.55), vec3(-0.95,-0.25,1.75), cut), f0 = mix(a0,a1,hit);
  arm = mix(arm,f0.x,fight); el = mix(el,f0.y,fight); W = mix(W,f0.z,fight);
  float fling = smoothstep(0.0,0.28,t); arm = mix(arm, mix(-2.5,-0.7,fling), thr); el = mix(el, mix(-1.1,-0.1,fling), thr); W = mix(W, mix(1.2,1.8,fling), thr);
  arm = mix(arm,0.25,brace); el = mix(el,-1.15,brace); W = mix(W,1.3,brace);
  arm = mix(arm,-2.5+sin(time*7.0+seed*30.0)*0.35,cheer); el = mix(el,-0.35,cheer); W = mix(W,mix(1.1,1.5,spear)+sin(time*7.0+seed*30.0)*0.2,cheer); W = mix(W,1.45,shell*spear);
  // Postura própria de cada homem: pés afastados, peso numa perna, tronco e escudo um pouco diferentes.
  float being = step(-0.5,st), foot = being*(1.0-horse)*(1.0-walk)*(1.0-run)*(1.0-dead), lead = fract(seed*23.0) > 0.35 ? 1.0 : -1.0, turn = (fract(seed*41.0)-0.5)*0.42*foot*(1.0-shell);
  turn = mix(turn, mix(0.45,-0.4,hit), fight*(1.0-horse)); turn = (turn + sw*(walk*0.07+run*0.13)*(1.0-horse))*being;
  arm += (fract(seed*61.0)-0.5)*0.22*foot; W += (fract(seed*77.0)-0.5)*0.3*foot*(1.0-spear);
  vec3 elbow = vec3(piv.x, piv.y-0.24, 0.0);
  if(tag > 0.5 && tag < 2.5){
    float s = tag < 1.5 ? 1.0 : -1.0, a = s*sw*amp + s*fight*(0.28+hit*0.12) + s*lead*foot*(0.09+0.13*fract(seed*9.0))*(1.0-fight), fl = foot*(0.06+0.12*step(0.0,-s*lead)) + max(0.0,-cos(ph)*s)*(walk*0.7+run*1.5) + run*0.25;
    vec3 k = vec3(piv.x, piv.y-0.41, 0.0); fl *= 1.0-smoothstep(k.y-0.05,k.y+0.07,p.y); p = rx(p-k,fl)+k; n = rx(n,fl);
    p = rx(p-piv,a)+piv; n = rx(n,a); float o = -s*foot*(0.05+0.05*fract(seed*5.0)); p = rz(p-piv,o)+piv; }
  else if(tag < 0.5 && being > 0.5 && horse < 0.5 && p.y < 0.86){ // o saiote acompanha as coxas
    float sd = clamp(-p.x*9.0,-1.0,1.0), a = sd*sw*amp + sd*fight*(0.28+hit*0.12) + sd*lead*foot*(0.09+0.13*fract(seed*9.0))*(1.0-fight); p.z += (p.y-0.86)*sin(a)*0.85; p.x *= 1.0+foot*0.12*(0.86-p.y)/0.3; p.z *= 1.0+(walk*0.1+run*0.25)*(0.86-p.y)/0.3; }
  else if(tag > 2.5 && tag < 3.5){ float eb = el*(1.0-smoothstep(elbow.y-0.05,elbow.y+0.06,p.y)); p = rx(p-elbow,eb)+elbow; n = rx(n,eb); p = rx(p-piv,arm)+piv; n = rx(n,arm); }
  else if(tag > 3.5 && tag < 4.5){ float a = (fract(seed*53.0)-0.5)*0.16*foot -0.16*fight - 0.34*brace - sw*amp*0.12 + idle*0.5 - block*0.55 - thr*0.35 - cheer*0.35; a = mix(a,-1.62+(seed-0.5)*0.12,shell); p = rx(p-piv,a)+piv; n = rx(n,a); }
  else if(tag > 4.5 && tag < 8.5){
    float o = tag < 5.5 ? 0.0 : tag < 6.5 ? mix(3.14,0.5,run) : tag < 7.5 ? mix(1.57,3.3,run) : mix(4.71,3.7,run), hind = step(6.5,tag);
    float fl = max(0.0,-cos(ph+o))*(walk*0.8+run*1.3)*mix(1.0,-0.55,hind); vec3 k = vec3(piv.x, 0.55, piv.z-0.13*hind);
    if(p.y < 0.6){ p = rx(p-k,fl)+k; n = rx(n,fl); }
    float a = sin(ph+o)*(walk*0.4+run*0.72); p = rx(p-piv,a)+piv; n = rx(n,a); }
  else if(weapon){ vec3 hand = vec3(piv.x, uv2.x, 0.0); float w = W-arm-el; p = rx(p-hand,w)+hand; n = rx(n,w); p = rx(p-elbow,el)+elbow; n = rx(n,el); p = rx(p-piv,arm)+piv; n = rx(n,arm); }
  else if(tag > 9.7 && tag < 10.5){ float k = abs(p.y-piv.y), w = sin(time*2.6+world0.x*0.35+world0.z*0.2+p.y*1.7+p.x*2.2); p.z += w*0.06*k - (run*0.4+walk*0.1)*k*horse; p.x += w*0.03*k; n = normalize(n+vec3(w*0.25,0.0,0.0)); }
  else if(tag > 10.5){ float a = (sin(time*0.6+seed*60.0)*0.3-turn*0.6)*(1.0-dead)*(1.0-fight), c=cos(a), s=sin(a); p = vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }
  if(horse < 0.5 && (tag < 0.5 || tag > 2.5)){ float c = cos(turn), s = sin(turn); p.xz = vec2(p.x*c+p.z*s, -p.x*s+p.z*c); n.xz = vec2(n.x*c+n.z*s, -n.x*s+n.z*c); p.x += (seed-0.5)*0.05*foot*step(1.0,p.y); }
  p.y += abs(sw)*(walk*0.025+run*0.07); p.z += hit*fight*0.1*(1.0-horse);
  if(tag < 0.5 || (tag > 2.5 && tag < 4.5) || tag > 8.5) p = rx(p, (run*0.13+fight*0.09)*(1.0-dead)*(1.0-horse));
  if(horse > 0.5 && run > 0.5) p = rx(p, sin(ph+0.8)*0.045);
  if(block > 0.0) p = rx(p,-0.1*block);
  // Derrubado: cai de costas, depois se ergue.
  if(down > 0.5 && horse < 0.5){ float k = smoothstep(0.0,0.25,t)*(1.0-smoothstep(1.2,1.9,t)); p = rx(p,-1.45*k); n = rx(n,-1.45*k); p.y += 0.14*k; }
  if(dead > 0.5){ float k = clamp(t*1.7,0.0,1.0); k = k*k; float side = seed > 0.5 ? 1.0 : -1.0, a = k*1.5*side;
    if(horse > 0.5){ p = rz(p,a); n = rz(n,a); p.y += 0.26*k; } else { if(fract(seed*7.0) > 0.4){ p = rx(p,a); n = rx(n,a); } else { p = rz(p,a); n = rz(n,a); } p.y += 0.13*k; } }
  p = rx(p, world3.w); n = rx(n, world3.w);
  p *= world3.x;
  float c = cos(world0.w), s = sin(world0.w);
  p = vec3(p.x*c+p.z*s, p.y, -p.x*s+p.z*c); n = normalize(vec3(n.x*c+n.z*s, n.y, -n.x*s+n.z*c));
  if(dead > 0.5) p.y += dot(p.xz, world3.yz);
  if(shadow > 0.5){ float h = max(p.y,0.0); p.xz += sun.xz/(-sun.y)*h; p.y = dot(p.xz, world3.yz) + 0.06; }
  vec3 w = p + world0.xyz; vP = w; vN = n; vC = color; vT = world2; vM = tangent; vL = (sunVP*vec4(w+n*0.05,1.0)).xyz*0.5+0.5;
  vS = vec3(seed, mix(0.5, 1.0, smoothstep(-0.1,1.25,low))*(1.0-dead*0.15), dead);
  gl_Position = viewProjection * vec4(w,1.0);
}`;

export const soldierFS = `${COMMON}
uniform float shadow; uniform highp sampler2DArray gear;
varying vec3 vN; varying vec4 vC; varying vec3 vP; varying vec4 vT; varying vec4 vM; varying vec3 vS; varying vec3 vL;
${LIGHT}
void main(){
  float d = distance(cam, vP);
  if(shadow > 0.5){ gl_FragColor = vec4(0.035,0.035,0.06, 0.55*(1.0-smoothstep(420.0,760.0,d))); return; }
  float team = floor(vC.a+0.001), ao = fract(vC.a+0.001)*vS.y; ao = clamp(ao*1.04,0.0,1.0);
  float mat = floor(vM.x+0.5), s1 = fract(vS.x*17.3), s2 = fract(vS.x*31.7);
  if(mat > 8.5 && mat < 9.5 && s2 > 0.5) mat = 19.0; // dois emblemas no mesmo exército
  vec4 tx = texture(gear, vec3(vM.yz, mat));
  // Folhas esculpidas: pele, lã, metal ou pelo, e cavalo.
  bool sheet = mat > 20.5; if(sheet) mat = mat < 21.5 ? 6.0 : mat < 22.5 ? 1.0 : mat < 23.5 ? (vM.w > 0.3 ? 7.0 : 14.0) : 13.0;
  if(sheet) tx.rgb *= mat < 1.5 ? 1.12 : mat < 6.5 ? 1.2 : mat < 7.5 ? 1.1 : mat < 14.5 && mat > 13.5 ? 0.9 : 1.2; else if(mat > 4.5 && mat < 6.5) tx.rgb *= 1.14;
  // Tintas de época: o vermelho e o roxo puxam para a terra; escudos têm desgaste e sujeira embaixo.
  if(d < 60.0 && (mat > 8.5 && mat < 12.5 || mat > 15.5 && mat < 16.5 || mat > 18.5 && mat < 19.5)){ vec2 q = vM.yz*vec2(5.0,8.0)+vS.x*37.0; float w = sin(q.x*1.7+sin(q.y*2.1))*sin(q.y*1.3+sin(q.x*2.7)*1.6); tx.rgb *= (0.80+0.13*w+0.12*s1)*mix(0.72,1.05,smoothstep(0.0,0.55,vM.z)); }
  vec3 tint = mix(vC.rgb, vC.rgb*vT.rgb, team);
  if(team > 0.5) tint = mix(tint, vec3(dot(tint,vec3(0.35,0.5,0.15)))*vec3(1.15,0.95,0.75), 0.20);
  // Lã desbotada em graus diferentes; bronze mais novo ou mais velho; cabelos variados.
  if(mat > 0.5 && mat < 1.5) tint = mix(tint, vec3(dot(tint,vec3(0.4)))*vec3(1.25,1.0,0.82), s1*0.6)*0.82;
  if(mat > 6.5 && mat < 7.5) tint *= mix(vec3(0.72,0.66,0.6), vec3(1.08,1.05,1.0), s2);
  if(mat > 1.5 && mat < 2.5) tint *= 0.8;
  if(mat > 13.5 && mat < 14.5 && team < 0.5) tint *= 0.7+0.6*s1;
  if(mat > 12.5 && mat < 13.5){ tint *= 0.93; vec3 coat = s1 < 0.35 ? vec3(1.0) : s1 < 0.6 ? vec3(0.62,0.52,0.5) : s1 < 0.82 ? vec3(1.18,1.02,0.82) : vec3(0.36,0.32,0.34); tint *= vC.r > 0.7 ? vec3(0.94+0.1*s1) : coat; }
  if(mat > 4.5 && mat < 6.5 && team < 0.5){ vec3 k = mix(vec3(0.74,0.68,0.64), vec3(1.08,1.04,1.0), s2); tint *= k; tx.rgb *= mix(k, vec3(1.0), tx.a); }
  vec3 base = pow(tx.rgb * mix(vec3(1.0), tint, tx.a), vec3(2.2)) * (0.86+0.28*s1);
  // Poeira da marcha nas pernas e barras.
  base = mix(base, vec3(0.20,0.145,0.085), (1.0-smoothstep(0.5,0.74,vS.y))*0.45 + vS.z*0.25);
  vec3 n = normalize(vN), v = normalize(cam-vP); if(dot(n,v) < -0.2) n = -n;
  // Relevo tirado da própria textura: anéis da malha, dobras do pano, veios e traços do rosto.
  if(d < 32.0){ float amp = mat < 0.5 ? 0.002 : mat < 1.5 ? 0.014 : mat < 2.5 ? 0.007 : mat < 4.5 ? 0.006 : mat < 6.5 ? 0.007 : mat < 7.5 ? 0.0035 : mat < 8.5 ? 0.005 : mat < 13.5 ? 0.0025 : mat < 14.5 ? 0.010 : mat > 16.5 && mat < 18.5 ? 0.012 : 0.0025;
    float hg = dot(tx.rgb,vec3(0.333))*amp*(1.0-smoothstep(18.0,32.0,d)); vec3 px = dFdx(vP), py = dFdy(vP), r1 = cross(py,n), r2 = cross(n,px); float det = dot(px,r1), D = abs(det); vec3 gr = sign(det)*(dFdx(hg)*r1+dFdy(hg)*r2); float gl = length(gr); gr *= min(1.0, D*1.2/max(gl,1e-9)); n = normalize(D*n - gr); }
  float sh = cloud(vP.xz)*sunlit(vL); vec3 c = lit(base, n, sh, ao);
  vec3 h = normalize(v - sun); float g = vM.w, nv = max(dot(n,v),0.0);
  if(g > 0.02){ vec3 r = reflect(-v,n); vec3 env = mix(vec3(0.16,0.12,0.07), vec3(0.62,0.74,0.92), smoothstep(-0.25,0.5,r.y)); env += vec3(0.75,0.6,0.42)*smoothstep(0.35,0.95,dot(r,-sun))*sh;
    c = mix(c, base*env*3.0*ao, g*0.62); c += (base*1.6+0.12)*vec3(2.6,2.2,1.7)*pow(max(dot(n,h),0.0), mix(12.0,60.0,g))*g*sh*tx.r*ao; }
  c += ambient(n)*base*pow(1.0-nv,3.0)*0.6*ao + (base+0.02)*vec3(2.0,1.6,1.05)*pow(1.0-nv,4.0)*max(dot(-v,-sun)*0.5+0.5,0.0)*sh*ao; // contorno de sol
  c = mix(c, c*1.1+vec3(0.02,0.014,0.004), vT.a);
  gl_FragColor = vec4(finish(c,-v,d),1.0);
}`;

export const depthFS = `precision highp float; void main(){ gl_FragColor = vec4(gl_FragCoord.z,0.0,0.0,1.0); }`;

export const leafVS = `${COMMON}${NOISE}
uniform highp sampler2D sunMap; uniform float sunOn; uniform mat4 sunVP;
attribute vec3 position; attribute vec3 normal; attribute vec4 tangent;
attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
uniform mat4 viewProjection; uniform float shadow; uniform vec4 focus;
varying vec3 vN; varying vec3 vP; varying vec4 vM; varying vec4 vK;
void main(){
  vec3 p = position*world3.x; float grass = world1.x, k = grass > 0.5 ? position.y : clamp(position.y*0.12,0.0,1.0);
  if(grass > 0.5) p.y *= (1.0-smoothstep(focus.w-24.0, focus.w, distance(world0.xz, focus.xz)))*(1.0-smoothstep(20.0,40.0,cam.y-world0.y));
  float c = cos(world0.w), s = sin(world0.w); p = vec3(p.x*c+p.z*s, p.y, -p.x*s+p.z*c); vec3 n = vec3(normal.x*c+normal.z*s, normal.y, -normal.x*s+normal.z*c);
  float w = sin(time*1.9+world0.x*0.22+world0.z*0.17+position.y*0.5)*0.6+sin(time*4.3+world0.x*1.3+position.x*2.0)*0.25;
  p.xz += vec2(0.8,0.45)*w*k*(grass > 0.5 ? 0.22 : 0.3);
  p.y += dot(p.xz, world3.yz)*(grass > 0.5 ? 1.0 : 0.0);
  if(shadow > 0.5){ float h = max(p.y,0.0); p.xz += sun.xz/(-sun.y)*h; p.y = dot(p.xz, world3.yz)+0.07; }
  vP = p+world0.xyz; vN = n; vM = tangent; vK = vec4(grass, abs(world1.w), world1.y, 1.0);
  if(grass > 0.5 && sunOn > 0.5){ vec3 l = (sunVP*vec4(vP,1.0)).xyz*0.5+0.5; vec2 e = abs(l.xy-0.5); if(max(e.x,e.y) < 0.49) vK.w = mix(0.25, 1.0, clamp((texture(sunMap,l.xy).r-l.z)*1400.0+2.0,0.0,1.0)); }
  gl_Position = viewProjection*vec4(vP,1.0);
}`;
export const leafFS = `${COMMON}
uniform float shadow; uniform highp sampler2DArray leaf; varying vec3 vN; varying vec3 vP; varying vec4 vM; varying vec4 vK;
${LIGHT}
void main(){
  float d = distance(cam,vP); vec4 tx = texture(leaf, vec3(vM.yz, floor(vM.x+0.5))); if(tx.a < mix(0.42,0.24,smoothstep(20.0,260.0,d))) discard;
  if(shadow > 0.5){ gl_FragColor = vec4(0.035,0.035,0.06, 0.52*(1.0-smoothstep(600.0,1000.0,d))); return; }
  vec3 base = pow(tx.rgb, vec3(2.2))*(0.75+0.5*vK.y), v = normalize(cam-vP), n = normalize(vN); float sh = cloud(vP.xz), back = pow(max(dot(-v,-sun),0.0),3.0);
  if(vK.x > 0.5){ base = mix(vec3(0.070,0.088,0.026), vec3(0.215,0.158,0.074), vK.z)*(0.84+0.32*vK.y)*(0.5+1.1*tx.g*tx.g); sh *= vK.w; vec3 c = lit(base, vec3(0.0,1.0,0.0), sh, 0.55+0.45*vM.w); c += base*vec3(1.0,0.85,0.45)*back*sh*vM.w; gl_FragColor = vec4(finish(c,-v,d),1.0); return; }
  vec3 c = base*(ambient(n)*0.8 + vec3(2.5,2.1,1.5)*(max(dot(n,-sun),0.0)*0.85+0.1)*sh)*mix(0.2,0.95,vM.w*vM.w); c += base*vec3(1.6,1.6,0.6)*back*sh*0.8;
  gl_FragColor = vec4(finish(c,-v,d),1.0);
}`;

export const groundVS = `${COMMON}
attribute vec3 position; attribute vec3 normal; attribute vec4 color; uniform mat4 viewProjection;
varying vec3 vN; varying vec3 vP; varying vec4 vC;
void main(){ vP = position; vN = normal; vC = color; gl_Position = viewProjection*vec4(position,1.0); }`;
export const groundFS = `${COMMON}
uniform highp sampler2DArray soil; varying vec3 vN; varying vec3 vP; varying vec4 vC; uniform sampler2D splat;
${NOISE}${LIGHT}
vec2 gx, gy;
vec3 soilAt(vec2 q, float l){ return textureGrad(soil, vec3(q*0.21,l), gx, gy).rgb; }
float lum(vec3 c){ return dot(c, vec3(0.33)); }
void main(){
  vec2 q = vP.xz; float d = distance(cam,vP), far = step(0.5,vC.b); float soft = 0.21*(1.0+d*0.022); gx = dFdx(q)*soft; gy = dFdy(q)*soft;
  vec3 n = normalize(vN); float big = lum(texture(soil, vec3(mat2(0.8,0.6,-0.6,0.8)*q*0.031,2.0)).rgb)*2.3;
  // Mapa do terreno: R seco, G terra e estrada, B bosque, A lama.
  vec4 sp = far > 0.5 ? vec4(vC.g,0.0,0.0,0.0) : texture(splat, q/vec2(1400.0,1200.0)+0.5);
  sp.r = mix(sp.r, 0.55, far > 0.5 ? 1.0-smoothstep(0.0,220.0,max(abs(q.x)-640.0,abs(q.y)-540.0)) : smoothstep(-120.0,0.0,max(abs(q.x)-660.0,abs(q.y)-560.0)));
  vec3 c = vec3(0.0); float fine = 0.5;
  { vec3 G = sp.r < 0.97 ? soilAt(q,0.0) : vec3(0.3), D = sp.r > 0.03 ? soilAt(q+13.0,1.0) : vec3(0.3); fine = clamp(lum(mix(G,D,sp.r))*1.5,0.0,1.0);
    c = mix(G*vec3(0.80,0.88,0.90), D*vec3(0.84,0.85,0.95), smoothstep(0.1,0.95,sp.r+(lum(D)-lum(G)-0.12)*1.1)); }
  if(sp.g > 0.01) c = mix(c, soilAt(q+31.0,2.0), smoothstep(0.25,0.7,sp.g+(fine-0.5)*0.4));
  if(sp.b > 0.01) c = mix(c, soilAt(q+57.0,3.0), smoothstep(0.2,0.75,sp.b+(fine-0.5)*0.5));
  if(sp.a > 0.01) c = mix(c, soilAt(q+31.0,2.0)*vec3(0.56,0.58,0.62), smoothstep(0.12,0.9,sp.a+(fine-0.5)*0.7));
  float steep = smoothstep(0.90,0.76,n.y+(fine-0.5)*0.1); if(steep > 0.01) c = mix(c, soilAt(q+5.0,4.0), steep);
  c = pow(c, vec3(2.2));
  // Lavouras ao redor do campo de batalha.
  float farm = smoothstep(0.0,40.0,max(abs(q.x)-470.0,abs(q.y)-370.0))*smoothstep(0.93,0.97,n.y);
  if(farm > 0.01){ vec2 r = mat2(0.94,0.34,-0.34,0.94)*q/vec2(96.0,62.0), e = abs(fract(r)-0.5)*2.0; float k = h2(floor(r)+17.0), fw = clamp(fwidth(r.x)+fwidth(r.y),0.004,0.2)*1.5; farm *= step(k,0.62)*(1.0-smoothstep(900.0,1500.0,length(q)));
    vec3 crop = k < 0.2 ? vec3(0.27,0.195,0.085) : k < 0.42 ? vec3(0.085,0.115,0.035) : vec3(0.125,0.088,0.048); crop *= 0.85+0.25*sin(r.x*230.0)*(1.0-smoothstep(60.0,260.0,d)); c = mix(c, mix(vec3(0.035,0.05,0.018), crop, 1.0-smoothstep(0.95-fw,0.95+fw,max(e.x,e.y))), farm*0.85); }
  // Mata nas serras e pedra exposta nas encostas distantes.
  if(far > 0.5){ float hi = smoothstep(18.0,80.0,vP.y), t2 = clamp(lum(texture(soil,vec3(q.yx*0.013,0.0)).rgb)*1.5,0.0,1.0), m = vC.r+(t2-0.45)*0.25; c = mix(c, vec3(0.030,0.047,0.020)*(0.7+0.9*t2), smoothstep(0.42,0.56,m+hi*0.06)*hi*0.85); c = mix(c, vec3(0.20,0.18,0.15)*(0.6+1.0*t2), smoothstep(0.86,0.70,n.y+(m-0.5)*0.2)*hi*0.8); }
  // Manchas largas de tom, para o campo não parecer liso; vêm prontas em cada vértice.
  c *= mix(vec3(0.80,0.84,0.86), vec3(1.16,1.08,0.96), vC.a);
  c *= 0.6+0.4*big;
  float h = lum(c), wet = sp.a*smoothstep(0.55,0.35,fine)*0.8; n = normalize(n + vec3(dFdx(h),0.0,dFdy(h))*(-1.6)*(1.0-smoothstep(20.0,90.0,d)));
  vec3 v = normalize(cam-vP); vec3 o = lit(c, n, cloud(q), 1.0);
  o += vec3(0.9,0.95,1.0)*(pow(max(dot(n,normalize(v-sun)),0.0),60.0)*0.5+pow(1.0-max(dot(n,v),0.0),4.0)*0.08)*wet;
  gl_FragColor = vec4(finish(o,-v,d),1.0);
}`;

export const skyVS = `${COMMON}
attribute vec3 position; uniform mat4 viewProjection; varying vec3 vD;
void main(){ vD = position; vec4 p = viewProjection*vec4(position*900.0+cam,1.0); gl_Position = vec4(p.xy,p.w*0.99998,p.w); }`;
export const skyFS = `${COMMON}
varying vec3 vD;
${NOISE}
float fbm(vec2 q){ return ns(q)*0.5+ns(q*2.03+1.7)*0.26+ns(q*4.1+5.1)*0.14+ns(q*8.3+9.2)*0.07; }
void main(){
  vec3 d = normalize(vD); float y = max(d.y,0.0), s = max(dot(d,-sun),0.0);
  vec3 c = mix(fogCol, vec3(0.085,0.235,0.56), pow(y,0.5)); c += vec3(0.42,0.25,0.06)*pow(s,5.0) + vec3(1.0,0.8,0.5)*(pow(s,40.0)*0.35+pow(s,1400.0)*9.0);
  vec2 q = d.xz/(y+0.16)*1.15+time*0.004, l = normalize(-sun.xz)*0.16; float a = fbm(q), b = fbm(q+l), m = smoothstep(0.47,0.70,a);
  vec3 cl = mix(vec3(0.46,0.52,0.62), vec3(1.55,1.42,1.22), clamp(0.55+(a-b)*4.5,0.0,1.0)); cl = mix(cl, fogCol*1.1, 0.35*(1.0-y));
  c = mix(c, cl, m*0.9*smoothstep(0.015,0.16,y)); c *= 1.12;
  c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  gl_FragColor = vec4(pow(clamp(c,0.0,1.0),vec3(1.0/2.2)),1.0);
}`;

// Luz suave aos pés dos soldados da tropa marcada, no lugar de contornos.
export const markVS = `${COMMON}
attribute vec3 position; attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
uniform mat4 viewProjection; varying vec2 vU; varying vec4 vK;
void main(){ vU = position.xy*2.0; vK = world1; vec2 q = position.xy*world0.w; gl_Position = viewProjection*vec4(world0.x+q.x, world0.y+dot(q,world2.xy)+0.07, world0.z+q.y, 1.0); }`;
export const markFS = `${COMMON}
varying vec2 vU; varying vec4 vK;
void main(){ float r = length(vU); if(r>1.0) discard; float a = (1.0-smoothstep(0.35,1.0,r))*0.75 + 0.25*smoothstep(0.5,0.72,r)*(1.0-smoothstep(0.72,0.95,r)); gl_FragColor = vec4(vK.rgb, a*vK.a); }`;
export const dustVS = `${COMMON}
attribute vec3 position; attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
uniform mat4 viewProjection; uniform vec3 right; uniform vec3 up; varying vec2 vU; varying float vA; varying float vD; varying float vH;
void main(){ vH = world1.y; vU = position.xy*2.0; vA = world1.x; vec3 w = world0.xyz + (right*position.x + up*position.y)*world0.w; vD = distance(cam,w); gl_Position = viewProjection*vec4(w,1.0); }`;
export const dustFS = `${COMMON}
varying vec2 vU; varying float vA; varying float vD; varying float vH;
void main(){ float r = dot(vU,vU); if(r>1.0) discard; float a = (1.0-r); vec3 c = mix(vec3(0.80,0.71,0.57), mix(vec3(1.0,0.34,0.05), vec3(1.0,0.93,0.6), a*a), vH); gl_FragColor = vec4(c, a*a*vA*mix(smoothstep(4.0,25.0,vD),1.0,vH)); }`;
