// Geografia da campanha: litoral, serras, cidades e estradas em longitude e latitude, traçados à mão.
import { noise } from '../sim/terrain';

export const W = 142, H = 141, WEST = 11.6, NORTH = 42.1, DLAT = 0.04, DLON = 0.0515;
export const cellOf = (lon: number, lat: number) => Math.round((NORTH - lat) / DLAT) * W + Math.round((lon - WEST) / DLON);
export const cx = (c: number) => c % W, cy = (c: number) => (c / W) | 0;
export const apart = (a: number, b: number) => Math.hypot(cx(a) - cx(b), cy(a) - cy(b));

type P = [number, number];
const ITALY: P[] = [[11, 42.8], [11.6, 42.2], [11.95, 42.02], [12.23, 41.74], [12.62, 41.45], [13.05, 41.23], [13.25, 41.29], [13.57, 41.21], [13.75, 41.24], [13.92, 41.02], [14.04, 40.79], [14.25, 40.83], [14.47, 40.74], [14.33, 40.57], [14.61, 40.64], [14.77, 40.67], [15, 40.4], [14.93, 40.24], [15.04, 40.17], [15.28, 40.03], [15.52, 40.07], [15.63, 40.04], [15.75, 39.9], [15.82, 39.68], [15.98, 39.48], [16.05, 39.3], [16.1, 39.1], [16.2, 38.9], [16.16, 38.74], [15.99, 38.73], [15.83, 38.62], [15.93, 38.5], [15.9, 38.42], [15.82, 38.3], [15.71, 38.25], [15.63, 38.22], [15.64, 38.1], [15.68, 37.95], [15.8, 37.92], [16.06, 37.92], [16.16, 38.13], [16.26, 38.24], [16.45, 38.4], [16.58, 38.6], [16.55, 38.75], [16.6, 38.82], [16.9, 38.92], [17.1, 38.9], [17.2, 39.03], [17.12, 39.1], [17.02, 39.25], [17.15, 39.4], [17, 39.5], [16.78, 39.61], [16.53, 39.67], [16.5, 39.75], [16.6, 39.88], [16.63, 40.1], [16.72, 40.25], [16.87, 40.39], [17, 40.5], [17.22, 40.47], [17.32, 40.36], [17.5, 40.3], [17.76, 40.28], [17.93, 40.2], [18, 40.05], [18.1, 39.92], [18.35, 39.8], [18.4, 39.95], [18.5, 40.13], [18.4, 40.3], [18.22, 40.5], [17.98, 40.65], [17.7, 40.75], [17.4, 40.89], [17.1, 41.05], [16.87, 41.13], [16.5, 41.25], [16.28, 41.33], [15.98, 41.46], [15.92, 41.62], [16.17, 41.75], [16.18, 41.88], [16, 41.95], [15.7, 41.92], [15.3, 41.93], [15.1, 41.95], [14.99, 42.01], [14.7, 42.18], [14.2, 42.5], [14, 42.8]];
const SICILY: P[] = [[15.65, 38.27], [15.55, 38.19], [15.45, 38.02], [15.3, 37.86], [15.21, 37.73], [15.1, 37.5], [15.1, 37.33], [15.25, 37.23], [15.3, 37.05], [15.17, 36.9], [15.1, 36.68], [14.85, 36.73], [14.6, 36.78], [14.47, 36.79], [14.3, 36.97], [14.23, 37.07], [13.95, 37.1], [13.7, 37.17], [13.53, 37.28], [13.28, 37.39], [13.08, 37.5], [12.83, 37.57], [12.65, 37.57], [12.44, 37.65], [12.43, 37.8], [12.5, 38.02], [12.72, 38.1], [12.73, 38.18], [12.9, 38.03], [13.08, 38.09], [13.1, 38.19], [13.32, 38.22], [13.37, 38.12], [13.53, 38.11], [13.75, 37.97], [14.02, 38.04], [14.3, 38.01], [14.6, 38.07], [14.75, 38.17], [15, 38.13], [15.09, 38.13], [15.24, 38.27], [15.3, 38.2], [15.5, 38.3]];
const isle = (x: number, y: number, r: number): P[] => Array.from({ length: 12 }, (_, i) => { const a = i * 0.5236, k = r * (0.8 + noise(x * 31 + i, y * 17) * 0.5); return [x + Math.cos(a) * k * 1.29, y + Math.sin(a) * k] as P; });
// Só cenário: nenhuma ilha pequena recebe exércitos.
export const ISLES = [isle(13.9, 40.73, 0.05), isle(14.23, 40.55, 0.035), isle(14.95, 38.48, 0.05), isle(14.98, 38.4, 0.04), isle(14.84, 38.56, 0.04), isle(15.21, 38.79, 0.025), isle(14.57, 38.56, 0.03), isle(12.32, 37.93, 0.045), isle(12.06, 37.97, 0.03), isle(13.17, 38.7, 0.03), isle(12.96, 40.92, 0.03)];
export const COAST = [ITALY, SICILY];

// Serras: altura, largura e o caminho da crista.
const RIDGES: [number, number, P[]][] = [
  [1, 0.24, [[13.1, 42.4], [13.9, 41.7], [14.4, 41.45], [14.9, 41.1], [15.2, 40.8], [15.55, 40.5], [15.85, 40.2], [16.15, 39.92]]],
  [0.95, 0.17, [[16.15, 39.92], [16.12, 39.6]]], [1, 0.25, [[16.45, 39.4], [16.5, 39.15]]], [0.7, 0.13, [[16.5, 39.15], [16.3, 38.75], [16.28, 38.5]]], [1, 0.17, [[16.2, 38.4], [15.95, 38.15]]],
  [0.7, 0.14, [[15.75, 41.75], [16.03, 41.8]]], [0.6, 0.12, [[13, 41.6], [13.4, 41.42]]], [0.45, 0.06, [[14.43, 40.82], [14.44, 40.82]]], [0.32, 0.28, [[16.2, 41], [17, 40.75]]],
  [1.5, 0.15, [[14.99, 37.75], [15, 37.75]]], [0.85, 0.13, [[15.45, 38.13], [15, 37.97], [14.5, 37.92], [14, 37.87]]], [0.6, 0.18, [[13.7, 37.72], [13.3, 37.7]]], [0.5, 0.2, [[14.3, 37.5], [14.75, 37.05]]],
];
const near = (p: P, a: P, b: P) => { const k = 0.777, dx = (b[0] - a[0]) * k, dy = b[1] - a[1], x = (p[0] - a[0]) * k, y = p[1] - a[1], t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - dx * t, y - dy * t); };
// Relevo de 0 a cerca de 1,5; o litoral é tratado à parte.
export function relief(lon: number, lat: number) {
  let h = 0.1 + noise(lon * 5 + 3, lat * 6) * 0.16;
  for (const [top, wide, line] of RIDGES) for (let i = 1; i < line.length; i++) { const d = near([lon, lat], line[i - 1], line[i]) / wide; if (d < 2.6) h = Math.max(h, top * Math.exp(-d * d) * (0.72 + 0.5 * noise(lon * 14, lat * 17)) + 0.1); }
  return h;
}
const inside = (x: number, y: number, q: P[]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > y !== q[j][1] > y && x < ((q[j][0] - q[i][0]) * (y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };

export type Side = 'roma' | 'cartago' | 'siracusa';
export interface City { name: string; lon: number; lat: number; rent: number; owner: Side; greek?: boolean; village?: boolean; big?: boolean }
// Situação aproximada da primavera de 213 a.C.
export const CITIES: City[] = [
  { name: 'Roma', lon: 12.49, lat: 41.89, rent: 1250, owner: 'roma', big: true },
  { name: 'Neápolis', lon: 14.28, lat: 40.88, rent: 420, owner: 'roma', greek: true },
  { name: 'Benevento', lon: 14.78, lat: 41.13, rent: 260, owner: 'roma' },
  { name: 'Lucéria', lon: 15.33, lat: 41.5, rent: 260, owner: 'roma' },
  { name: 'Venúsia', lon: 15.81, lat: 40.96, rent: 220, owner: 'roma' },
  { name: 'Tarento', lon: 17.2, lat: 40.52, rent: 460, owner: 'roma', greek: true, big: true },
  { name: 'Brundísio', lon: 17.9, lat: 40.62, rent: 340, owner: 'roma' },
  { name: 'Pesto', lon: 15.03, lat: 40.43, rent: 240, owner: 'roma', greek: true },
  { name: 'Túrio', lon: 16.46, lat: 39.7, rent: 220, owner: 'roma', greek: true },
  { name: 'Régio', lon: 15.68, lat: 38.1, rent: 280, owner: 'roma', greek: true },
  { name: 'Messana', lon: 15.5, lat: 38.18, rent: 320, owner: 'roma', greek: true },
  { name: 'Catana', lon: 15.06, lat: 37.5, rent: 280, owner: 'roma', greek: true },
  { name: 'Hena', lon: 14.28, lat: 37.57, rent: 180, owner: 'roma' },
  { name: 'Panormo', lon: 13.36, lat: 38.08, rent: 340, owner: 'roma' },
  { name: 'Lilibeu', lon: 12.48, lat: 37.8, rent: 320, owner: 'roma' },
  { name: 'Cápua', lon: 14.25, lat: 41.1, rent: 620, owner: 'cartago', big: true },
  { name: 'Compsa', lon: 15.33, lat: 40.82, rent: 140, owner: 'cartago', village: true },
  { name: 'Grumento', lon: 15.9, lat: 40.28, rent: 140, owner: 'cartago', village: true },
  { name: 'Consência', lon: 16.25, lat: 39.3, rent: 180, owner: 'cartago', village: true },
  { name: 'Crotona', lon: 17.07, lat: 39.08, rent: 320, owner: 'cartago', greek: true },
  { name: 'Lócrida', lon: 16.22, lat: 38.25, rent: 280, owner: 'cartago', greek: true },
  { name: 'Agrigento', lon: 13.59, lat: 37.32, rent: 460, owner: 'cartago', greek: true, big: true },
  { name: 'Heracleia Minoa', lon: 13.29, lat: 37.43, rent: 200, owner: 'cartago', greek: true },
  { name: 'Siracusa', lon: 15.25, lat: 37.08, rent: 760, owner: 'siracusa', greek: true, big: true },
  { name: 'Morgantina', lon: 14.48, lat: 37.43, rent: 180, owner: 'siracusa', greek: true },
];
export const CITY_AT = CITIES.map(c => cellOf(c.lon, c.lat));

// Custo de travessia de cada célula; 0 é mar.
export const COST = new Float32Array(W * H), REL = new Float32Array(W * H);
for (let c = 0; c < W * H; c++) {
  const lon = WEST + cx(c) * DLON, lat = NORTH - cy(c) * DLAT; REL[c] = relief(lon, lat);
  if (COAST.some(q => inside(lon, lat, q))) COST[c] = REL[c] > 0.72 ? 3.2 : REL[c] > 0.45 ? 2.1 : REL[c] > 0.3 ? 1.4 : 1;
}
CITY_AT.forEach(c => (COST[c] = 1));
// O estreito de Messina é mais fino do que uma célula: a água é aberta à mão e só a balsa o atravessa.
const id = (n: string) => CITIES.findIndex(c => c.name === n);
export const FERRY: [number, number] = [id('Régio'), id('Messana')];
for (let c = 0; c < W * H; c++) { const lon = WEST + cx(c) * DLON, lat = NORTH - cy(c) * DLAT; if (lon > 15.54 && lon < 15.66 && lat > 37.9 && lat < 38.32 && !CITY_AT.includes(c)) COST[c] = 0; }

const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
export const ROAD = new Uint8Array(W * H);
export interface Reach { cost: Float64Array; from: Int32Array }
// Caminhos mais curtos a partir de uma ou mais células. `block` devolve true onde não se passa.
export function spread(starts: number[], max = Infinity, block?: (c: number) => boolean, ferry?: (city: number) => boolean): Reach {
  const cost = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), heap: [number, number][] = [];
  const push = (d: number, c: number) => { let i = heap.push([d, c]) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const s of starts) { cost[s] = 0; push(0, s); }
  while (heap.length) {
    const [d, c] = pop(); if (d > cost[c]) continue; if (d > 0 && block?.(c)) continue; // chega até ali, mas não passa
    const x = cx(c), y = cy(c), go = (n: number, k: number) => { const e = d + k; if (e <= max && e < cost[n]) { cost[n] = e; from[n] = c; push(e, n); } };
    for (const [dx, dy, l] of STEPS) {
      const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const n = b * W + a; if (!COST[n]) continue;
      if (l > 1 && (!COST[y * W + a] || !COST[b * W + x])) continue; // não corta quinas de mar
      go(n, l * (ROAD[n] && ROAD[c] ? 0.62 : COST[n]));
    }
    const p = CITY_AT.indexOf(c), f = FERRY.indexOf(p); if (p >= 0 && f >= 0 && (!ferry || ferry(p))) go(CITY_AT[FERRY[1 - f]], 9);
  }
  return { cost, from };
}
export function pathTo(r: Reach, to: number) { const p: number[] = []; if (r.cost[to] === Infinity) return p; for (let c = to; c >= 0; c = r.from[c]) p.push(c); return p.reverse(); }

const LINKS = 'Roma-Cápua,Cápua-Neápolis,Cápua-Benevento,Benevento-Venúsia,Venúsia-Tarento,Tarento-Brundísio,Benevento-Lucéria,Lucéria-Venúsia,Neápolis-Pesto,Pesto-Grumento,Grumento-Venúsia,Grumento-Túrio,Túrio-Tarento,Túrio-Consência,Túrio-Crotona,Consência-Régio,Crotona-Lócrida,Lócrida-Régio,Compsa-Benevento,Messana-Catana,Catana-Siracusa,Messana-Panormo,Panormo-Lilibeu,Lilibeu-Heracleia Minoa,Heracleia Minoa-Agrigento,Agrigento-Hena,Hena-Morgantina,Morgantina-Catana,Agrigento-Siracusa,Panormo-Agrigento';
export const ROADS = LINKS.split(',').map(l => { const [a, b] = l.split('-').map(id), p = pathTo(spread([CITY_AT[a]], Infinity, undefined, () => false), CITY_AT[b]); return p; });
for (const p of ROADS) for (const c of p) ROAD[c] = 1;
// Território: cada terra pertence à cidade de acesso mais fácil.
export const REGION = (() => { const out = new Int8Array(W * H).fill(-1), r = spread(CITY_AT, Infinity, undefined, () => false); for (let c = 0; c < W * H; c++) { if (r.cost[c] === Infinity) continue; let q = c; while (r.from[q] >= 0) q = r.from[q]; out[c] = CITY_AT.indexOf(q); } return out; })();
