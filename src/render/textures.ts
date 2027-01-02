// Texturas próprias, pintadas por código ao abrir o jogo: nenhum arquivo de terceiros.
import type { Scene } from '@babylonjs/core/scene';
import face from '../../docs/imagens/rosto.webp';
import corpo from '../../docs/imagens/corpo.webp';
import pano from '../../docs/imagens/pano.webp';
import pecas from '../../docs/imagens/pecas.webp';
import cavalo from '../../docs/imagens/cavalo.webp';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';

type Ctx = CanvasRenderingContext2D;
let LW = 256; // lado do desenho, em unidades de traço; a imagem final pode ter mais pontos
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const between = (a: number, b: number) => a + rnd() * (b - a);
function canvas(n: number): Ctx { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true })!; }
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
const fill = (g: Ctx, col: string) => { g.fillStyle = col; g.fillRect(0, 0, LW, LW); };
// Repete o traço nas bordas para a textura emendar sem costura.
function wrap(g: Ctx, x: number, y: number, r: number, draw: () => void) {
  const n = LW; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) if (x + ox > -r && x + ox < n + r && y + oy > -r && y + oy < n + r) { g.save(); g.translate(x + ox, y + oy); draw(); g.restore(); }
}
function speckle(g: Ctx, count: number, lo: number, hi: number, alpha: number, size = 2) { for (let i = 0; i < count; i++) { g.fillStyle = grey(between(lo, hi) | 0, alpha); const s = between(0.6, size); g.fillRect(rnd() * LW, rnd() * LW, s, s); } }
function blotch(g: Ctx, count: number, col: (k: number) => string, r0: number, r1: number) {
  for (let i = 0; i < count; i++) { const x = rnd() * LW, y = rnd() * LW, r = between(r0, r1), c = col(rnd()); wrap(g, x, y, r, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
}

// Camadas do equipamento. A máscara diz quanto a cor da peça tinge a textura.
export const L = { plain: 0, cloth: 1, mail: 2, linen: 3, strips: 4, face: 5, skin: 6, metal: 7, wood: 8, scutum: 9, aspis: 10, long: 11, caetra: 12, horse: 13, hair: 14, tile: 15, parma: 16, border: 17, plaid: 18, scutumB: 19, flag: 20, body: 21, wool: 22, gear: 23, steed: 24 };
type Paint = [color: (g: Ctx) => void, mask?: (g: Ctx) => void];
const S = 256;

// Animais dos antigos estandartes romanos (Plínio 10.5), em silhueta desenhada para este jogo.
const poly = (g: Ctx, p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 4) i ? g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]) : g.moveTo(p[0], p[1]); g.closePath(); g.fill(); };
function wolf(g: Ctx, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.scale(s, s * 0.62);
  poly(g, [-62, -6, 0, 0, -30, -26, 14, -18, 34, -24, 46, -40, 50, -54, 56, -42, 74, -36, 90, -24, 80, -18, 66, -16, 56, 0, 44, 10, 10, 18, -34, 14, -60, 14, -66, 2]);
  poly(g, [-58, -4, 0, 0, -84, -30, -104, -12, -88, -6, -62, 8]);
  for (const [a, b, c] of [[-54, -74, 44], [-38, -44, 46], [30, 52, 44], [42, 72, 34]]) { g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(a, 6); g.quadraticCurveTo((a + b) / 2 + 5, 24, b, c); g.stroke(); }
  g.restore();
}
function boar(g: Ctx, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.scale(s, s * 0.62);
  poly(g, [-64, 0, 0, 0, -56, -40, -8, -40, 26, -44, 48, -28, 70, -20, 88, 4, 84, 12, 66, 14, 44, 24, 8, 26, -36, 26, -64, 20, -64, 0]);
  for (let k = 0; k < 9; k++) { g.lineWidth = 5; g.beginPath(); g.moveTo(-44 + k * 11, -32 + Math.abs(k - 4)); g.lineTo(-50 + k * 11, -52 + Math.abs(k - 4) * 2); g.stroke(); }
  for (const [a, b] of [[-50, -56], [-32, -30], [22, 24], [42, 50]]) { g.lineWidth = 10; g.beginPath(); g.moveTo(a, 14); g.lineTo(b, 48); g.stroke(); }
  g.lineWidth = 4; g.beginPath(); g.moveTo(74, 6); g.quadraticCurveTo(82, -6, 76, -14); g.stroke(); g.restore();
}
function curl(g: Ctx, x: number, y: number, s: number) { g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i * 0.27, r = 3 + i * 0.95; g.lineTo(x + Math.cos(a) * r * s, y + Math.sin(a) * r * 0.62); } g.stroke(); }
// Dois ramos de louro que se cruzam embaixo.
function laurel(g: Ctx, col: string) {
  g.strokeStyle = g.fillStyle = col; g.lineCap = 'round'; g.lineWidth = 6;
  for (const s of [-1, 1]) {
    g.beginPath(); for (let i = 0; i <= 20; i++) { const a = -1.75 + i * 0.147; g.lineTo(128 + s * Math.cos(a) * 66, 132 - Math.sin(a) * 74); } g.stroke();
    for (let i = 0; i < 9; i++) { const a = -1.4 + i * 0.3, x = 128 + s * Math.cos(a) * 66, y = 132 - Math.sin(a) * 74; for (const o of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(s * (-a + 0.25) + o * s * 0.75 + (s < 0 ? Math.PI : 0) - s * Math.PI / 2); g.beginPath(); g.ellipse(15, 0, 17, 7, 0, 0, 7); g.fill(); g.restore(); } }
  }
}
function emblemWolf(g: Ctx) { wolf(g, 122, 62, 0.92); for (const s of [-1, 1]) { curl(g, 128 + s * 64, 132, s); curl(g, 128 + s * 52, 196, -s); } }
function emblemBoar(g: Ctx) { boar(g, 124, 194, 0.95); for (const s of [-1, 1]) { curl(g, 128 + s * 64, 124, -s); curl(g, 128 + s * 50, 62, s); } }
// Prancha pintada: rubro gasto, borda de couro e lascas até a madeira.
const board = (g: Ctx, emblem: (g: Ctx) => void) => {
  fill(g, grey(246)); blotch(g, 40, k => (k < 0.6 ? 'rgba(70,40,40,0.15)' : 'rgba(255,235,225,0.16)'), 14, 60);
  g.strokeStyle = g.fillStyle = 'rgb(240,206,118)'; emblem(g); g.strokeStyle = 'rgb(206,160,74)'; g.lineWidth = 13; g.strokeRect(5, 5, 246, 246); wear(g);
  for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(150,112,74,${between(0.4, 0.9).toFixed(2)})`; const a = rnd() * 6.28, r = between(70, 124); g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, between(1, 6), between(1, 3), a, 0, 7); g.fill(); }
  roundShade(g, 0.9);
};
const boardMask = (g: Ctx, emblem: (g: Ctx) => void) => { fill(g, '#fff'); g.fillStyle = g.strokeStyle = '#000'; emblem(g); g.lineWidth = 13; g.strokeRect(5, 5, 246, 246); };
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
  fill(g, grey(196)); for (let x = 0; x < S; x += 2) { g.fillStyle = grey(150, 0.07); g.fillRect(x, 0, 1, S); g.fillRect(0, x, S, 1); }
  for (let i = 0; i < 8; i++) { const x = i * 32 + between(3, 12), q = g.createLinearGradient(x, 0, x + 22, 0); q.addColorStop(0, grey(20, 0)); q.addColorStop(0.45, grey(20, 0.3)); q.addColorStop(0.62, grey(255, 0.16)); q.addColorStop(1, grey(255, 0)); g.fillStyle = q; g.fillRect(x, 0, 22, S); }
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
    for (const s of [-1, 1]) { const x = 128 + s * 20, q = g.createRadialGradient(x, 110, 2, x, 112, 21); q.addColorStop(0, 'rgba(84,44,30,0.62)'); q.addColorStop(1, 'rgba(84,44,30,0)'); g.fillStyle = q; g.fillRect(x - 24, 90, 48, 44); const c = g.createRadialGradient(128 + s * 34, 150, 2, 128 + s * 34, 150, 20); c.addColorStop(0, 'rgba(196,104,78,0.35)'); c.addColorStop(1, 'rgba(196,104,78,0)'); g.fillStyle = c; g.fillRect(128 + s * 34 - 20, 130, 40, 40); }
    for (const s of [-1, 1]) { const x = 128 + s * 20; g.fillStyle = '#e9ddcf'; g.beginPath(); g.ellipse(x, 116, 9, 4.6, 0, 0, 7); g.fill(); g.fillStyle = '#2c1c12'; g.beginPath(); g.arc(x, 116, 4, 0, 7); g.fill(); g.strokeStyle = '#3a2416'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 12, 102 + (s > 0 ? 3 : 0)); g.lineTo(x + 12, 102 + (s < 0 ? 3 : 0)); g.stroke(); }
    { const q = g.createLinearGradient(114, 0, 142, 0); q.addColorStop(0, 'rgba(100,54,38,0)'); q.addColorStop(0.22, 'rgba(100,54,38,0.55)'); q.addColorStop(0.5, 'rgba(236,184,148,0.55)'); q.addColorStop(0.78, 'rgba(100,54,38,0.45)'); q.addColorStop(1, 'rgba(100,54,38,0)'); g.fillStyle = q; g.fillRect(114, 112, 28, 42); g.fillStyle = 'rgba(70,34,24,0.7)'; g.beginPath(); g.ellipse(121, 156, 4, 2.4, 0, 0, 7); g.ellipse(135, 156, 4, 2.4, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(150,78,64)'; g.beginPath(); g.ellipse(128, 180, 16, 5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(60,24,18,0.8)'; g.fillRect(113, 179, 30, 2); g.fillStyle = 'rgba(80,42,28,0.35)'; g.beginPath(); g.ellipse(128, 194, 13, 4, 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(40,24,16,0.45)'; g.fillRect(0, 0, 52, S); g.fillRect(204, 0, 52, S);
  }, g => fill(g, grey(0))],
  [g => { fill(g, grey(208)); blotch(g, 26, k => (k < 0.5 ? 'rgba(110,110,110,0.28)' : 'rgba(255,255,255,0.28)'), 16, 44); speckle(g, 1500, 90, 200, 0.12); }],
  [g => { // metal batido, com riscos e bordas escuras
    fill(g, grey(196)); blotch(g, 60, k => (k < 0.5 ? 'rgba(90,90,90,0.25)' : 'rgba(255,255,255,0.3)'), 8, 30); wear(g); g.fillStyle = grey(50, 0.5); g.fillRect(0, S - 12, S, 5); g.fillRect(0, 6, S, 3);
  }],
  [g => { fill(g, grey(190)); for (let i = 0; i < 140; i++) { g.strokeStyle = grey(rnd() < 0.6 ? 70 : 240, 0.22); g.lineWidth = between(0.6, 2.4); const x = rnd() * S; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, 80, x - 6, 160, x, S); g.stroke(); } for (let i = 1; i < 4; i++) { g.fillStyle = grey(30, 0.5); g.fillRect(i * 64, 0, 2, S); } }],
  [g => board(g, emblemWolf), g => boardMask(g, emblemWolf)],
  [g => { fill(g, 'rgb(205,190,158)'); g.fillStyle = grey(200); emblemMoon(g); g.strokeStyle = 'rgb(172,126,58)'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); wear(g); roundShade(g, 1); },
    g => { fill(g, '#000'); g.fillStyle = '#fff'; emblemMoon(g); }],
  [g => { fill(g, grey(200)); g.strokeStyle = 'rgb(214,196,150)'; emblemSpiral(g); g.fillStyle = 'rgb(120,92,58)'; g.fillRect(121, 0, 14, S); wear(g); roundShade(g, 0.9); }, g => { fill(g, '#fff'); g.strokeStyle = '#000'; emblemSpiral(g); g.fillStyle = '#000'; g.fillRect(121, 0, 14, S); }],
  [g => { fill(g, 'rgb(150,112,74)'); for (const r of [104, 74, 44]) { g.strokeStyle = r === 74 ? grey(205) : 'rgb(92,62,38)'; g.lineWidth = r === 74 ? 20 : 7; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } wear(g); roundShade(g, 1); }, g => { fill(g, '#000'); g.strokeStyle = '#fff'; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 74, 0, 7); g.stroke(); }],
  [g => { fill(g, grey(196)); blotch(g, 46, k => (k < 0.55 ? 'rgba(90,90,90,0.1)' : 'rgba(255,255,255,0.12)'), 30, 90); for (let i = 0; i < 1500; i++) { g.strokeStyle = grey(rnd() < 0.5 ? 90 : 240, 0.12); const x = rnd() * S, y = rnd() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 7); g.stroke(); } }],
  [g => { fill(g, grey(110)); for (let i = 0; i < 420; i++) { g.strokeStyle = grey(between(30, 250) | 0, 0.4); g.lineWidth = between(1, 3); const x = rnd() * S, y = rnd() * S; wrap(g, x, y, 60, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(between(-6, 6), 24, between(-9, 9), 52); g.stroke(); }); } }],
  [g => { fill(g, grey(90)); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0), v = between(150, 235); q.addColorStop(0, grey(60)); q.addColorStop(0.5, grey(v | 0)); q.addColorStop(1, grey(70)); g.fillStyle = q; g.fillRect(i * 32 + 1, j * 32, 30, 29); } }],
  [g => { fill(g, grey(200)); g.fillStyle = 'rgb(206,162,74)'; rays(g); g.strokeStyle = 'rgb(170,128,60)'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); wear(g); roundShade(g, 1); }, g => { fill(g, '#fff'); g.fillStyle = '#000'; rays(g); g.strokeStyle = '#000'; g.lineWidth = 15; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke(); }],
  // Túnica clara com barra da cor do exército (Políbio 3.114).
  [g => { cloth(g); g.fillStyle = 'rgba(255,240,206,.35)'; g.fillRect(0, 0, S, S); g.fillStyle = grey(226); g.fillRect(0, 0, S, 58); g.fillStyle = grey(210); g.fillRect(0, S - 58, S, 40); }, g => { fill(g, '#000'); g.fillStyle = '#fff'; g.fillRect(0, S - 58, S, 40); }],
  // Xadrez de lã das calças gaulesas.
  [g => { fill(g, 'rgb(150,118,74)'); for (const [w, c, o] of [[22, 'rgba(74,44,28,.55)', 0], [10, 'rgba(196,164,92,.5)', 34], [6, 'rgba(60,70,44,.6)', 50]] as const) for (let i = o; i < S; i += 64) { g.fillStyle = c; g.fillRect(i, 0, w, S); g.fillRect(0, i, S, w); } speckle(g, 6000, 60, 220, 0.12); }],
  [g => board(g, emblemBoar), g => boardMask(g, emblemBoar)],
  // Estandarte: coroa de louros, o símbolo do jogo, com franja dourada.
  [g => { cloth(g); laurel(g, 'rgb(38,16,12)'); g.fillStyle = 'rgb(214,172,84)'; g.fillRect(0, 0, 9, S); g.fillRect(S - 9, 0, 9, S); }, g => { fill(g, '#fff'); laurel(g, '#000'); g.fillStyle = '#000'; g.fillRect(0, 0, 9, S); g.fillRect(S - 9, 0, 9, S); }],
];
function rays(g: Ctx) { for (let k = 0; k < 8; k++) { g.save(); g.translate(128, 128); g.rotate((k * Math.PI) / 4); g.beginPath(); g.moveTo(-8, -30); g.lineTo(0, -98); g.lineTo(8, -30); g.fill(); g.restore(); } g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill(); }

function stack(scene: Scene, n: number, layers: Paint[], aniso: number, scale = 1) {
  LW = n; n *= scale;
  const data = new Uint8Array(n * n * 4 * layers.length);
  layers.forEach(([color, mask], k) => {
    const g = canvas(n); g.scale(scale, scale); color(g); const c = g.getImageData(0, 0, n, n).data; let m: Uint8ClampedArray | null = null;
    if (mask) { const h = canvas(n); h.scale(scale, scale); mask(h); m = h.getImageData(0, 0, n, n).data; }
    // A linha 0 do canvas é o topo; na textura, v = 0 fica embaixo.
    const w = n * 4, o = k * n * w; for (let y = 0; y < n; y++) data.set(c.subarray((n - 1 - y) * w, (n - y) * w), o + y * w);
    for (let y = 0; y < n; y++) for (let x = 3, s = (n - 1 - y) * w, d = o + y * w; x < w; x += 4) data[d + x] = m ? m[s + x - 3] : 255; // a máscara está no vermelho: o alfa do canvas é sempre 255
  });
  const t = new RawTexture2DArray(data, n, n, layers.length, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = t.wrapR = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = aniso; return t;
}
// O rosto vem pintado sobre a escultura; se a imagem faltar, vale o desenho simples.
export const gearTexture = async (scene: Scene) => {
  const load = async (src: string) => { const im = new Image(); im.src = src; return im.decode().then(() => im, () => null); }, [im, ...sheets] = await Promise.all([face, corpo, pano, pecas, cavalo].map(load));
  // Folhas pintadas sobre a escultura: à esquerda a cor, à direita onde a peça recebe a cor da tropa.
  const half = (s: HTMLImageElement | null, k: number): Paint[1] => g => (s ? g.drawImage(s, k * s.width / 2, 0, s.width / 2, s.height, 0, 0, S, S) : fill(g, k ? '#fff' : '#bbb'));
  return stack(scene, S, [...PAINT.map((p, k): Paint => (k === L.face && im ? [g => g.drawImage(im, 0, 0, S, S), g => fill(g, '#000')] : p)), ...sheets.map((s): Paint => [half(s, 0)!, half(s, 1)])], 4, 2);
};

// ---------- Solo ----------
const N = 512;
function blades(g: Ctx, count: number, col: () => string, len: number, w: number) {
  for (let i = 0; i < count; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, l = between(len * 0.5, len), b = between(-6, 6), c = col(); wrap(g, x, y, len, () => { g.rotate(a); g.strokeStyle = c; g.lineWidth = between(w * 0.5, w); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(b, l * 0.5, b * 1.6, l); g.stroke(); }); }
}
const pebbles = (g: Ctx, count: number, r0: number, r1: number) => { for (let i = 0; i < count; i++) { const x = rnd() * N, y = rnd() * N, r = between(r0, r1), v = between(105, 185) | 0, a = rnd() * 3; wrap(g, x, y, r * 2, () => { g.rotate(a); g.fillStyle = 'rgba(20,14,8,.45)'; g.beginPath(); g.ellipse(1.5, 2, r * 1.15, r * 0.85, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${(v * 0.92) | 0},${(v * 0.8) | 0})`; g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0, 0, 7); g.fill(); }); } };
const rgb = (r: number, g: number, b: number, k = 0.22) => { const v = 1 + between(-k, k); return `rgba(${(r * v) | 0},${(g * v) | 0},${(b * v) | 0},.85)`; };
const GROUND: Paint[] = [
  [g => { fill(g, 'rgb(84,82,46)'); blotch(g, 60, k => (k < 0.5 ? 'rgba(50,58,26,0.4)' : 'rgba(112,104,54,0.35)'), 24, 80); blades(g, 5200, () => rgb(94, 94, 52, 0.4), 22, 2); blades(g, 2600, () => (rnd() < 0.3 ? rgb(150, 138, 80) : rgb(120, 120, 68)), 18, 1.5); }],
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
      const x = between(12, 244), h = between(70, 246), b = Math.max(6 - x, Math.min(250 - x, (x - 128) * between(0, 0.3) + between(-30, 30))), v = between(0.75, 1.25), q = g.createLinearGradient(0, S, 0, S - h);
      q.addColorStop(0, `rgb(${base.map(c => (c * v) | 0).join()})`); q.addColorStop(1, `rgb(${tip.map(c => Math.min(255, c * v) | 0).join()})`);
      const z = S - 12 - rnd() * 34 * Math.abs(x - 128) / 128 - rnd() * 10; g.fillStyle = white ? '#fff' : q; g.beginPath(); g.moveTo(x - w * 0.4, z); g.quadraticCurveTo(x - w + b * 0.3, S - h * 0.6, x + b, S - h); g.quadraticCurveTo(x + w + b * 0.3, S - h * 0.6, x + w * 0.4, z); g.fill();
    }
  });
}
export const leafTexture = (scene: Scene) => stack(scene, S, [
  sprig(330, 26, 3, [70, 86, 44], 98), sprig(300, 17, 6, [56, 78, 42], 104), sprig(210, 19, 6, [104, 114, 82], 100), sprig(260, 15, 8, [76, 84, 42], 98),
  tuft(64, [120, 120, 120], [190, 190, 190], 3), tuft(24, [110, 110, 110], [215, 215, 215], 3),
], 2);
