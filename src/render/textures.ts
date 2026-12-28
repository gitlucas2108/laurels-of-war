// Texturas próprias, pintadas por código ao abrir o jogo: nenhum arquivo de terceiros.
import type { Scene } from '@babylonjs/core/scene';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';

type Ctx = CanvasRenderingContext2D;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const between = (a: number, b: number) => a + rnd() * (b - a);
function canvas(n: number): Ctx { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true })!; }
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
const fill = (g: Ctx, col: string) => { g.fillStyle = col; g.fillRect(0, 0, g.canvas.width, g.canvas.height); };
// Repete o traço nas bordas para a textura emendar sem costura.
function wrap(g: Ctx, x: number, y: number, r: number, draw: () => void) {
  const n = g.canvas.width; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) if (x + ox > -r && x + ox < n + r && y + oy > -r && y + oy < n + r) { g.save(); g.translate(x + ox, y + oy); draw(); g.restore(); }
}
function speckle(g: Ctx, count: number, lo: number, hi: number, alpha: number, size = 2) { for (let i = 0; i < count; i++) { g.fillStyle = grey(between(lo, hi) | 0, alpha); const s = between(0.6, size); g.fillRect(rnd() * g.canvas.width, rnd() * g.canvas.width, s, s); } }
function blotch(g: Ctx, count: number, col: (k: number) => string, r0: number, r1: number) {
  for (let i = 0; i < count; i++) { const x = rnd() * g.canvas.width, y = rnd() * g.canvas.width, r = between(r0, r1), c = col(rnd()); wrap(g, x, y, r, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
}

// Camadas do equipamento. A máscara diz quanto a cor da peça tinge a textura.
export const L = { plain: 0, cloth: 1, mail: 2, linen: 3, strips: 4, face: 5, skin: 6, metal: 7, wood: 8, scutum: 9, aspis: 10, long: 11, caetra: 12, horse: 13, hair: 14, tile: 15, parma: 16 };
type Paint = [color: (g: Ctx) => void, mask?: (g: Ctx) => void];
const S = 256;

function emblemWings(g: Ctx) { // asas e raio estilizados, desenho deste jogo
  for (const s of [-1, 1]) for (const t of [-1, 1]) { g.save(); g.translate(128, 128); g.scale(s, t); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(14 + k * 2, 24 + k * 14); g.quadraticCurveTo(58 - k * 5, 30 + k * 16, 84 - k * 13, 62 + k * 15); g.quadraticCurveTo(48 - k * 4, 48 + k * 15, 13, 36 + k * 14); g.fill(); } g.restore(); }
}
function emblemMoon(g: Ctx) { // palmeira, símbolo comum nas moedas de Cartago
  g.beginPath(); g.moveTo(118, 206); g.lineTo(123, 104); g.lineTo(133, 104); g.lineTo(138, 206); g.fill();
  for (const s of [-1, 1]) for (const [x, y, k] of [[66, 122, 84], [74, 84, 62], [48, 52, 46], [16, 34, 40]]) { g.beginPath(); g.moveTo(128, 108); g.quadraticCurveTo(128 + s * x * 0.6, k, 128 + s * x, y); g.quadraticCurveTo(128 + s * x * 0.45, k + 17, 128, 108); g.fill(); }
  for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 13, 118, 7, 0, 7); g.fill(); }
  for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; g.beginPath(); g.arc(128 + Math.cos(a) * 103, 128 + Math.sin(a) * 103, 5, 0, 7); g.fill(); }
}
function emblemSpiral(g: Ctx) {
  g.lineCap = 'round'; for (const c of [58, 198]) for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 22; i++) { const a = k * 2.094 + i * 0.2, r = i * 1.9; g.lineTo(128 + Math.cos(a) * r * 1.35, c + Math.sin(a) * r); } g.lineWidth = 8; g.stroke(); }
}
const roundShade = (g: Ctx, strength: number) => { const q = g.createRadialGradient(110, 96, 20, 128, 128, 150); q.addColorStop(0, grey(255, 0.16 * strength)); q.addColorStop(0.6, grey(128, 0)); q.addColorStop(1, grey(0, 0.5 * strength)); fill(g, q as unknown as string); };
const wear = (g: Ctx) => { for (let i = 0; i < 90; i++) { g.strokeStyle = grey(rnd() < 0.5 ? 40 : 235, between(0.08, 0.3)); g.lineWidth = between(0.5, 1.8); const x = rnd() * S, y = rnd() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + between(-22, 22), y + between(-14, 14)); g.stroke(); } };
const cloth = (g: Ctx) => {
  fill(g, grey(196)); for (let x = 0; x < S; x += 2) { g.fillStyle = grey(150, 0.16); g.fillRect(x, 0, 1, S); g.fillRect(0, x, S, 1); }
  for (let i = 0; i < 8; i++) { const x = i * 32 + between(3, 12), q = g.createLinearGradient(x, 0, x + 22, 0); q.addColorStop(0, grey(20, 0)); q.addColorStop(0.45, grey(20, 0.52)); q.addColorStop(0.62, grey(255, 0.3)); q.addColorStop(1, grey(255, 0)); g.fillStyle = q; g.fillRect(x, 0, 22, S); }
};

const PAINT: Paint[] = [
  [g => { fill(g, grey(215)); speckle(g, 2500, 120, 255, 0.12, 3); }],
  [g => { cloth(g); g.fillStyle = grey(60, 0.35); g.fillRect(0, S - 14, S, 6); }],
  [g => { // malha de ferro: anéis alternados
    fill(g, grey(42)); for (let j = 0; j < 32; j++) for (let i = -1; i < 32; i++) { const x = i * 8 + (j % 2) * 4 + 4, y = j * 8 + 4; g.strokeStyle = grey(between(135, 235) | 0); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3.8, 0.2, 5.6); g.stroke(); g.fillStyle = grey(255, 0.8); g.fillRect(x - 1.5, y - 4.5, 2.4, 1.6); }
  }],
  [g => { // couraça de linho: placas costuradas
    fill(g, grey(214)); speckle(g, 5000, 130, 255, 0.14); g.strokeStyle = grey(70, 0.55); g.lineWidth = 2; for (let i = 0; i < 4; i++) g.strokeRect(i * 64 + 4, 6, 56, 244); g.setLineDash([4, 5]); g.strokeStyle = grey(110, 0.7); g.lineWidth = 1.4; for (let i = 0; i < 4; i++) g.strokeRect(i * 64 + 10, 13, 44, 230);
    g.setLineDash([]); g.fillStyle = 'rgba(120,40,26,.75)'; g.fillRect(0, 30, S, 9); g.fillRect(0, 212, S, 9);
  }],
  [g => { // tiras de couro sobre a túnica
    fill(g, grey(40)); for (let i = 0; i < 8; i++) { const x = i * 32 + 2, q = g.createLinearGradient(x, 0, x + 28, 0); q.addColorStop(0, grey(120)); q.addColorStop(0.35, grey(228)); q.addColorStop(1, grey(130)); g.fillStyle = q; g.fillRect(x, 0, 28, 236); g.strokeStyle = grey(60, 0.6); g.strokeRect(x + 4, 4, 20, 226); g.fillStyle = grey(255); g.beginPath(); g.arc(x + 14, 212, 5, 0, 7); g.arc(x + 14, 190, 4, 0, 7); g.fill(); }
  }],
  [g => { // rosto; o centro da imagem é a frente
    fill(g, 'rgb(190,136,102)'); blotch(g, 40, k => (k < 0.5 ? 'rgba(150,92,66,0.2)' : 'rgba(222,170,134,0.2)'), 12, 36);
    g.fillStyle = 'rgba(70,40,26,0.5)'; g.beginPath(); g.moveTo(74, 250); g.quadraticCurveTo(84, 168, 112, 176); g.lineTo(144, 176); g.quadraticCurveTo(172, 168, 182, 250); g.fill();
    g.fillStyle = 'rgba(96,52,36,0.55)'; g.fillRect(94, 104, 28, 16); g.fillRect(134, 104, 28, 16);
    for (const s of [-1, 1]) { const x = 128 + s * 20; g.fillStyle = '#e9ddcf'; g.beginPath(); g.ellipse(x, 116, 9, 4.6, 0, 0, 7); g.fill(); g.fillStyle = '#2c1c12'; g.beginPath(); g.arc(x, 116, 4, 0, 7); g.fill(); g.strokeStyle = '#3a2416'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 12, 102 + (s > 0 ? 3 : 0)); g.lineTo(x + 12, 102 + (s < 0 ? 3 : 0)); g.stroke(); }
    g.fillStyle = 'rgba(112,64,46,0.6)'; g.fillRect(118, 118, 5, 36); g.fillRect(120, 152, 17, 5); g.fillStyle = 'rgb(140,72,58)'; g.fillRect(114, 178, 28, 6); g.fillStyle = 'rgba(40,24,16,0.45)'; g.fillRect(0, 0, 52, S); g.fillRect(204, 0, 52, S);
  }, g => fill(g, grey(0))],
  [g => { fill(g, grey(208)); blotch(g, 26, k => (k < 0.5 ? 'rgba(110,110,110,0.28)' : 'rgba(255,255,255,0.28)'), 16, 44); speckle(g, 1500, 90, 200, 0.12); }],
  [g => { // metal batido, com riscos e bordas escuras
    fill(g, grey(196)); blotch(g, 60, k => (k < 0.5 ? 'rgba(90,90,90,0.25)' : 'rgba(255,255,255,0.3)'), 8, 30); wear(g); g.fillStyle = grey(50, 0.5); g.fillRect(0, S - 12, S, 5); g.fillRect(0, 6, S, 3);
  }],
  [g => { fill(g, grey(190)); for (let i = 0; i < 140; i++) { g.strokeStyle = grey(rnd() < 0.6 ? 70 : 240, 0.22); g.lineWidth = between(0.6, 2.4); const x = rnd() * S; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, 80, x - 6, 160, x, S); g.stroke(); } for (let i = 1; i < 4; i++) { g.fillStyle = grey(30, 0.5); g.fillRect(i * 64, 0, 2, S); } }],
  [g => { fill(g, grey(205)); g.fillStyle = 'rgb(212,166,72)'; emblemWings(g); g.strokeStyle = 'rgb(176,140,74)'; g.lineWidth = 12; g.strokeRect(5, 5, 246, 246); g.fillStyle = 'rgb(168,132,66)'; g.fillRect(120, 0, 16, S); wear(g); roundShade(g, 0.8); },
    g => { fill(g, grey(255)); g.fillStyle = '#000'; emblemWings(g); g.strokeStyle = '#000'; g.lineWidth = 12; g.strokeRect(5, 5, 246, 246); g.fillRect(120, 0, 16, S); }],
  [g => { fill(g, 'rgb(205,190,158)'); g.fillStyle = grey(200); emblemMoon(g); g.strokeStyle = 'rgb(172,126,58)'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); wear(g); roundShade(g, 1); },
    g => { fill(g, '#000'); g.fillStyle = '#fff'; emblemMoon(g); }],
  [g => { fill(g, grey(200)); g.strokeStyle = 'rgb(214,196,150)'; emblemSpiral(g); g.fillStyle = 'rgb(120,92,58)'; g.fillRect(121, 0, 14, S); wear(g); roundShade(g, 0.9); }, g => { fill(g, '#fff'); g.strokeStyle = '#000'; emblemSpiral(g); g.fillStyle = '#000'; g.fillRect(121, 0, 14, S); }],
  [g => { fill(g, 'rgb(150,112,74)'); for (const r of [104, 74, 44]) { g.strokeStyle = r === 74 ? grey(205) : 'rgb(92,62,38)'; g.lineWidth = r === 74 ? 20 : 7; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } wear(g); roundShade(g, 1); }, g => { fill(g, '#000'); g.strokeStyle = '#fff'; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 74, 0, 7); g.stroke(); }],
  [g => { fill(g, grey(196)); blotch(g, 46, k => (k < 0.55 ? 'rgba(70,70,70,0.24)' : 'rgba(255,255,255,0.22)'), 18, 60); for (let i = 0; i < 1500; i++) { g.strokeStyle = grey(rnd() < 0.5 ? 90 : 240, 0.12); const x = rnd() * S, y = rnd() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 7); g.stroke(); } }],
  [g => { fill(g, grey(110)); for (let i = 0; i < 420; i++) { g.strokeStyle = grey(between(30, 250) | 0, 0.4); g.lineWidth = between(1, 3); const x = rnd() * S, y = rnd() * S; wrap(g, x, y, 60, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(between(-6, 6), 24, between(-9, 9), 52); g.stroke(); }); } }],
  [g => { fill(g, grey(90)); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0), v = between(150, 235); q.addColorStop(0, grey(60)); q.addColorStop(0.5, grey(v | 0)); q.addColorStop(1, grey(70)); g.fillStyle = q; g.fillRect(i * 32 + 1, j * 32, 30, 29); } }],
  [g => { fill(g, grey(200)); g.fillStyle = 'rgb(206,162,74)'; rays(g); g.strokeStyle = 'rgb(170,128,60)'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); wear(g); roundShade(g, 1); }, g => { fill(g, '#fff'); g.fillStyle = '#000'; rays(g); g.strokeStyle = '#000'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); }],
];
function rays(g: Ctx) { for (let k = 0; k < 8; k++) { g.save(); g.translate(128, 128); g.rotate((k * Math.PI) / 4); g.beginPath(); g.moveTo(-8, -30); g.lineTo(0, -98); g.lineTo(8, -30); g.fill(); g.restore(); } g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill(); }

function stack(scene: Scene, n: number, layers: Paint[], aniso: number) {
  const data = new Uint8Array(n * n * 4 * layers.length);
  layers.forEach(([color, mask], k) => {
    const g = canvas(n); color(g); const c = g.getImageData(0, 0, n, n).data; let m: Uint8ClampedArray | null = null;
    if (mask) { const h = canvas(n); mask(h); m = h.getImageData(0, 0, n, n).data; }
    // A linha 0 do canvas é o topo; na textura, v = 0 fica embaixo.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = ((n - 1 - y) * n + x) * 4, d = (k * n * n + y * n + x) * 4; data[d] = c[s]; data[d + 1] = c[s + 1]; data[d + 2] = c[s + 2]; data[d + 3] = m ? m[s] : 255; }
  });
  const t = new RawTexture2DArray(data, n, n, layers.length, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = t.wrapR = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = aniso; return t;
}
export const gearTexture = (scene: Scene) => stack(scene, S, PAINT, 4);

// ---------- Solo ----------
const N = 512;
function blades(g: Ctx, count: number, col: () => string, len: number, w: number) {
  for (let i = 0; i < count; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, l = between(len * 0.5, len), b = between(-6, 6), c = col(); wrap(g, x, y, len, () => { g.rotate(a); g.strokeStyle = c; g.lineWidth = between(w * 0.5, w); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(b, l * 0.5, b * 1.6, l); g.stroke(); }); }
}
const pebbles = (g: Ctx, count: number, r0: number, r1: number) => { for (let i = 0; i < count; i++) { const x = rnd() * N, y = rnd() * N, r = between(r0, r1), v = between(105, 185) | 0, a = rnd() * 3; wrap(g, x, y, r * 2, () => { g.rotate(a); g.fillStyle = 'rgba(20,14,8,.45)'; g.beginPath(); g.ellipse(1.5, 2, r * 1.15, r * 0.85, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${(v * 0.92) | 0},${(v * 0.8) | 0})`; g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0, 0, 7); g.fill(); }); } };
const rgb = (r: number, g: number, b: number, k = 0.22) => { const v = 1 + between(-k, k); return `rgba(${(r * v) | 0},${(g * v) | 0},${(b * v) | 0},.85)`; };
const GROUND: Paint[] = [
  [g => { fill(g, 'rgb(74,78,38)'); blotch(g, 60, k => (k < 0.5 ? 'rgba(50,58,26,0.4)' : 'rgba(112,104,54,0.35)'), 24, 80); blades(g, 5200, () => rgb(82, 90, 40, 0.4), 22, 2); blades(g, 2600, () => (rnd() < 0.3 ? rgb(150, 138, 80) : rgb(112, 120, 56)), 18, 1.5); }],
  [g => { fill(g, 'rgb(134,114,70)'); blotch(g, 60, k => (k < 0.5 ? 'rgba(98,80,46,0.4)' : 'rgba(170,148,96,0.4)'), 24, 80); blades(g, 4600, () => rgb(144, 122, 72, 0.35), 24, 1.8); blades(g, 2200, () => (rnd() < 0.25 ? rgb(108, 108, 56) : rgb(186, 164, 108)), 18, 1.3); }],
  [g => { fill(g, 'rgb(122,96,68)'); blotch(g, 110, k => (k < 0.5 ? 'rgba(84,62,42,0.4)' : 'rgba(156,128,94,0.38)'), 10, 60); speckle(g, 16000, 60, 190, 0.22, 3); pebbles(g, 260, 1.5, 6); }],
  [g => { fill(g, 'rgb(66,54,34)'); blades(g, 3600, () => (rnd() < 0.3 ? rgb(116, 84, 44) : rgb(82, 66, 38, 0.4)), 13, 4); blades(g, 700, () => rgb(70, 82, 36), 16, 2.5); }],
  [g => { fill(g, 'rgb(128,120,106)'); blotch(g, 130, k => (k < 0.5 ? 'rgba(80,74,64,0.45)' : 'rgba(170,162,146,0.4)'), 8, 54); pebbles(g, 160, 4, 20); speckle(g, 9000, 70, 210, 0.2, 3); }],
];
export const groundTexture = (scene: Scene) => stack(scene, N, GROUND, 4);

// ---------- Folhagem: recortes com transparência ----------
export const LEAF = { pine: 0, cypress: 1, olive: 2, oak: 3, grass: 4, reed: 5 };
const leaves = (draw: (g: Ctx, white: boolean) => void): Paint => [g => draw(g, false), g => { fill(g, '#000'); draw(g, true); }];
function sprig(count: number, len: number, wid: number, base: [number, number, number], radius: number): Paint {
  return leaves((g, white) => {
    seed = count * 31 + 5; if (!white) fill(g, `rgb(${base.map(v => (v * 0.62) | 0).join()})`);
    for (let i = 0; i < count; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * radius, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = a + between(-0.9, 0.9), v = between(0.6, 1.4) * (1.12 - (y / 256) * 0.4), l = between(len * 0.6, len);
      g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = white ? '#fff' : `rgb(${base.map(q => Math.min(255, q * v) | 0).join()})`; g.beginPath(); g.ellipse(l * 0.4, 0, l, wid * between(0.7, 1.2), 0, 0, 7); g.fill(); g.restore();
    }
  });
}
function tuft(count: number, base: [number, number, number], tip: [number, number, number], w: number): Paint {
  return leaves((g, white) => {
    seed = count * 17 + 3; if (!white) fill(g, `rgb(${base.join()})`);
    for (let i = 0; i < count; i++) {
      const x = between(36, 220), h = between(110, 246), b = (x - 128) * between(0.1, 0.55) + between(-22, 22), v = between(0.75, 1.25), q = g.createLinearGradient(0, S, 0, S - h);
      q.addColorStop(0, `rgb(${base.map(c => (c * v) | 0).join()})`); q.addColorStop(1, `rgb(${tip.map(c => Math.min(255, c * v) | 0).join()})`);
      g.fillStyle = white ? '#fff' : q; g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * 0.4 + b * 0.3, S - h * 0.6, x + b, S - h); g.quadraticCurveTo(x + w * 0.9 + b * 0.3, S - h * 0.6, x + w, S); g.fill();
    }
  });
}
export const leafTexture = (scene: Scene) => stack(scene, S, [
  sprig(330, 26, 3, [84, 104, 48], 98), sprig(300, 17, 6, [56, 78, 42], 104), sprig(210, 19, 6, [126, 136, 98], 100), sprig(230, 17, 10, [92, 106, 44], 98),
  tuft(30, [84, 84, 40], [160, 146, 86], 5), tuft(16, [96, 92, 46], [196, 172, 104], 4),
], 2);
