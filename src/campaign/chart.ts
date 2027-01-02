// Desenho fixo do mapa: mar, relevo sombreado, matas, estradas e nomes. Feito uma vez, em código.
import { noise } from '../sim/terrain';
import { CITY_AT, COAST, COST, FERRY, H, ISLES, REL, ROADS, W, WEST, NORTH, DLAT, DLON, cx, cy } from './land';

export const PX = 16; // pontos por célula na imagem pronta
type Ctx = CanvasRenderingContext2D;
export const make = (w: number, h: number): Ctx => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d')!; };
export const spot = (lon: number, lat: number): [number, number] => [(lon - WEST) / DLON + 0.5, (NORTH - lat) / DLAT + 0.5];

// Litoral com pequenas irregularidades, para não parecer um polígono.
function shore(q: [number, number][], rough = 0.55) {
  const p = new Path2D(); let first = true;
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length], [x0, y0] = spot(...a), [x1, y1] = spot(...b), l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(l / 0.6));
    for (let k = 0; k < n; k++) { const t = k / n, e = Math.sin(t * Math.PI) * rough * Math.min(1, l / 4) * 2, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, d = (noise(x * 0.9 + 5, y * 0.9) - 0.5) * e + (noise(x * 2.6, y * 2.6 + 9) - 0.5) * e * 0.5, X = (x - ((y1 - y0) / l) * d) * PX, Y = (y + ((x1 - x0) / l) * d) * PX; if (first) p.moveTo(X, Y); else p.lineTo(X, Y); first = false; }
  });
  p.closePath(); return p;
}
export const landPath = () => { const p = new Path2D(); for (const q of COAST) p.addPath(shore(q)); for (const q of ISLES) p.addPath(shore(q, 0.2)); return p; };

function ground() {
  const S = 8, w = W * S, h = H * S, g = make(w, h), im = g.createImageData(w, h), d = im.data, z = new Float32Array(w * h);
  const base = (x: number, y: number) => { const i = Math.max(0, Math.min(W - 2, x | 0)), j = Math.max(0, Math.min(H - 2, y | 0)), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), k = j * W + i; return REL[k] * (1 - s) * (1 - t) + REL[k + 1] * s * (1 - t) + REL[k + W] * (1 - s) * t + REL[k + W + 1] * s * t; };
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const X = x / S - 0.5, Y = y / S - 0.5, b = base(X, Y), r = 1 - Math.abs(noise(X * 0.55, Y * 0.55) * 2 - 1), q = 1 - Math.abs(noise(X * 1.3 + 40, Y * 1.3) * 2 - 1);
    z[k] = b + Math.max(0, b - 0.18) * (r * 0.75 + q * 0.38 - 0.5) + noise(X * 2.7, Y * 2.7) * 0.03;
  }
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
  const GREEN = [112, 124, 66], DRY = [186, 164, 104], WOOD = [84, 100, 56], ROCK = [138, 122, 98], PEAK = [206, 198, 184];
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) {
    const a = z[k], ex = z[x < w - 1 ? k + 1 : k] - z[x ? k - 1 : k], ey = z[y < h - 1 ? k + w : k] - z[y ? k - w : k], nx = -ex * 9, ny = -ey * 9, l = 1 / Math.sqrt(nx * nx + ny * ny + 1), lit = Math.max(0, (-0.55 * nx - 0.6 * ny + 0.62) * l), X = x / S, Y = y / S;
    const south = Y / H, arid = noise(X / 9 + 3, Y / 9) * 0.75 + south * 0.5 + (X > 95 && Y < 70 ? 0.25 : 0) - 0.42; let c = mix(GREEN, DRY, arid); c = mix(c, WOOD, (a - 0.24) * 3.2); c = mix(c, ROCK, (a - 0.68) * 2.6); c = mix(c, PEAK, (a - 1.3) * 2.2);
    const s = (0.42 + lit * 0.92) * (0.93 + noise(X * 6, Y * 6) * 0.14), i = k * 4; d[i] = c[0] * s; d[i + 1] = c[1] * s; d[i + 2] = c[2] * s; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return g.canvas;
}
function sea(g: Ctx, land: Path2D, w: number, h: number) {
  const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#24505f'); q.addColorStop(1, '#173f52'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.save(); g.filter = 'blur(16px)'; g.lineJoin = 'round'; for (const [r, a] of [[150, 0.07], [110, 0.08], [76, 0.1], [48, 0.13], [26, 0.2], [12, 0.34]]) { g.strokeStyle = `rgba(112,176,176,${a})`; g.lineWidth = r * 2; g.stroke(land); } g.restore();
  // Ondulação leve.
  g.strokeStyle = 'rgba(214,236,232,.09)'; g.lineWidth = 1.6; for (let i = 0; i < 2600; i++) { const x = noise(i * 7.3, 1.7) * w * 1.1 - w * 0.05, y = noise(3.1, i * 5.9) * h * 1.1 - h * 0.05, r = 6 + noise(i, i * 2.2) * 12; g.beginPath(); g.arc(x, y + r, r, -2.2, -0.95); g.stroke(); }
}
const curve = (cells: number[]) => { const p = new Path2D(), P = cells.map(c => [(cx(c) + 0.5) * PX, (cy(c) + 0.5) * PX]); p.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) p.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); p.lineTo(P[P.length - 1][0], P[P.length - 1][1]); return p; };

export function chart(land: Path2D) {
  const w = W * PX, h = H * PX, g = make(w, h); sea(g, land, w, h);
  g.save(); g.shadowColor = 'rgba(10,20,20,.55)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = '#7a6d48'; g.fill(land); g.restore();
  g.save(); g.clip(land); g.imageSmoothingQuality = 'high'; g.drawImage(ground(), 0, 0, w, h);
  g.strokeStyle = 'rgba(232,214,160,.5)'; g.lineWidth = 9; g.stroke(land); // praia
  for (const p of ROADS) { const c = curve(p); g.lineCap = 'round'; g.strokeStyle = 'rgba(66,46,26,.5)'; g.lineWidth = 6; g.stroke(c); g.strokeStyle = '#d9c391'; g.lineWidth = 3.2; g.stroke(c); }
  // Matas nas encostas, longe das estradas e cidades.
  const free = new Uint8Array(W * H).fill(1); for (const p of ROADS) for (const c of p) free[c] = 0; for (const c of CITY_AT) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) free[c + y * W + x] = 0;
  for (let c = 0; c < W * H; c++) {
    if (!COST[c] || !free[c]) continue; const x = cx(c), y = cy(c), r = REL[c], k = noise(x / 5 + 11, y / 5) + (r > 0.28 && r < 0.75 ? 0.2 : -0.16); if (k < 0.62) continue;
    for (let i = 0; i < 4; i++) { const X = (x + noise(c * 1.7, i * 9.1)) * PX, Y = (y + noise(i * 5.3, c * 2.3)) * PX, s = 3 + noise(c, i) * 3; g.fillStyle = 'rgba(22,28,12,.4)'; g.beginPath(); g.ellipse(X + 2, Y + 2, s, s * 0.6, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${54 + i * 7},${74 + i * 8},36)`; g.beginPath(); g.arc(X, Y - s * 0.4, s, 0, 7); g.fill(); g.fillStyle = 'rgba(178,190,104,.32)'; g.beginPath(); g.arc(X - s * 0.3, Y - s * 0.75, s * 0.5, 0, 7); g.fill(); }
  }
  g.restore(); g.strokeStyle = 'rgba(40,30,18,.75)'; g.lineWidth = 2; g.stroke(land);
  // Rota da balsa no estreito.
  const [a, b] = FERRY.map(i => CITY_AT[i]); g.setLineDash([5, 7]); g.strokeStyle = '#efe2bd'; g.lineWidth = 2.6; g.beginPath(); g.moveTo((cx(a) + 0.5) * PX, (cy(a) + 0.5) * PX); g.lineTo((cx(b) + 0.5) * PX, (cy(b) + 0.5) * PX); g.stroke(); g.setLineDash([]);
  const text = (t: string, lon: number, lat: number, size: number, turn: number, gap: number, col: string) => { const [x, y] = spot(lon, lat); g.save(); g.translate(x * PX, y * PX); g.rotate(turn); g.font = `italic 600 ${size}px Georgia, serif`; g.textAlign = 'center'; g.fillStyle = col; (g as any).letterSpacing = gap + 'px'; g.fillText(t, 0, 0); g.restore(); };
  const wave = 'rgba(206,230,226,.5)', soil = 'rgba(46,32,16,.42)';
  text('MAR TIRRENO', 13.6, 39.6, 62, 0, 20, wave); text('MAR JÔNICO', 17.5, 38, 58, 0, 16, wave); text('MAR ADRIÁTICO', 17.6, 41.55, 46, 0.35, 12, wave); text('MAR DA ÁFRICA', 13.3, 36.85, 40, 0.12, 10, wave);
  for (const [t, x, y, r] of [['LÁCIO', 13.05, 41.72, 0.4], ['SÂMNIO', 14.35, 41.6, 0.4], ['CAMPÂNIA', 14.62, 40.95, 0.3], ['APÚLIA', 16.35, 40.98, 0.5], ['LUCÂNIA', 15.95, 40.5, 0.2], ['BRÚCIO', 16.5, 39.22, 0.9], ['SICÍLIA', 13.95, 37.75, 0]] as [string, number, number, number][]) text(t, x, y, 34, r, 10, soil);
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.35, w / 2, h / 2, w * 0.78); v.addColorStop(0, 'rgba(20,14,8,0)'); v.addColorStop(1, 'rgba(20,14,8,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  return g.canvas;
}

// ---------- Peças ----------
export const TINT = { roma: '#b7352b', cartago: '#7d4fa6', siracusa: '#2f7f8c' } as const;
function house(g: Ctx, x: number, y: number, w: number, roof = '#b5623c') { const h = w * 0.5; g.fillStyle = 'rgba(20,14,8,.35)'; g.beginPath(); g.ellipse(x + w * 0.65, y + 1, w * 0.75, w * 0.22, 0, 0, 7); g.fill(); g.fillStyle = '#e6d6b2'; g.fillRect(x, y - h, w, h); g.fillStyle = '#bda985'; g.fillRect(x + w * 0.62, y - h, w * 0.38, h); g.fillStyle = roof; g.beginPath(); g.moveTo(x - w * 0.1, y - h); g.lineTo(x + w * 0.16, y - h * 1.75); g.lineTo(x + w * 0.86, y - h * 1.75); g.lineTo(x + w * 1.1, y - h); g.fill(); g.fillStyle = 'rgba(50,34,20,.8)'; g.fillRect(x + w * 0.25, y - h * 0.6, w * 0.14, h * 0.6); }
function temple(g: Ctx, x: number, y: number, w: number) { const h = w * 0.5; g.fillStyle = 'rgba(20,14,8,.35)'; g.fillRect(x + 4, y - 2, w, 5); g.fillStyle = '#efe6cf'; g.fillRect(x - 3, y - 3, w + 6, 4); g.fillStyle = '#8f8266'; g.fillRect(x, y - h, w, h - 3); g.fillStyle = '#f6efdc'; for (let i = 0; i < 6; i++) g.fillRect(x + (i * (w - 3)) / 5, y - h, 3, h - 3); g.fillStyle = '#efe6cf'; g.beginPath(); g.moveTo(x - 4, y - h); g.lineTo(x + w / 2, y - h * 1.6); g.lineTo(x + w + 4, y - h); g.fill(); g.fillStyle = '#b5623c'; g.beginPath(); g.moveTo(x + 1, y - h - 2); g.lineTo(x + w / 2, y - h * 1.48); g.lineTo(x + w - 1, y - h - 2); g.fill(); }
// Três tamanhos de povoado: aldeia, cidade e cidade grande. Imagem de 128 pontos com o chão em 92.
export function townArt(kind: 'aldeia' | 'cidade' | 'grande', greek: boolean) {
  const g = make(256, 256); g.scale(2, 2); const big = kind === 'grande';
  if (kind === 'aldeia') { for (const [x, y, w] of [[42, 74, 17], [66, 70, 16], [50, 88, 18], [76, 86, 15]]) house(g, x, y, w, '#a58a52'); return g.canvas; }
  const rx = big ? 48 : 36, ry = big ? 25 : 19, X = 64, Y = 76, wall = (from: number, to: number) => { for (let a = from; a <= to; a += 0.1) { const x = X + Math.cos(a) * rx, y = Y + Math.sin(a) * ry; g.fillStyle = Math.cos(a) < 0 ? '#d3c29b' : '#ad9a74'; g.fillRect(x - 3.4, y - 9, 6.8, 11); g.fillStyle = '#e9dcba'; g.fillRect(x - 3.4, y - 11, 3, 3); } for (let a = from; a <= to + 0.01; a += Math.PI / 4) { const x = X + Math.cos(a) * rx, y = Y + Math.sin(a) * ry; g.fillStyle = '#c4b18a'; g.fillRect(x - 5, y - 17, 10, 20); g.fillStyle = '#8f7d5b'; g.fillRect(x + 1, y - 17, 4, 20); g.fillStyle = '#b5623c'; g.beginPath(); g.moveTo(x - 7, y - 17); g.lineTo(x, y - 25); g.lineTo(x + 7, y - 17); g.fill(); } };
  g.fillStyle = 'rgba(20,14,8,.4)'; g.beginPath(); g.ellipse(X + 5, Y + 6, rx + 6, ry + 5, 0, 0, 7); g.fill(); g.fillStyle = '#b8a273'; g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, 7); g.fill(); wall(Math.PI, Math.PI * 2);
  const homes = big ? [[26, 72, 13], [42, 66, 13], [84, 68, 14], [98, 76, 11], [30, 84, 14], [84, 84, 15], [48, 92, 14], [68, 94, 14]] : [[36, 72, 12], [80, 72, 13], [36, 84, 13], [54, 90, 13], [74, 87, 13]]; homes.slice(0, homes.length >> 1).forEach(([x, y, w]) => house(g, x, y, w));
  temple(g, big ? 50 : 52, big ? 80 : 78, big ? 28 : 24); if (big && !greek) temple(g, 66, 66, 18); homes.slice(homes.length >> 1).forEach(([x, y, w]) => house(g, x, y, w)); wall(0, Math.PI); return g.canvas;
}
