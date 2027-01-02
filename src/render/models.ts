// Modelos próprios, gerados por código: nenhum arquivo de terceiros.
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { L, LEAF } from './textures';
import { PARTES } from './esculturas';
export { L };

type V3 = [number, number, number];
// Partes animadas pelo shader.
export const T = { body: 0, legL: 1, legR: 2, armR: 3, armL: 4, h1: 5, h2: 6, h3: 7, h4: 8, sword: 9, spear: 9.4, cloth: 10, head: 11 };
const TEAM = [1, 1, 1, 1] as const;
type Col = V3 | typeof TEAM;
const SKIN: V3 = [0.76, 0.56, 0.42], BRONZE: V3 = [0.62, 0.46, 0.26], IRON: V3 = [0.62, 0.63, 0.65], WOOD: V3 = [0.42, 0.3, 0.19], LINEN: V3 = [0.8, 0.75, 0.63], DARK: V3 = [0.24, 0.17, 0.12], LEATHER: V3 = [0.46, 0.3, 0.18];
// Orientação dos triângulos usada pelo motor, lida de uma caixa dele.
const SIGN = (() => { const b = CreateBoxVertexData({ size: 1 }), p = b.positions!, q = b.indices!, v = (k: number) => [p[q[k] * 3], p[q[k] * 3 + 1], p[q[k] * 3 + 2]] as V3; return Math.sign(dot(cross(sub(v(1), v(0)), sub(v(2), v(0))), [b.normals![q[0] * 3], b.normals![q[0] * 3 + 1], b.normals![q[0] * 3 + 2]])); })();
function sub(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a: V3, b: V3) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a: V3): V3 { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

interface Look2 { col: Col; mat: number; gloss?: number; tag?: number; piv?: V3; tu?: number; tv?: number; dark?: number; wave?: number }
// Anel de uma forma arredondada: centro, raio lateral, raio perpendicular.
type Ring = [x: number, y: number, z: number, a: number, b: number];

const RAW = new Map<string, Uint8Array<ArrayBuffer>>(); // peças já decodificadas
export class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; a: number[] = []; b: number[] = []; m: number[] = []; i: number[] = [];
  constructor(public lod = 0) {}
  vert(p: V3, n: V3, u: number, v: number, q: Look2, shade = 1) {
    const w = q.piv, c = q.col; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0] * shade, c[1] * shade, c[2] * shade, c.length === 4 ? 1 : 0);
    this.a.push(q.tag ?? 0, w ? w[1] : 0); this.b.push(w ? w[2] : 0, w ? w[0] : 0); this.m.push(q.mat, u, v, q.gloss ?? 0); return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    const p = this.p, n = this.n, A = a * 3, B = b * 3, C = c * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (Math.sqrt(x * x + y * y + z * z) < 1e-9) return;
    const s = x * (n[A] + n[B] + n[C]) + y * (n[A + 1] + n[B + 1] + n[C + 1]) + z * (n[A + 2] + n[B + 2] + n[C + 2]);
    if (Math.sign(s) === SIGN) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  // Superfície lisa que passa pelos anéis: corpos, membros, elmos, cavalos.
  tube(rings: Ring[], seg: number, q: Look2, arc: [number, number] = [0, 1]) {
    if (this.lod === 1 && rings.length > 5) rings = rings.filter((_, i) => i % 2 === 0 || i === rings.length - 1);
    if (this.lod === 2 && rings.length > 3) { const k = rings.length - 1, wide = rings.reduce((m, r, i) => (i > 0 && i < k && r[3] > rings[m][3] ? i : m), 1); rings = [rings[0], rings[wide], rings[k]]; }
    const full = arc[1] - arc[0] >= 1; seg = Math.max(full ? 3 : 2, Math.round(seg * [1, 0.7, 0.5][this.lod])); const start = this.p.length / 3, tu = q.tu ?? 1, tv = q.tv ?? 1; let len = 0; const at = [0];
    for (let k = 1; k < rings.length; k++) at.push((len += Math.hypot(rings[k][0] - rings[k - 1][0], rings[k][1] - rings[k - 1][1], rings[k][2] - rings[k - 1][2]) + Math.abs(rings[k][3] - rings[k - 1][3]) * 0.5));
    rings.forEach((r, k) => {
      const p0 = rings[Math.max(0, k - 1)], p1 = rings[Math.min(rings.length - 1, k + 1)], d: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], dl = Math.hypot(...d) || 1e-3, t = norm(d), dt = t[0];
      const side = norm([1 - t[0] * dt, -t[1] * dt, -t[2] * dt]), bin = cross(t, side), slope = ((p1[3] - p0[3]) / dl + (p1[4] - p0[4]) / dl) / 2;
      for (let j = 0; j <= seg; j++) {
        const u = arc[0] + ((arc[1] - arc[0]) * j) / seg, th = Math.PI / 2 + u * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), wv = q.wave && this.lod < 2 ? 1 + q.wave * (1 - k / (rings.length - 1)) * (Math.cos(th * 9) + 0.5 * Math.cos(th * 5 + 1)) : 1, a = Math.max(r[3], 1e-4) * wv, b = Math.max(r[4], 1e-4) * wv;
        const nn = norm([(side[0] * c) / a + (bin[0] * s) / b, (side[1] * c) / a + (bin[1] * s) / b, (side[2] * c) / a + (bin[2] * s) / b]);
        this.vert([r[0] + side[0] * c * a + bin[0] * s * b, r[1] + side[1] * c * a + bin[1] * s * b, r[2] + side[2] * c * a + bin[2] * s * b], norm([nn[0] - t[0] * slope, nn[1] - t[1] * slope, nn[2] - t[2] * slope]), u * tu, (at[k] / (len || 1)) * tv, q, 1 - (q.dark ?? 0) * (1 - k / (rings.length - 1)));
      }
    });
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < seg; j++) { const a = start + k * (seg + 1) + j, b = a + seg + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); }
  }
  // Parte esculpida: só nos modelos de perto e de meia distância. O lado oposto é o espelho.
  part(name: string, y: number, q: Look2, flip = false, bend?: (p: V3) => V3, top = 9) {
    const [n, text] = PARTES[name + Math.min(this.lod, 1)], raw = RAW.get(name + Math.min(this.lod, 1)) ?? Uint8Array.from(atob(text), c => c.charCodeAt(0)), V = new Int16Array(raw.buffer, 0, n * 9), I = new Uint16Array(raw.buffer, n * 18), s = this.p.length / 3, f = flip ? -1 : 1; RAW.set(name + Math.min(this.lod, 1), raw);
    const at = (k: number) => V[I[k] * 9 + 1] / 10000 < top, used = new Int32Array(n).fill(-1); let m = s; for (let k = 0; k < I.length; k += 3) if (at(k) || at(k + 1) || at(k + 2)) for (let e = 0; e < 3; e++) used[I[k + e]] = 1;
    for (let k = 0; k < n * 9; k += 9) { if (used[k / 9] < 0) continue; used[k / 9] = m++; let p: V3 = [V[k] / 10000, V[k + 1] / 10000, V[k + 2] / 10000]; if (bend) p = bend(p); this.vert([p[0] * f, p[1] + y, p[2]], [(V[k + 3] / 32767) * f, V[k + 4] / 32767, V[k + 5] / 32767], (V[k + 6] / 8192) * (q.tu ?? 1), (V[k + 7] / 8192) * (q.tv ?? 1), q, V[k + 8] / 32767); }
    for (let k = 0; k < I.length; k += 3) if (at(k) || at(k + 1) || at(k + 2)) this.tri(used[I[k]], used[I[k + 1]], used[I[k + 2]]);
  }
  pair(name: string, y: number, q: Look2) { this.part(name, y, q); this.part(name, y, q, true); } // peça simétrica, guardada pela metade
  // Fita ou chapa de quatro cantos, visível dos dois lados.
  quad(a: V3, b: V3, c: V3, d: V3, q: Look2, both = true, n?: V3) {
    const f = n ?? norm(cross(sub(b, a), sub(d, a))); for (const s of both ? [1, -1] : [1]) { const m: V3 = [f[0] * s, f[1] * s, f[2] * s], k = this.vert(a, m, 0, 0, q), l = this.vert(b, m, q.tu ?? 1, 0, q), e = this.vert(c, m, q.tu ?? 1, q.tv ?? 1, q), g = this.vert(d, m, 0, q.tv ?? 1, q); this.tri(k, l, e); this.tri(k, e, g); }
  }
  box(w: number, h: number, d: number, at: V3, q: Look2, ry = 0) {
    const b = CreateBoxVertexData({ width: w, height: h, depth: d }), P = b.positions!, N = b.normals!, U = b.uvs!, s = this.p.length / 3, c = Math.cos(ry), z = Math.sin(ry);
    for (let k = 0; k < P.length / 3; k++) this.vert([P[k * 3] * c + P[k * 3 + 2] * z + at[0], P[k * 3 + 1] + at[1], -P[k * 3] * z + P[k * 3 + 2] * c + at[2]], [N[k * 3] * c + N[k * 3 + 2] * z, N[k * 3 + 1], -N[k * 3] * z + N[k * 3 + 2] * c], U[k * 2] * (q.tu ?? 1), U[k * 2 + 1] * (q.tv ?? 1), q);
    for (const i of b.indices!) this.i.push(i + s);
  }
  // Escudo: contorno arredondado, curvatura e verso de madeira.
  shield(at: V3, w: number, h: number, round: number, bend: number, dome: number, q: Look2) {
    const seg = [26, 12, 6][this.lod], rs = this.lod === 2 ? [0, 1] : [0, 0.6, 1], back: Look2 = { ...q, col: [0.42, 0.31, 0.2], mat: L.wood, gloss: 0 };
    for (const f of [1, -1]) {
      const s = this.p.length / 3, k = f > 0 ? q : back;
      for (const r of rs) for (let j = 0; j <= seg; j++) {
        const t = (j / seg) * Math.PI * 2 + 0.26, c = Math.cos(t), e = Math.sin(t), g = Math.pow(Math.abs(c) ** round + Math.abs(e) ** round, -1 / round), x = c * g * r, y = e * g * r, X = x * w, Z = dome * (1 - x * x - y * y) - bend * x * x;
        const n = norm([(2 * (dome + bend) * x) / w, (2 * dome * y) / h, 1]); this.vert([at[0] + X, at[1] + y * h, at[2] + Z - (f < 0 ? 0.012 : 0)], [n[0] * f, n[1] * f, n[2] * f], 0.5 + x * 0.49, 0.5 + y * 0.49, k, 0.82 + 0.18 * (0.5 + y * 0.5));
      }
      for (let r = 0; r < rs.length - 1; r++) for (let j = 0; j < seg; j++) { const a = s + r * (seg + 1) + j, b = a + seg + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); }
    }
  }
  // Sombra de contato: quanto cada ponto é tapado pelo resto do corpo (axilas, saiote, atrás do escudo, sob o elmo).
  bake(cell = 0.04) {
    const P = this.p, N = this.n, I = this.i, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < P.length; k++) { lo[k % 3] = Math.min(lo[k % 3], P[k]); hi[k % 3] = Math.max(hi[k % 3], P[k]); }
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, full = new Uint8Array(nx * ny * nz);
    const at = (x: number, y: number, z: number) => { const i = Math.round((x - lo[0]) / cell), j = Math.round((y - lo[1]) / cell), k = Math.round((z - lo[2]) / cell); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i; };
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], m = Math.max(1, Math.ceil(Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2])) / (cell * 0.7)));
      for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const f = u / m, g = v / m, h = 1 - f - g, q = at(P[a] * h + P[b] * f + P[c] * g, P[a + 1] * h + P[b + 1] * f + P[c + 1] * g, P[a + 2] * h + P[b + 2] * f + P[c + 2] * g); if (q >= 0) full[q] = 1; }
    }
    const D: V3[] = []; for (let k = 0; k < 30; k++) { const y = 1 - (2 * (k + 0.5)) / 30, r = Math.sqrt(1 - y * y), a = k * 2.399963; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    const e = cell * 1.6, h = cell * 1.2;
    for (let k = 0; k < P.length; k += 3) {
      const n0 = N[k], n1 = N[k + 1], n2 = N[k + 2], x = P[k] + n0 * e - lo[0], y = P[k + 1] + n1 * e - lo[1], z = P[k + 2] + n2 * e - lo[2]; let sum = 0, hit = 0;
      for (let q = 0; q < 30; q++) {
        const d = D[q], w = d[0] * n0 + d[1] * n1 + d[2] * n2; if (w < 0.12) continue; sum += w;
        for (let s = 1; s <= 10; s++) { const i = Math.round((x + d[0] * s * h) / cell), j = Math.round((y + d[1] * s * h) / cell), l = Math.round((z + d[2] * s * h) / cell); if (i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz) break; if (full[(l * ny + j) * nx + i]) { hit += w * (1 - (s - 1) / 11); break; } }
      }
      const tag = this.a[(k / 3) * 2]; const own = this.lod === 2 || this.m[(k / 3) * 4] > 20.5, raw = 1 - (hit / (sum || 1)) * 1.05; // peças esculpidas já trazem as próprias sombras na pintura
      this.o[k / 3] = own ? Math.max(tag === T.armR || tag === T.armL ? 0.74 : 0.3, 0.3 + 0.7 * raw) : Math.max(tag === T.armR ? 0.62 : 0.12, raw); // o braço da arma sai de perto do corpo
    }
    return this;
  }
  o: number[] = [];
  // No canal alfa vão juntos a marca "usa a cor do exército" (parte inteira) e a sombra de contato (fração).
  data() {
    const v = new VertexData(), f = (a: number[]) => new Float32Array(a); v.positions = f(this.p); v.normals = f(this.n); v.uvs = f(this.a); v.uvs2 = f(this.b); v.tangents = f(this.m); v.indices = this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i);
    const c = f(this.c); for (let k = 3; k < c.length; k += 4) c[k] = (c[k] > 0.5 ? 1 : 0) + Math.min(0.98, this.o[k >> 2] ?? 0.98); v.colors = c; return v;
  }
}

interface Look {
  body: 'mail' | 'linen' | 'tunic' | 'bare' | 'bronze'; skirt: Col; strips?: boolean; helm: 'dome' | 'cap' | 'greek' | null; helmCol?: V3; crest?: 'feathers' | 'tail' | 'comb' | 'cross' | null; plate?: boolean; hem?: boolean; torc?: boolean; beard?: V3; crestCol?: Col;
  shield: 'scutum' | 'aspis' | 'parma' | 'long' | 'caetra' | null; weapon: 'sword' | 'spear' | 'javelin' | 'sling' | 'bow'; sun?: boolean; cape?: boolean; greaves?: boolean; trousers?: boolean; hair?: V3; pelt?: boolean; coat?: V3;
  // Só para líderes e generais.
  medals?: boolean; shoulders?: boolean; sash?: boolean; band?: boolean; wings?: boolean; gilt?: boolean; tall?: number; capeCol?: V3; peltCol?: V3; tack?: boolean; rich?: boolean;
}
const GOLD: V3 = [0.86, 0.66, 0.3], CREAM: V3 = [0.86, 0.8, 0.68], WHITE: V3 = [1.7, 1.62, 1.42]; // WHITE compensa a textura escura das crinas
const DUN: V3 = [0.72, 0.5, 0.3]; // cavalo baio claro, de crina preta e patas brancas
const LOOKS: Record<string, Look> = {
  // Hastado: túnica e peitoral de bronze quadrado. Príncipe: cota de malha, mais cara (Políbio 6.23).
  hastatus: { body: 'tunic', plate: true, skirt: TEAM, helm: 'dome', crest: 'feathers', crestCol: [0.16, 0.05, 0.13], shield: 'scutum', weapon: 'sword', greaves: true },
  legionary: { body: 'mail', skirt: TEAM, strips: true, helm: 'dome', crest: 'feathers', crestCol: [0.16, 0.05, 0.13], shield: 'scutum', weapon: 'sword', greaves: true },
  spearman: { body: 'mail', skirt: TEAM, strips: true, helm: 'dome', crest: 'tail', crestCol: [0.72, 0.66, 0.54], shield: 'scutum', weapon: 'spear', greaves: true, beard: [0.86, 0.68, 0.5] },
  skirmisher: { body: 'tunic', skirt: TEAM, helm: 'cap', pelt: true, shield: 'caetra', weapon: 'javelin' },
  hoplite: { body: 'linen', skirt: TEAM, strips: true, helm: 'greek', crest: 'comb', crestCol: TEAM, shield: 'aspis', weapon: 'spear', greaves: true },
  mercenary: { body: 'linen', skirt: [0.2, 0.34, 0.5], strips: true, helm: 'greek', crest: 'comb', crestCol: WHITE, shield: 'aspis', sun: true, weapon: 'spear', greaves: true },
  mercchief: { body: 'bronze', skirt: [0.2, 0.34, 0.5], strips: true, helm: 'greek', crest: 'comb', tall: 1.25, crestCol: WHITE, shield: 'aspis', sun: true, weapon: 'spear', greaves: true, cape: true, shoulders: true, sash: true },
  gaul: { body: 'bare', skirt: [0.45, 0.4, 0.27], trousers: true, torc: true, beard: [0.62, 0.42, 0.2], helm: null, shield: 'long', weapon: 'sword', hair: [0.66, 0.46, 0.22] },
  iberian: { body: 'tunic', skirt: TEAM, hem: true, helm: 'cap', helmCol: LEATHER, crest: 'tail', crestCol: [0.3, 0.13, 0.1], shield: 'long', weapon: 'sword' },
  archer: { body: 'tunic', skirt: TEAM, helm: 'cap', helmCol: [0.62, 0.52, 0.36], shield: null, weapon: 'bow' },
  // Líderes: um por tropa, no centro da primeira fila. Centurião e decurião em Roma; nos outros povos, o chefe do próprio costume.
  centurion: { body: 'mail', skirt: TEAM, strips: true, helm: 'dome', crest: 'cross', crestCol: TEAM, shield: 'scutum', weapon: 'sword', greaves: true, cape: true, medals: true, shoulders: true },
  centurion2: { body: 'mail', skirt: TEAM, strips: true, helm: 'dome', crest: 'cross', crestCol: WHITE, shield: 'parma', weapon: 'sword', greaves: true, medals: true, shoulders: true },
  decurion: { body: 'bronze', skirt: TEAM, strips: true, helm: 'dome', crest: 'comb', crestCol: WHITE, shield: 'parma', weapon: 'sword', cape: true, greaves: true, shoulders: true, sash: true, coat: DUN, tack: true },
  toxarch: { body: 'linen', skirt: TEAM, strips: true, helm: 'greek', crest: 'comb', crestCol: WHITE, shield: null, weapon: 'bow', greaves: true, cape: true, shoulders: true },
  moorchief: { body: 'tunic', skirt: TEAM, hem: true, helm: null, hair: [0.13, 0.09, 0.07], beard: [0.13, 0.09, 0.07], band: true, torc: true, shield: null, weapon: 'bow', pelt: true, peltCol: [0.78, 0.56, 0.28] },
  slingchief: { body: 'linen', skirt: TEAM, strips: true, helm: 'cap', helmCol: BRONZE, crest: 'tail', crestCol: WHITE, shield: null, weapon: 'sling', cape: true },
  gaulchief: { body: 'mail', skirt: [0.45, 0.4, 0.27], trousers: true, torc: true, beard: [0.6, 0.38, 0.17], hair: [0.62, 0.42, 0.2], helm: 'dome', crest: 'tail', crestCol: TEAM, wings: true, shield: 'long', weapon: 'sword', cape: true },
  iberchief: { body: 'tunic', plate: true, skirt: TEAM, hem: true, helm: 'dome', crest: 'comb', crestCol: [0.5, 0.1, 0.09], shield: 'long', weapon: 'sword', greaves: true, cape: true },
  lochagos: { body: 'bronze', skirt: TEAM, strips: true, helm: 'greek', crest: 'comb', tall: 1.25, crestCol: TEAM, shield: 'aspis', weapon: 'spear', greaves: true, cape: true, shoulders: true, sash: true },
  numidchief: { body: 'tunic', skirt: TEAM, hem: true, helm: null, hair: [0.14, 0.1, 0.08], beard: [0.14, 0.1, 0.08], band: true, torc: true, shield: 'caetra', weapon: 'javelin', pelt: true, peltCol: [0.78, 0.56, 0.28], coat: [0.86, 0.84, 0.8] },
  cavchief: { body: 'mail', skirt: TEAM, helm: 'dome', crest: 'tail', crestCol: TEAM, wings: true, torc: true, beard: [0.5, 0.34, 0.18], shield: 'parma', weapon: 'sword', cape: true, coat: [0.3, 0.22, 0.18], tack: true },
  elder: { body: 'tunic', skirt: [0.42, 0.24, 0.17], helm: 'cap', helmCol: BRONZE, shield: 'caetra', weapon: 'sword', hair: [0.5, 0.46, 0.42], beard: [0.55, 0.5, 0.45], torc: true, pelt: true, peltCol: [0.3, 0.22, 0.16] },
  ligchief: { body: 'mail', skirt: [0.42, 0.24, 0.17], helm: 'dome', crest: 'tail', crestCol: [0.6, 0.2, 0.1], shield: 'long', weapon: 'sword', hair: [0.4, 0.28, 0.17], beard: [0.42, 0.29, 0.18], torc: true, cape: true, capeCol: [0.46, 0.2, 0.13] },
  // Generais: couraça anatômica, faixa de comando, crista alta e cavalo com arreios de bronze. A escolta é mais simples.
  consul: { body: 'bronze', gilt: true, skirt: TEAM, strips: true, helm: 'dome', crest: 'comb', tall: 1.55, crestCol: TEAM, shield: 'parma', weapon: 'sword', cape: true, greaves: true, shoulders: true, sash: true, coat: [0.95, 0.93, 0.9], tack: true, rich: true },
  consulguard: { body: 'mail', skirt: TEAM, strips: true, helm: 'dome', crest: 'tail', crestCol: WHITE, shield: 'parma', weapon: 'spear', cape: true, greaves: true, coat: DUN },
  slinger: { body: 'tunic', skirt: TEAM, hem: true, helm: null, shield: null, weapon: 'sling', hair: DARK },
  cavalry: { body: 'mail', skirt: TEAM, helm: 'dome', crest: 'tail', crestCol: [0.24, 0.14, 0.1], shield: 'parma', weapon: 'spear', cape: true },
  numidian: { body: 'tunic', skirt: TEAM, hem: true, helm: null, shield: 'caetra', weapon: 'javelin', hair: [0.14, 0.1, 0.08] },
  eques: { body: 'mail', skirt: TEAM, helm: 'dome', crest: 'feathers', crestCol: WHITE, shield: 'parma', weapon: 'spear', cape: true, coat: DUN },
  // Lígures: montanheses de túnica curta de lã crua, sem armadura (Diodoro 5.39).
  peasant: { body: 'tunic', skirt: [0.52, 0.43, 0.31], helm: null, shield: null, weapon: 'spear', hair: [0.3, 0.2, 0.13], beard: [0.32, 0.22, 0.14] },
  ligurian: { body: 'tunic', skirt: [0.44, 0.38, 0.28], helm: null, shield: 'long', weapon: 'sword', hair: [0.4, 0.28, 0.17], beard: [0.42, 0.29, 0.18], torc: true, pelt: false },
  general: { body: 'bronze', gilt: true, skirt: TEAM, strips: true, helm: 'greek', crest: 'comb', tall: 1.5, crestCol: WHITE, shield: 'aspis', weapon: 'sword', cape: true, greaves: true, shoulders: true, sash: true, coat: [0.34, 0.27, 0.25], tack: true, rich: true },
  generalguard: { body: 'linen', skirt: TEAM, strips: true, helm: 'greek', crest: 'comb', tall: 0.8, crestCol: TEAM, shield: 'parma', weapon: 'spear', cape: true, greaves: true, coat: [0.36, 0.26, 0.2] },
};
const mounted = (kind: string) => ['cavalry', 'eques', 'numidian', 'general', 'consul', 'decurion', 'cavchief', 'numidchief', 'consulguard', 'generalguard'].includes(kind);

function man(g: Geo, K: Look, y: number, rider: boolean) {
  const lod = g.lod, near = lod === 0, up = (r: Ring[]): Ring[] => r.map(q => [q[0], q[1] + y, q[2], q[3], q[4]]);
  const sh = 1.4 + y, hip = 0.86 + y, legCol: V3 = K.trousers ? [0.9, 0.82, 0.7] : SKIN, legMat = K.trousers ? L.plaid : L.skin, wool = K.hem ? L.border : L.cloth;
  for (const s of [-1, 1]) {
    if (rider) {
      g.tube(up([[s * 0.1, 0.86, -0.02, 0.09, 0.1], [s * 0.25, 0.79, 0.18, 0.08, 0.085], [s * 0.305, 0.7, 0.28, 0.066, 0.07], [s * 0.315, 0.67, 0.31, 0.012, 0.012]]), 7, { col: legCol, mat: legMat });
      g.tube(up([[s * 0.32, 0.26, 0.1, 0.036, 0.04], [s * 0.325, 0.48, 0.18, 0.057, 0.062], [s * 0.313, 0.68, 0.27, 0.062, 0.066], [s * 0.305, 0.74, 0.3, 0.015, 0.015]]), 7, { col: K.greaves ? BRONZE : legCol, mat: K.greaves ? L.metal : legMat, gloss: K.greaves ? 0.7 : 0 });
      if (lod < 2) g.tube(up([[s * 0.32, 0.23, 0.04, 0.035, 0.03], [s * 0.33, 0.23, 0.16, 0.045, 0.035], [s * 0.34, 0.22, 0.27, 0.025, 0.02]]), 6, { col: DARK, mat: L.plain });
    } else {
      const tag = s < 0 ? T.legL : T.legR, piv: V3 = [s * 0.1, hip, 0], q = { tag, piv };
      if (lod < 2) { g.part('perna', y, { col: SKIN, mat: L.body, ...q }, s < 0); if (K.trousers) g.part('calca', y, { col: legCol, mat: legMat, ...q }, s < 0); }
      else g.tube(up([[s * 0.105, 0.44, 0.01, 0.055, 0.061], [s * 0.103, 0.5, 0.012, 0.06, 0.068], [s * 0.1, 0.64, 0.004, 0.076, 0.084], [s * 0.095, 0.77, 0, 0.07, 0.076]]), 8, { col: legCol, mat: legMat, ...q });
      if (K.greaves && lod < 2) g.part('greva', y, { col: BRONZE, mat: L.gear, gloss: 0.7, ...q }, s < 0);
      else if (lod === 2) g.tube(up([[s * 0.105, 0.05, -0.005, 0.036, 0.04], [s * 0.105, 0.14, -0.008, 0.038, 0.044], [s * 0.107, 0.31, -0.022, 0.06, 0.07], [s * 0.105, 0.42, -0.004, 0.052, 0.058], [s * 0.105, 0.48, 0.01, 0.056, 0.062]]), 8, { col: K.greaves ? BRONZE : legCol, mat: legMat, ...q });
    }
  }
  // Túnica, saiote e tronco.
  const low = rider ? 0.72 : 0.56;
  // Montado, o saiote sobe e se abre sobre o cavalo.
  const sit = rider ? (p: V3): V3 => { const k = Math.max(0, 1.0 - p[1]); return [p[0] * (1 + k * 0.55), p[1] + k * 0.45, p[2] * (1 + k * 0.5)]; } : undefined;
  if (lod < 2) g.part('tunica', y, { col: K.skirt, mat: L.wool }, false, sit, K.body === 'tunic' ? 9 : 1.0);
  else g.tube(up([[0, low, 0.01, rider ? 0.24 : 0.225, rider ? 0.2 : 0.19], [0, 0.78, 0, 0.19, 0.16], [0, 1.02, 0, 0.155, 0.12]]), 26, { col: K.skirt, mat: wool, tu: 2, dark: 0.3, wave: 0.075 });
  if (K.strips) g.tube(up([[0, low + 0.09, 0.01, rider ? 0.235 : 0.212, 0.182], [0, 1.0, 0, 0.165, 0.128]]), 20, { wave: 0.03, col: K.body === 'linen' || K.body === 'mail' ? [0.86, 0.8, 0.68] : LEATHER, mat: L.strips, tu: 2 });
  const loose = K.body === 'tunic' || K.body === 'mail', torso: Ring[] = [[0, K.body === 'mail' ? 0.84 : 0.93, 0, K.body === 'mail' ? 0.205 : 0.178, K.body === 'mail' ? 0.17 : 0.14], [0, 0.985, 0, 0.166, 0.132], [0, 1.03, 0, 0.16, 0.126], [0, 1.09, 0.006, loose ? 0.188 : 0.172, loose ? 0.15 : 0.134], [0, 1.22, 0.008, 0.2, 0.15], [0, 1.33, 0, 0.212, 0.142], [0, 1.4, -0.006, 0.18, 0.114], [0, 1.46, -0.006, 0.085, 0.078]];
  const wear: Record<Look['body'], Look2> = { mail: { col: IRON, mat: L.mail, gloss: 0.55, tu: 2, tv: 1.2 }, linen: { col: LINEN, mat: L.linen, tu: 2 }, tunic: { col: K.hem ? [0.86, 0.8, 0.68] : K.skirt === TEAM ? TEAM : LINEN, mat: L.cloth, tu: 2 }, bare: { col: SKIN, mat: L.skin, tu: 2 }, bronze: { col: K.gilt ? GOLD : BRONZE, mat: L.metal, gloss: 0.9 } };
  if (lod < 2) {
    if (K.body === 'bare') g.part('tronco', y, { col: SKIN, mat: L.body }); else if (K.body === 'bronze') g.part('couraca', y, { ...wear.bronze, mat: L.gear }); else if (K.body === 'mail') g.part('cota', y, { ...wear.mail, tu: 1, tv: 1.2 }, false, rider ? p => { const k = Math.max(0, 1.0 - p[1]); return [p[0] * (1 + k * 0.5), p[1] + k * 0.3, p[2] * (1 + k * 0.4)]; } : undefined); else if (K.body === 'linen') g.part('roupa', y, { ...wear.linen, tu: 0.5 });
  } else g.tube(up(torso), 18, { ...wear[K.body], dark: 0.2, wave: loose ? 0.02 : 0 });
  if (lod < 2) g.tube(up([[0, 0.99, 0, 0.176, 0.14], [0, 1.045, 0, 0.174, 0.138]]), 12, { col: LEATHER, mat: L.plain, gloss: 0.15 });
  if (near) { g.box(0.06, 0.05, 0.02, [0, 1.018 + y, 0.142], { col: BRONZE, mat: L.metal, gloss: 0.9 }); if (K.weapon !== 'bow' && K.weapon !== 'sling') { g.tube(up([[0.205, 0.5, -0.07, 0.01, 0.01], [0.2, 0.55, -0.06, 0.02, 0.034], [0.19, 0.98, 0, 0.022, 0.038]]), 6, { col: DARK, mat: L.wood }); g.tube(up([[0.2, 0.49, -0.072, 0.004, 0.004], [0.205, 0.52, -0.066, 0.024, 0.03], [0.202, 0.57, -0.056, 0.024, 0.04]]), 6, { col: BRONZE, mat: L.metal, gloss: 0.8 }); if (K.weapon !== 'sword') g.tube(up([[0.19, 0.98, 0, 0.016, 0.018], [0.186, 1.08, 0.014, 0.014, 0.016], [0.184, 1.11, 0.018, 0.026, 0.03]]), 6, { col: WOOD, mat: L.wood }); } }
  if (near && (K.body === 'mail' || K.body === 'linen')) for (const s of [-1, 1]) g.tube(up([[s * 0.1, 1.2, 0.142, 0.05, 0.014], [s * 0.115, 1.38, 0.105, 0.055, 0.016], [s * 0.12, 1.44, 0, 0.055, 0.02], [s * 0.115, 1.36, -0.12, 0.055, 0.016]]), 6, { ...wear[K.body], tu: 0.6 });
  if (near && K.shield !== 'caetra') g.tube([[0.13, 1.44 + y, 0.045, 0.02, 0.012], [0.09, 1.35 + y, 0.14, 0.02, 0.01], [-0.01, 1.2 + y, 0.166, 0.02, 0.01], [-0.1, 1.08 + y, 0.135, 0.02, 0.01], [-0.17, 0.99 + y, 0.07, 0.02, 0.012]], 4, { col: DARK, mat: L.plain });

  if (K.plate) { // peitoral quadrado com correias cruzadas
    const b: Look2 = { col: BRONZE, mat: L.metal, gloss: 0.85 }; g.box(0.21, 0.21, 0.02, [0, 1.25 + y, 0.146], b);
    if (lod < 2) { g.box(0.19, 0.19, 0.02, [0, 1.25 + y, -0.143], b); for (const s of [-1, 1]) g.tube(up([[s * 0.095, 1.34, 0.146, 0.02, 0.008], [s * 0.125, 1.435, 0.03, 0.022, 0.012], [s * 0.095, 1.34, -0.143, 0.02, 0.008]]), 4, { col: DARK, mat: L.plain }); }
    if (near) g.tube([[0, 1.25 + y, 0.155, 0.055, 0.055], [0, 1.25 + y, 0.17, 0.03, 0.03], [0, 1.25 + y, 0.175, 0.002, 0.002]], 10, { ...b, gloss: 1 });
  }
  if (K.body === 'bronze' && near) { // gola e borda; os músculos vêm da escultura
    const m = wear.bronze; 
    g.tube(up([[0, 1.425, 0, 0.125, 0.1], [0, 1.445, 0, 0.12, 0.096], [0, 1.465, 0, 0.1, 0.085]]), 14, { ...m, col: K.gilt ? [0.95, 0.8, 0.45] : GOLD }); g.tube(up([[0, 0.925, 0.004, 0.19, 0.152], [0, 0.95, 0.002, 0.185, 0.147]]), 16, { ...m, col: K.gilt ? [0.95, 0.8, 0.45] : GOLD });
  }
  if (K.sash && lod < 2) { // faixa de comando, atada na frente
    const f: Look2 = { col: K.gilt ? [0.62, 0.08, 0.07] : CREAM, mat: L.cloth }; g.tube(up([[0, 1.125, 0.004, 0.186, 0.15], [0, 1.15, 0.004, 0.19, 0.157], [0, 1.175, 0.004, 0.188, 0.152]]), 14, f); g.tube(up([[0, 1.115, 0.17, 0.014, 0.01], [0, 1.15, 0.172, 0.03, 0.022], [0, 1.185, 0.166, 0.014, 0.01]]), 6, f);
    if (near) for (const s of [-1, 1]) g.quad([s * 0.012, 1.14 + y, 0.182], [s * 0.05, 1.14 + y, 0.176], [s * 0.085, 0.97 + y, 0.17], [s * 0.045, 0.96 + y, 0.178], f);
  }
  if (K.shoulders && lod < 2) for (const s of [-1, 1]) g.tube(up([[s * 0.262, 1.2, 0, 0.082, 0.094], [s * 0.245, 1.3, 0, 0.088, 0.096], [s * 0.2, 1.42, 0, 0.062, 0.074]]), 12, { col: CREAM, mat: L.strips, tu: 1, tag: s > 0 ? T.armR : T.armL, piv: [s * 0.225, sh, 0] });
  if (K.medals && lod < 2) { // condecorações presas a correias
    for (const s of [-1, 1]) g.tube(up([[s * 0.1, 1.38, 0.118, 0.012, 0.007], [s * 0.03, 1.22, 0.164, 0.012, 0.007], [-s * 0.08, 1.07, 0.146, 0.012, 0.007]]), 4, { col: LEATHER, mat: L.plain });
    for (const [x, h, z] of [[0, 1.2, 0.17], [-0.088, 1.265, 0.158], [0.088, 1.265, 0.158], [-0.082, 1.115, 0.15], [0.082, 1.115, 0.15]]) g.tube([[x, h + y, z - 0.004, 0.038, 0.038], [x, h + y, z + 0.006, 0.033, 0.033], [x, h + y, z + 0.008, 0.018, 0.018], [x, h + y, z + 0.016, 0.002, 0.002]], 9, { col: [0.88, 0.8, 0.62], mat: L.metal, gloss: 1 });
  }
  if (K.torc && lod < 2) g.tube(up([[0, 1.452, 0.004, 0.06, 0.064], [0, 1.455, 0.006, 0.076, 0.08], [0, 1.466, 0.006, 0.08, 0.084], [0, 1.477, 0.006, 0.074, 0.078], [0, 1.479, 0.004, 0.058, 0.062]]), 14, { col: [0.86, 0.66, 0.3], mat: L.metal, gloss: 1 });
  // Cabeça, elmo e cabelo.
  const hq = { tag: T.head, piv: [0, sh, 0] as V3 };
  if (lod < 2) g.part('cabeca', y, { col: [1, 1, 1], mat: L.face, ...hq }, false, p => { // o crânio cabe no elmo e a nuca, na gola
    const cap = K.helm || K.hair ? Math.min(1, Math.max(0, (p[1] - 1.64) / 0.04)) : 0, nape = K.body === 'bare' ? 0 : Math.min(1, Math.max(0, (1.485 - p[1]) / 0.03)) * (p[2] < 0 ? 1 : 0); return [p[0] * (1 - 0.09 * cap - 0.15 * nape), p[1] - 0.012 * cap, (p[2] + 0.005) * (1 - 0.1 * cap - 0.4 * nape) - 0.005];
  });
  else { g.tube(up([[0, 1.43, -0.005, 0.055, 0.058], [0, 1.52, 0.005, 0.052, 0.058]]), 8, { col: SKIN, mat: L.skin, ...hq });
  g.tube(up([[0, 1.505, 0.03, 0.035, 0.04], [0, 1.54, 0.022, 0.06, 0.076], [0, 1.6, 0.012, 0.074, 0.092], [0, 1.67, 0.008, 0.079, 0.097], [0, 1.74, 0, 0.066, 0.082], [0, 1.785, -0.004, 0.012, 0.014]]), 10, { col: SKIN, mat: L.skin, ...hq }); }
  if (K.beard && lod < 2) g.pair('barba', y, { col: K.beard, mat: L.gear, ...hq });
  const metal: Look2 = { col: K.helmCol ?? BRONZE, mat: K.helmCol ? L.plain : L.metal, gloss: K.helmCol ? 0.1 : 0.85, ...hq };
  const hood = K.pelt && !K.peltCol; // pele de lobo no lugar do elmo
  if (K.helm && !hood) {
    if (lod < 2) g.pair(K.helm === 'greek' ? 'elmoG' : 'elmo', y, { ...metal, col: K.helmCol ?? (K.helm === 'cap' ? LEATHER : BRONZE), mat: L.gear, gloss: K.helm === 'cap' ? 0.1 : 0.85 });
    else g.tube(up([[0, 1.64, -0.006, 0.108, 0.126], [0, 1.68, -0.008, 0.102, 0.12], [0, 1.75, -0.01, 0.075, 0.09], [0, 1.795, -0.01, 0.008, 0.008]]), 12, K.helm === 'cap' ? { ...metal, col: K.helmCol ?? LEATHER, mat: L.plain, gloss: 0.1 } : metal);
  }
  if (K.helm && !K.hair && lod < 2) g.tube(up([[0, 1.47, -0.066, 0.05, 0.02], [0, 1.53, -0.05, 0.074, 0.056], [0, 1.61, -0.03, 0.084, 0.08], [0, 1.67, -0.02, 0.084, 0.09]]), 8, { col: [0.2, 0.14, 0.1], mat: L.hair, ...hq });
  if (K.band && lod < 2) g.tube(up([[0, 1.672, -0.004, 0.1, 0.112], [0, 1.7, -0.004, 0.099, 0.111]]), 12, { col: GOLD, mat: L.metal, gloss: 1, ...hq });
  if (K.wings && lod < 2) for (const s of [-1, 1]) { const a: Look2 = { col: GOLD, mat: L.metal, gloss: 0.9, ...hq }; g.quad([s * 0.098, 1.69 + y, 0.02], [s * 0.098, 1.69 + y, -0.05], [s * 0.135, 1.9 + y, -0.11], [s * 0.125, 1.86 + y, -0.02], a); g.quad([s * 0.125, 1.86 + y, -0.02], [s * 0.135, 1.9 + y, -0.11], [s * 0.15, 2.03 + y, -0.13], [s * 0.145, 2.0 + y, -0.09], a); } // asas de metal, de elmos gauleses
  if (hood && lod < 2) g.part('pele', y, { col: [0.66, 0.52, 0.38], mat: L.wool, ...hq });
  else if (K.pelt) g.tube(up([[0, 1.3, -0.15, 0.13, 0.03], [0, 1.5, -0.12, 0.11, 0.045], [0, 1.68, -0.06, 0.1, 0.09], [0, 1.79, 0, 0.09, 0.075], [0, 1.75, 0.09, 0.05, 0.05]]), 8, { col: K.peltCol ?? [0.5, 0.42, 0.33], mat: L.hair, ...hq });
  if (K.pelt && K.peltCol) g.tube(up([[0, 0.86, -0.2, 0.15, 0.025], [0, 1.12, -0.18, 0.19, 0.035], [0, 1.4, -0.1, 0.18, 0.05]]), 10, { col: K.peltCol, mat: L.hair, tag: T.cloth, piv: [0, sh, -0.1], tu: 2 });
  if (K.hair && lod < 2 && !K.helm) g.pair('cabelo', y, { col: K.hair, mat: L.gear, ...hq }); else if (K.hair) { g.tube(up([[0, 1.5, -0.075, 0.07, 0.04], [0, 1.6, -0.04, 0.088, 0.076], [0, 1.69, -0.016, 0.09, 0.098], [0, 1.742, -0.01, 0.074, 0.084], [0, 1.778, -0.008, 0.044, 0.05], [0, 1.792, -0.006, 0.006, 0.006]]), 14, { col: K.hair, mat: L.hair, ...hq }); }
  const cq: Look2 = { col: K.crestCol ?? TEAM, mat: L.hair, ...hq };
  // Penacho curto e cheio, em vez de varetas altas.
  if (K.crest === 'feathers') g.tube(up([[0, 1.785, -0.01, 0.010, 0.010], [0, 1.85, -0.016, 0.026, 0.022], [0, 1.94, -0.035, 0.034, 0.026], [0, 2.01, -0.07, 0.020, 0.018], [0, 2.03, -0.095, 0.004, 0.004]]), 7, cq);
  if (K.crest === 'tail') g.tube(up([[0, 1.5, -0.2, 0.012, 0.012], [0, 1.68, -0.18, 0.03, 0.03], [0, 1.79, -0.11, 0.028, 0.03], [0, 1.815, -0.015, 0.014, 0.016]]), 6, cq);
  if (K.crest === 'comb') { // escova da nuca à testa; a dos comandantes é mais alta
    const t = K.tall ?? 1, e = 0.026 * t, n = [12, 7, 4][lod], P = (k: number, r: number, x: number): V3 => { const a = -0.55 + (k / n) * 3.05; return [x, 1.695 + y + Math.sin(Math.PI - a) * r * 1.06, Math.cos(Math.PI - a) * r - 0.01]; };
    for (let k = 0; k < n; k++) { const o = 0.115 + 0.095 * t; for (const s of [-1, 1]) g.quad(P(k, 0.105, s * 0.018), P(k + 1, 0.105, s * 0.018), P(k + 1, o, s * e), P(k, o, s * e), { ...cq, tu: 0.12 }, false, [s, 0, 0]); g.quad(P(k, o, -e), P(k + 1, o, -e), P(k + 1, o, e), P(k, o, e), cq); }
    if (t > 1.2 && lod < 2) g.tube(up([[0, 1.62, -0.17, 0.034, 0.03], [0, 1.45, -0.21, 0.04, 0.026], [0, 1.24, -0.2, 0.014, 0.012]]), 6, cq);
  }
  if (K.crest === 'cross') { const n = [12, 7, 4][lod], P = (k: number, r: number, z: number): V3 => { const a = 0.12 + (k / n) * 2.9; return [Math.cos(a) * r, 1.695 + y + Math.sin(a) * r, z]; }; for (let k = 0; k < n; k++) { const o = 0.255 + (k % 2) * 0.012; for (const s of [-1, 1]) g.quad(P(k, 0.1, s * 0.022), P(k + 1, 0.1, s * 0.022), P(k + 1, o, s * 0.03), P(k, o, s * 0.03), { ...cq, tu: 0.12 }, false, [0, 0, s]); g.quad(P(k, o, -0.03), P(k + 1, o, -0.03), P(k + 1, o, 0.03), P(k, o, 0.03), cq); } } // crista atravessada, em leque
  if (K.cape) g.tube(up([[0, 0.72, -0.24, 0.24, 0.03], [0, 1.05, -0.19, 0.22, 0.035], [0, 1.42, -0.09, 0.17, 0.045]]), 10, { col: K.capeCol ?? TEAM, mat: L.cloth, tag: T.cloth, piv: [0, sh, -0.1], tu: 2 });
  if (K.cape && K.gilt && lod < 2) g.tube(up([[0, 0.7, -0.246, 0.246, 0.036], [0, 0.745, -0.238, 0.243, 0.036]]), 10, { col: GOLD, mat: L.cloth, tag: T.cloth, piv: [0, sh, -0.1] });

  // Braço direito: a mão guarda o pivô da arma.
  const ar: V3 = [0.225, sh, 0], al: V3 = [-0.225, sh, 0], sleeve: Look2 = K.body === 'bare' ? { col: SKIN, mat: L.skin } : { col: K.skirt, mat: L.cloth };
  const cover = K.body === 'bare' ? 9 : 1.19; // o braço some onde a manga o cobre
  if (lod < 2) { g.part('bracoD', y, { col: SKIN, mat: L.body, tag: T.armR, piv: ar }, false, undefined, cover); g.part('bracoE', y, { col: SKIN, mat: L.body, tag: T.armL, piv: al }, false, undefined, cover); }
  else g.tube(up([[0.245, 0.87, 0, 0.028, 0.034], [0.245, 0.93, 0, 0.032, 0.034], [0.245, 1.08, 0, 0.044, 0.046], [0.24, 1.16, 0, 0.042, 0.044], [0.23, 1.34, 0, 0.056, 0.058]]), 8, { col: SKIN, mat: L.skin, tag: T.armR, piv: ar });
  if (lod < 2 && K.body !== 'bare') g.part('manga', y, { col: K.skirt, mat: L.wool, tag: T.armR, piv: ar }); else if (lod === 2) g.tube(up([[0.24, 1.19, 0, 0.072, 0.076], [0.225, 1.36, 0, 0.074, 0.08], [0.19, 1.44, 0, 0.03, 0.05]]), 8, { ...sleeve, tag: T.armR, piv: ar, dark: 0.2 });
  // Braço esquerdo já dobrado, segurando o escudo ou as rédeas.
  if (lod === 2) g.tube(up([[-0.23, 1.1, 0.24, 0.032, 0.032], [-0.262, 1.1, 0.03, 0.045, 0.045], [-0.25, 1.2, -0.01, 0.046, 0.046], [-0.235, 1.34, 0, 0.056, 0.058]]), 7, { col: SKIN, mat: L.skin, tag: T.armL, piv: al });
  if (lod < 2 && K.body !== 'bare') g.part('manga', y, { col: K.skirt, mat: L.wool, tag: T.armL, piv: al }, true); else if (lod === 2) g.tube(up([[-0.25, 1.19, 0, 0.072, 0.076], [-0.225, 1.36, 0, 0.074, 0.08], [-0.19, 1.44, 0, 0.03, 0.05]]), 8, { ...sleeve, tag: T.armL, piv: al, dark: 0.2 });

  const hy = 0.86 + y, wp: V3 = [0.245, sh, hy], X = 0.245; // no lugar de z vai a altura da mão
  const W = (rs: Ring[], q: Look2, seg = 4) => g.tube(rs.map(r => [r[0] + X, r[1] + hy, r[2], r[3], r[4]] as Ring), seg, { ...q, tag: K.weapon === 'sword' || K.weapon === 'sling' ? T.sword : T.spear, piv: wp });
  if (K.weapon === 'bow') { // arco na mão esquerda, corda e aljava nas costas
    const b = { tag: T.armL, piv: al };
    g.tube(up([[-0.23, 0.48, 0.12, 0.006, 0.006], [-0.23, 0.62, 0.22, 0.012, 0.012], [-0.23, 0.88, 0.31, 0.016, 0.016], [-0.23, 1.1, 0.27, 0.019, 0.019], [-0.23, 1.32, 0.31, 0.016, 0.016], [-0.23, 1.58, 0.22, 0.012, 0.012], [-0.23, 1.72, 0.12, 0.006, 0.006]]), 5, { col: WOOD, mat: L.wood, ...b });
    if (lod < 2) g.tube([[-0.23, 1.12 + y, 0.02, 0.007, 0.007], [-0.23, 1.12 + y, 0.46, 0.007, 0.007], [-0.23, 1.12 + y, 0.54, 0.001, 0.001]], 4, { col: WOOD, mat: L.wood, ...b });
    if (lod < 2) { g.tube(up([[-0.23, 0.48, 0.12, 0.003, 0.003], [-0.23, 1.72, 0.12, 0.003, 0.003]]), 3, { col: [0.85, 0.8, 0.68], mat: L.plain, ...b }); g.tube(up([[0.1, 0.95, -0.19, 0.045, 0.045], [0.17, 1.45, -0.19, 0.055, 0.055]]), 7, { col: LEATHER, mat: L.plain }); g.tube(up([[0.17, 1.45, -0.19, 0.035, 0.035], [0.185, 1.6, -0.19, 0.045, 0.045]]), 5, { col: [0.85, 0.82, 0.74], mat: L.hair }); }
  } else if (K.weapon === 'sword') {
    const l = K.shield === 'long' && K.body === 'bare' ? 0.8 : 0.6;
    W([[0, 0.05, 0, 0.006, 0.027], [0, l * 0.6, 0, 0.007, 0.03], [0, l * 0.88, 0, 0.005, 0.024], [0, l + 0.05, 0, 0.001, 0.002]], { col: [0.78, 0.79, 0.8], mat: L.metal, gloss: 1 });
    if (lod < 2) W([[0, -0.09, 0, 0.025, 0.03], [0, -0.05, 0, 0.015, 0.018], [0, 0.03, 0, 0.017, 0.02], [0, 0.05, 0, 0.022, 0.05], [0, 0.07, 0, 0.015, 0.03]], { col: WOOD, mat: L.wood }, 6);
  } else if (K.weapon === 'sling') W([[0, -0.5, 0, 0.03, 0.03], [0, -0.42, 0, 0.012, 0.012], [0, 0, 0, 0.01, 0.01]], { col: LEATHER, mat: L.plain });
  else { const l = K.weapon === 'spear' ? 1.55 : 0.85, b = K.weapon === 'spear' ? -0.82 : -0.5; W([[0, b, 0, 0.016, 0.016], [0, l, 0, 0.014, 0.014]], { col: WOOD, mat: L.wood }, 5); W([[0, l - 0.03, 0, 0.016, 0.016], [0, l + 0.08, 0, 0.008, 0.034], [0, l + 0.27, 0, 0.001, 0.002]], { col: [0.7, 0.71, 0.73], mat: L.metal, gloss: 0.9 }); }
  const sq = { tag: T.armL, piv: al };
  if (K.shield === 'scutum') { g.shield([-0.17, 0.98 + y, 0.33], 0.365, 0.61, 4.6, 0.15, 0.02, { col: TEAM, mat: L.scutum, ...sq }); if (lod < 2) { g.tube(up([[-0.17, 0.46, 0.345, 0.008, 0.008], [-0.17, 0.8, 0.352, 0.016, 0.014], [-0.17, 0.98, 0.356, 0.036, 0.034], [-0.17, 1.16, 0.352, 0.016, 0.014], [-0.17, 1.5, 0.345, 0.008, 0.008]]), 6, { col: [0.6, 0.43, 0.27], mat: L.wood, ...sq }); g.tube(up([[-0.17, 0.87, 0.352, 0.03, 0.008], [-0.17, 0.92, 0.366, 0.085, 0.03], [-0.17, 0.98, 0.372, 0.1, 0.045], [-0.17, 1.04, 0.366, 0.085, 0.03], [-0.17, 1.09, 0.352, 0.03, 0.008]]), 16, { col: IRON, mat: L.metal, gloss: 0.75, ...sq }); } }
  if (K.shield === 'aspis' || K.shield === 'parma') g.shield([-0.2, 1.02 + y, 0.29], K.shield === 'parma' ? 0.37 : 0.43, K.shield === 'parma' ? 0.37 : 0.43, 2, 0, 0.1, { col: TEAM, mat: K.sun ? L.parma : L[K.shield], gloss: 0.25, ...sq });
  if (K.shield === 'long') { g.shield([-0.18, 0.98 + y, 0.31], 0.29, 0.6, 2.3, 0.02, 0.03, { col: TEAM, mat: L.long, ...sq }); if (lod < 2) g.tube(up([[-0.18, 0.86, 0.335, 0.03, 0.01], [-0.18, 0.98, 0.34, 0.07, 0.05], [-0.18, 1.1, 0.335, 0.03, 0.01]]), 7, { col: IRON, mat: L.metal, gloss: 0.7, ...sq }); }
  if (K.shield === 'caetra') g.shield([-0.21, 1.08 + y, 0.28], 0.29, 0.29, 2, 0, 0.06, { col: TEAM, mat: L.caetra, ...sq });
}

const coatOf = (kind: string): V3 => LOOKS[kind].coat ?? (kind === 'general' ? [0.86, 0.84, 0.8] : [0.5, 0.33, 0.21]);
function horse(g: Geo, coat: V3, K: Look) {
  const lod = g.lod, hide: Look2 = { col: coat, mat: L.horse, gloss: 0.12, tu: 2, tv: 2 }, mane: V3 = [0.16, 0.12, 0.1];
  const skin: Look2 = { col: coat, mat: L.steed, gloss: 0.1 };
  if (lod < 2) { g.pair('cavalo', 0, skin); g.part('rabo', 0, { ...skin, tag: T.cloth, piv: [0, 1.3, -0.85] }); }
  else {
  g.tube([[0, 1.22, -0.86, 0.07, 0.1], [0, 1.24, -0.76, 0.19, 0.22], [0, 1.2, -0.5, 0.27, 0.31], [0, 1.14, -0.1, 0.285, 0.3], [0, 1.14, 0.3, 0.275, 0.33], [0, 1.2, 0.58, 0.24, 0.33], [0, 1.22, 0.76, 0.15, 0.22], [0, 1.2, 0.84, 0.05, 0.08]], 16, hide);
  g.tube([[0, 1.22, 0.5, 0.19, 0.36], [0, 1.44, 0.72, 0.14, 0.28], [0, 1.66, 0.9, 0.108, 0.215], [0, 1.84, 1.0, 0.09, 0.165], [0, 1.95, 1.05, 0.07, 0.11]], 12, hide);
  g.tube([[0, 1.99, 1.0, 0.06, 0.08], [0, 1.92, 1.1, 0.098, 0.16], [0, 1.83, 1.21, 0.088, 0.135], [0, 1.735, 1.32, 0.066, 0.096], [0, 1.66, 1.41, 0.056, 0.076]], 11, hide); g.tube([[0, 1.665, 1.404, 0.056, 0.077], [0, 1.6, 1.475, 0.056, 0.068], [0, 1.555, 1.52, 0.05, 0.056], [0, 1.535, 1.54, 0.018, 0.022]], 10, { ...hide, col: [coat[0] * 0.5, coat[1] * 0.45, coat[2] * 0.45] }); if (lod === 0) for (const s of [-1, 1]) { g.tube([[s * 0.086, 1.9, 1.14, 0.004, 0.004], [s * 0.094, 1.885, 1.16, 0.012, 0.022], [s * 0.086, 1.87, 1.18, 0.004, 0.004]], 6, { col: [0.05, 0.035, 0.03], mat: L.plain, gloss: 0.8 }); g.tube([[s * 0.04, 1.6, 1.52, 0.004, 0.004], [s * 0.046, 1.59, 1.53, 0.012, 0.014], [s * 0.04, 1.575, 1.545, 0.004, 0.004]], 5, { col: [0.08, 0.05, 0.05], mat: L.plain }); }
  if (lod < 2) for (const s of [-1, 1]) g.tube([[s * 0.05, 2.02, 1.02, 0.026, 0.018], [s * 0.06, 2.08, 1.02, 0.022, 0.014], [s * 0.055, 2.17, 1.04, 0.002, 0.002]], 5, hide);
  g.tube([[0, 1.52, 0.52, 0.025, 0.07], [0, 1.74, 0.7, 0.035, 0.1], [0, 1.95, 0.86, 0.035, 0.1], [0, 2.06, 0.99, 0.03, 0.06], [0, 2.0, 1.12, 0.02, 0.025]], 6, { col: mane, mat: L.hair });
  g.tube([[0, 0.55, -1.12, 0.03, 0.03], [0, 0.85, -1.1, 0.06, 0.06], [0, 1.15, -1.0, 0.05, 0.055], [0, 1.32, -0.84, 0.04, 0.04]], 6, { col: mane, mat: L.hair, tag: T.cloth, piv: [0, 1.3, -0.85] });
  }
  g.tube([[0, 1.18, -0.42, 0.285, 0.315], [0, 1.165, 0.0, 0.29, 0.325], [0, 1.165, 0.22, 0.28, 0.335]], 12, { col: TEAM, mat: L.plain, tu: 3 }, [-0.3, 0.3]); for (const z of [-0.43, 0.21]) g.tube([[0, 1.17, z, 0.291, 0.324], [0, 1.168, z + 0.035, 0.293, 0.33]], 12, { col: [0.72, 0.56, 0.28], mat: L.plain }, [-0.3, 0.3]);
  if (lod === 0) { g.tube([[0, 1.715, 1.36, 0.064, 0.08], [0, 1.735, 1.335, 0.066, 0.084]], 8, { col: DARK, mat: L.plain }); g.tube([[0, 1.945, 1.16, 0.088, 0.10], [0, 1.965, 1.14, 0.089, 0.10]], 8, { col: DARK, mat: L.plain }, [-0.25, 0.25]); for (const s of [-1, 1]) g.tube([[s * 0.05, 1.7, 1.36, 0.008, 0.008], [s * 0.13, 1.6, 0.8, 0.008, 0.008], [s * 0.1, 1.7, 0.3, 0.008, 0.008]], 3, { col: LEATHER, mat: L.plain }); }
  if (K.tack) { // arreios de comando: peitoral com discos, cabeçada, manta com franja
    const disc = (p: V3, s: number, side: V3) => { const e = (k: number): V3 => [p[0] + side[0] * k, p[1] + side[1] * k, p[2] + side[2] * k], a = e(-0.004), b = e(0.012), c = e(0.02); g.tube([[...a, s, s], [...b, s * 0.82, s * 0.82], [...c, 0.003, 0.003]], 8, { col: K.rich ? GOLD : BRONZE, mat: L.metal, gloss: 1 }); }, strap: Look2 = { col: K.rich ? [0.42, 0.07, 0.06] : DARK, mat: L.plain };
    if (lod < 2) { for (const s of [-1, 1]) { g.tube([[s * 0.285, 1.28, 0.2, 0.012, 0.03], [s * 0.262, 1.2, 0.55, 0.012, 0.03], [s * 0.16, 1.12, 0.78, 0.014, 0.03], [0, 1.09, 0.85, 0.014, 0.03]], 5, strap); disc([s * 0.272, 1.215, 0.52], 0.055, [s, 0, 0.2]); disc([s * 0.17, 1.13, 0.8], 0.055, [s * 0.6, 0, 0.8]); disc([s * 0.09, 1.86, 1.13], 0.03, [s, 0, 0]); g.tube([[s * 0.07, 1.98, 1.03, 0.007, 0.012], [s * 0.1, 1.86, 1.14, 0.007, 0.012], [s * 0.066, 1.72, 1.33, 0.007, 0.012]], 4, strap); } disc([0, 1.1, 0.87], 0.07, [0, 0, 1]); disc([0, 1.93, 1.2], 0.028, [0, 0.6, 0.8]); }
    if (K.rich) { g.tube([[0, 1.18, -0.47, 0.296, 0.345], [0, 1.166, 0.0, 0.302, 0.352], [0, 1.166, 0.25, 0.293, 0.36]], 12, { col: TEAM, mat: L.cloth, tu: 3 }, [-0.36, 0.36]); for (const z of [-0.48, 0.2]) g.tube([[0, 1.17, z, 0.304, 0.358], [0, 1.168, z + 0.06, 0.306, 0.366]], 12, { col: GOLD, mat: L.metal, gloss: 0.5 }, [-0.36, 0.36]); if (lod < 2) g.tube([[0, 2.04, 1.02, 0.014, 0.014], [0, 2.17, 1.0, 0.035, 0.03], [0, 2.3, 0.94, 0.02, 0.02], [0, 2.33, 0.92, 0.003, 0.003]], 6, { col: TEAM, mat: L.hair }); }
  }
  for (const [x, tag, hind] of [[-0.14, T.h1, 0], [0.14, T.h2, 0], [-0.15, T.h3, 1], [0.15, T.h4, 1]] as const) {
    const z = hind ? -0.6 : 0.56, piv: V3 = [x, 1.05, z], q = { tag, piv }, k = hind ? 1 : 0;
    if (lod < 2) { g.part(hind ? 'pataT' : 'pataF', 0, { ...skin, ...q }, x < 0); continue; }
    g.tube(hind ? [[x, 0.54, z - 0.13, 0.042, 0.055], [x, 0.74, z - 0.03, 0.07, 0.1], [x, 0.95, z + 0.02, 0.1, 0.16], [x * 0.8, 1.2, z, 0.1, 0.18]] : [[x, 0.54, z, 0.045, 0.05], [x, 0.74, z, 0.06, 0.075], [x, 0.95, z, 0.085, 0.12], [x * 0.8, 1.15, z, 0.08, 0.14]], 8, { ...hide, ...q });
    g.tube([[x, 0.09, z - k * 0.1, 0.045, 0.052], [x, 0.16, z - k * 0.12, 0.05, 0.056], [x, 0.24, z - k * 0.13, 0.036, 0.044], [x, 0.42, z - k * 0.13, 0.038, 0.048], [x, 0.52, z - k * 0.13, 0.054, 0.064], [x, 0.58, z - k * 0.13, 0.05, 0.062]], 7, coat === DUN ? { ...hide, col: tag === T.h1 || hind ? [0.94, 0.9, 0.84] : [0.3, 0.22, 0.16], ...q } : { ...hide, ...q, dark: 0.45 });
    if (lod < 2) g.tube([[x, 0, z + 0.03 - k * 0.1, 0.066, 0.078], [x, 0.09, z - k * 0.1, 0.046, 0.053]], 7, { col: [0.2, 0.17, 0.14], mat: L.plain, ...q });
  }
}

// lod 0: de perto; 1: meia distância; 2: longe e sombras.
export function soldierModel(kind: string, lod: number): VertexData {
  const g = new Geo(lod), m = mounted(kind); if (m) horse(g, coatOf(kind), LOOKS[kind]);
  const s = g.p.length; man(g, LOOKS[kind], m ? 0.62 : 0, m);
  // Homens de ombros largos e membros cheios; a cabeça fica na proporção e a arma acompanha a mão.
  if (lod < 2) for (let k = s; k < g.p.length; k += 3) { const tag = g.a[(k / 3) * 2], arm = tag === T.sword || tag === T.spear; if (arm) g.p[k] += 0.245 * 0.09; else if (tag !== T.head) { g.p[k] *= 1.09; g.p[k + 2] *= 1.08; } else g.p[k] *= 1.02; }
  return g.bake(lod === 2 ? 0.06 : 0.04).data();
}
// Versão mínima: sombras e tropas muito distantes.
export function miniModel(kind: string): VertexData {
  const g = new Geo(2), K = LOOKS[kind], m = mounted(kind), y = m ? 0.62 : 0, piv: V3 = [0, 1.4 + y, 0];
  if (m) {
    const q: Look2 = { col: coatOf(kind), mat: L.horse }; g.tube([[0, 1.22, -0.84, 0.08, 0.1], [0, 1.17, -0.1, 0.27, 0.32], [0, 1.22, 0.76, 0.12, 0.2]], 8, q); g.tube([[0, 1.25, 0.6, 0.14, 0.26], [0, 1.95, 1.05, 0.08, 0.14], [0, 1.65, 1.48, 0.05, 0.06]], 6, q);
    for (const [x, z, t] of [[-0.14, 0.56, T.h1], [0.14, 0.56, T.h2], [-0.15, -0.65, T.h3], [0.15, -0.65, T.h4]]) g.tube([[x, 0, z, 0.045, 0.045], [x, 1.05, z, 0.08, 0.1]], 6, { ...q, tag: t, piv: [x, 1.05, z] });
  } else for (const s of [-1, 1]) g.tube([[s * 0.1, 0, 0.02, 0.05, 0.06], [s * 0.1, 0.8, 0, 0.09, 0.1]], 6, { col: K.trousers ? [0.47, 0.36, 0.24] : SKIN, mat: L.plain, tag: s < 0 ? T.legL : T.legR, piv: [s * 0.1, 0.86, 0] });
  g.tube([[0, 0.56 + y, 0, 0.21, 0.18], [0, 1 + y, 0, 0.16, 0.13]], 8, { col: K.skirt, mat: L.cloth }); g.tube([[0, 0.95 + y, 0, 0.17, 0.14], [0, 1.32 + y, 0, 0.26, 0.15], [0, 1.47 + y, 0, 0.08, 0.08]], 8, { col: K.body === 'mail' ? IRON : K.body === 'bronze' ? BRONZE : K.body === 'bare' ? SKIN : K.body === 'linen' ? LINEN : K.skirt, mat: K.body === 'mail' ? L.mail : L.plain });
  g.tube([[0, 1.46 + y, 0, 0.055, 0.06], [0, 1.66 + y, 0, 0.1, 0.115], [0, 1.85 + y, 0, 0.02, 0.02]], 8, { col: K.helm === 'cap' ? LEATHER : K.helm ? BRONZE : K.hair ?? SKIN, mat: L.plain, tag: T.head, piv });
  const sq = { tag: T.armL, piv: [-0.225, 1.4 + y, 0] as V3 }, mat = K.sun ? L.parma : K.shield ? L[K.shield] : 0; if (K.shield) { const big = K.shield === 'scutum' || K.shield === 'long', r = K.shield === 'caetra' ? 0.29 : 0.41; g.shield([-0.18, (big ? 0.98 : 1.03) + y, 0.31], big ? 0.32 : r, big ? 0.6 : r, K.shield === 'scutum' ? 4.2 : 2.4, big ? 0.08 : 0, 0.03, { col: TEAM, mat, ...sq }); }
  if (K.weapon === 'spear') g.tube([[0.245, 0.04 + y, 0, 0.018, 0.018], [0.245, 2.6 + y, 0, 0.016, 0.016]], 5, { col: WOOD, mat: L.wood, tag: T.spear, piv: [0.245, 1.4 + y, 0.86 + y] });
  return g.bake(0.06).data();
}
export function standardModel(emblem = L.flag): VertexData {
  const g = new Geo();
  g.tube([[0, 0, 0, 0.032, 0.032], [0, 3.7, 0, 0.024, 0.024]], 6, { col: WOOD, mat: L.wood }); g.box(1.08, 0.05, 0.05, [0, 3.45, 0.04], { col: WOOD, mat: L.wood });
  g.tube([[0, 3.7, 0, 0.03, 0.03], [0, 3.76, 0, 0.09, 0.09], [0, 3.8, 0, 0.03, 0.03], [0, 3.92, 0, 0.055, 0.03], [0, 4.06, 0, 0.002, 0.002]], 8, { col: BRONZE, mat: L.metal, gloss: 0.9 });
  const c = { tag: T.cloth, piv: [0, 3.45, 0] as V3 }; // Pano comprido terminado em ponta, com a coroa de louros.
  g.quad([-0.48, 2.42, 0.05], [0.48, 2.42, 0.05], [0.48, 3.43, 0.05], [-0.48, 3.43, 0.05], { col: TEAM, mat: emblem, ...c }); g.quad([0, 2.05, 0.05], [0.48, 2.42, 0.05], [0, 2.43, 0.05], [-0.48, 2.42, 0.05], { col: TEAM, mat: L.cloth, ...c });
  for (const s of [-1, 1]) for (const f of [0.056, 0.044]) g.quad([0, 2.05, f], [s * 0.48, 2.42, f], [s * 0.48, 2.5, f], [0, 2.13, f], { col: BRONZE, mat: L.cloth, ...c });
  return g.data();
}
export function dartModel(): VertexData { const g = new Geo(); g.tube([[0, 0, -0.6, 0.014, 0.014], [0, 0, 0.55, 0.013, 0.013]], 4, { col: WOOD, mat: L.wood }); g.tube([[0, 0, 0.55, 0.012, 0.012], [0, 0, 0.62, 0.03, 0.01], [0, 0, 0.85, 0.001, 0.001]], 4, { col: IRON, mat: L.metal, gloss: 0.8 }); return g.data(); }
export function arrowModel(): VertexData { const g = new Geo(); g.tube([[0, 0, -0.4, 0.009, 0.009], [0, 0, 0.4, 0.008, 0.008]], 4, { col: WOOD, mat: L.wood }); g.tube([[0, 0, -0.42, 0.003, 0.03], [0, 0, -0.27, 0.003, 0.02]], 4, { col: [0.88, 0.85, 0.78], mat: L.plain }); g.tube([[0, 0, 0.4, 0.016, 0.008], [0, 0, 0.5, 0.001, 0.001]], 4, { col: IRON, mat: L.metal, gloss: 0.7 }); return g.data(); }
export function stoneModel(): VertexData { const g = new Geo(); g.tube([[0, -0.05, 0, 0.004, 0.004], [0, 0, 0, 0.05, 0.05], [0, 0.05, 0, 0.004, 0.004]], 6, { col: [0.5, 0.47, 0.42], mat: L.plain }); return g.data(); }
export function rockModel(): VertexData {
  const g = new Geo(), q: Look2 = { col: [0.56, 0.52, 0.45], mat: L.plain };
  g.tube([[0, -0.2, 0, 0.75, 0.6], [0.06, 0.15, 0, 0.8, 0.62], [0.12, 0.42, 0.05, 0.5, 0.4], [0.1, 0.52, 0.05, 0.05, 0.05]], 7, q); g.tube([[0.9, -0.1, 0.3, 0.4, 0.42], [0.9, 0.18, 0.3, 0.32, 0.36], [0.88, 0.3, 0.32, 0.04, 0.04]], 6, q); return g.data();
}
export function houseModel(): VertexData {
  const g = new Geo(), wall: Look2 = { col: [0.86, 0.78, 0.64], mat: L.plain, tu: 3, tv: 2 }, roof: Look2 = { col: [0.68, 0.36, 0.23], mat: L.tile, tu: 4, tv: 2 };
  const house = (x: number, z: number, w: number, d: number, h: number) => {
    g.box(w, h + 2, d, [x, h / 2 - 1, z], wall); const e = 0.6, t = h + d * 0.24, n1 = norm([0, 1, -0.5]), n2 = norm([0, 1, 0.5]);
    g.quad([x - w / 2 - e, h - 0.15, z - d / 2 - e], [x + w / 2 + e, h - 0.15, z - d / 2 - e], [x + w / 2 + e, t, z], [x - w / 2 - e, t, z], roof, false, n1); g.quad([x - w / 2 - e, h - 0.15, z + d / 2 + e], [x + w / 2 + e, h - 0.15, z + d / 2 + e], [x + w / 2 + e, t, z], [x - w / 2 - e, t, z], roof, false, n2);
    for (const s of [-1, 1]) g.quad([x + (s * w) / 2, h, z - d / 2], [x + (s * w) / 2, h, z + d / 2], [x + (s * w) / 2, t, z], [x + (s * w) / 2, t, z], wall);
    for (let i = -1; i <= 1; i++) g.box(i ? 0.8 : 1.2, i ? 0.9 : 2.1, 0.12, [x + (i * w) / 3.2, i ? h * 0.6 : 1, z - d / 2 - 0.03], { col: [0.2, 0.14, 0.1], mat: L.wood });
  };
  house(0, 0, 14, 8, 4.2); house(-11, 6, 7, 6, 3); house(9, 9, 8, 5, 2.8); for (const [x, z, w, d] of [[0, -11, 34, 0.5], [-17, 2, 0.5, 26], [17, 2, 0.5, 26]]) g.box(w, 3, d, [x, 0, z], { col: [0.62, 0.56, 0.46], mat: L.plain, tu: 4 });
  return g.data();
}

// Muro baixo de pedra seca, comum na Apúlia.
export function wallModel(): VertexData {
  const g = new Geo(2); let k = 9; const rn = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const w = 0.72, t = 0.9 - row * 0.05 + rn() * 0.2, v = 0.55 + rn() * 0.2; g.box(w * t, 0.34, 0.62 - row * 0.12, [-2.7 + i * 0.67 + row * 0.25, 0.08 + row * 0.33 + rn() * 0.05, (rn() - 0.5) * 0.1], { col: [v, v * 0.94, v * 0.82], mat: L.plain }, (rn() - 0.5) * 0.2); }
  return g.data();
}
// Cercado da aldeia: cerca de varas que segue o relevo, cabanas redondas de palha e um portão.
export function yardModel(rad: number, drop: (x: number, z: number) => number, seed: number, gate: number): VertexData {
  const g = new Geo(1); let k = seed * 7919 + 3; const rn = () => ((k = (k * 16807) % 2147483647) / 2147483647), bark: Look2 = { col: [0.36, 0.26, 0.17], mat: L.wood }, n = Math.round(rad * 3.4), R = rad - 0.4;
  const at = (i: number): V3 => { const a = (i / n) * 6.2832, q = R * (1 + 0.025 * Math.sin(a * 5 + seed)), x = Math.cos(a) * q, z = Math.sin(a) * q; return [x, drop(x, z), z]; };
  for (let i = 0; i < n; i++) {
    const p = at(i), q = at(i + 1), h = 1.25 + rn() * 0.35, a = (i / n) * 6.2832, open = Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))) < 1.5 / R;
    g.tube([[p[0], p[1] - 0.3, p[2], 0.07, 0.07], [p[0] + (rn() - 0.5) * 0.08, p[1] + h, p[2], 0.05, 0.05]], 5, bark);
    const c = { ...bark, col: (open ? [0.5, 0.25, 0.13] : [0.42 + rn() * 0.1, 0.32 + rn() * 0.06, 0.21]) as V3, tu: 3 }; g.quad([p[0], p[1] - 0.1, p[2]], [q[0], q[1] - 0.1, q[2]], [q[0], q[1] + (open ? 1.3 : 0.95), q[2]], [p[0], p[1] + (open ? 1.3 : 0.95), p[2]], c);
  }
  const huts = rad > 16 ? [[-0.38, 0.3, 3.4], [0.42, 0.22, 2.9], [0.02, -0.45, 3.1]] : [[-0.3, 0.1, 3.2], [0.42, -0.15, 2.7]];
  for (const [a, b, w] of huts) {
    const x = a * rad, z = b * rad, y = drop(x, z), wall: Look2 = { col: [0.6, 0.5, 0.37], mat: L.plain, tu: 6, tv: 2 }, straw: Look2 = { col: [0.86, 0.68, 0.38], mat: L.hair, tu: 9, tv: 2 };
    g.tube([[x, y - 0.5, z, w, w], [x, y + 1.75, z, w, w]], 20, wall); g.tube([[x, y + 1.35, z, w + 1, w + 1], [x, y + 1.6, z, w + 0.95, w + 0.95], [x, y + 3, z, w * 0.52, w * 0.52], [x, y + 3.9, z, 0.32, 0.32], [x, y + 4.2, z, 0.02, 0.02]], 20, { ...straw, dark: 0.3 });
    for (const t of [0.35, 0.68]) g.tube([[x, y + 1.6 + t * 2.1, z, (w + 0.95) * (1 - t * 0.86) + 0.06, (w + 0.95) * (1 - t * 0.86) + 0.06], [x, y + 1.72 + t * 2.1, z, (w + 0.95) * (1 - t * 0.92) + 0.04, (w + 0.95) * (1 - t * 0.92) + 0.04]], 20, { col: [0.62, 0.46, 0.25], mat: L.hair, tu: 9 });
    const d = Math.cos(gate), e = Math.sin(gate); g.box(1.1, 1.7, 0.2, [x + d * w, y + 0.7, z + e * w], { col: [0.15, 0.1, 0.07], mat: L.wood }, Math.PI / 2 - gate);
  }
  for (let i = 0; i < 5; i++) { const a = rn() * 6.28, q = rad * (0.72 + rn() * 0.12), x = Math.cos(a) * q, z = Math.sin(a) * q, y = drop(x, z); g.tube([[x, y - 0.1, z, 0.34, 0.34], [x, y + 0.35, z, 0.42, 0.42], [x, y + 0.75, z, 0.32, 0.32]], 9, { col: [0.55, 0.36, 0.22], mat: L.wood }); }
  return g.data();
}
// Mastro da praça, com um pano rasgado de lã crua e um nó pintado.
export function poleModel(): VertexData {
  const g = new Geo(); g.tube([[0, -0.4, 0, 0.13, 0.13], [0, 9, 0, 0.07, 0.07]], 8, { col: WOOD, mat: L.wood }); const c = { tag: T.cloth, piv: [0, 8.6, 0] as V3, col: [0.78, 0.74, 0.66] as V3 };
  g.quad([0.08, 6.6, 0], [2.7, 6.85, 0], [2.75, 8.5, 0], [0.08, 8.6, 0], { ...c, mat: L.long }); g.tube([[0, -0.1, 0, 1.3, 1.3], [0, 0.25, 0, 1.1, 1.1], [0, 0.3, 0, 0.05, 0.05]], 9, { col: [0.6, 0.56, 0.48], mat: L.plain }); return g.data();
}
// Cidade da Magna Grécia, vista de longe: muralha, casas de telha e templo dórico.
export function cityModel(): VertexData {
  const g = new Geo(2), stone: Look2 = { col: [0.8, 0.73, 0.6], mat: L.plain, tu: 6, tv: 2 }, roof: Look2 = { col: [0.66, 0.37, 0.25], mat: L.tile, tu: 5, tv: 2 }; let k = 21; const rn = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const gable = (x: number, y: number, z: number, w: number, d: number, h: number, wall: Look2) => { g.box(w, h, d, [x, y + h / 2, z], wall); const t = y + h + d * 0.22, e = 0.5; g.quad([x - w / 2 - e, y + h, z - d / 2 - e], [x + w / 2 + e, y + h, z - d / 2 - e], [x + w / 2 + e, t, z], [x - w / 2 - e, t, z], roof, false, norm([0, 1, -0.5])); g.quad([x - w / 2 - e, y + h, z + d / 2 + e], [x + w / 2 + e, y + h, z + d / 2 + e], [x + w / 2 + e, t, z], [x - w / 2 - e, t, z], roof, false, norm([0, 1, 0.5])); for (const s of [-1, 1]) g.quad([x + (s * w) / 2, y + h, z - d / 2], [x + (s * w) / 2, y + h, z + d / 2], [x + (s * w) / 2, t, z], [x + (s * w) / 2, t, z], wall); };
  // Colina em patamares, muralha e torres.
  g.tube([[0, -24, 0, 96, 66], [0, 2, 0, 80, 52], [0, 9, 4, 56, 36], [0, 17, 8, 26, 18], [0, 18, 8, 0.1, 0.1]], 28, { col: [0.5, 0.47, 0.3], mat: L.plain, tu: 20, tv: 8 });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, b = ((i + 1) / 26) * 6.283, x = Math.cos(a) * 78, z = Math.sin(a) * 50, X = Math.cos(b) * 78, Z = Math.sin(b) * 50; g.box(Math.hypot(X - x, Z - z) + 0.6, 12, 2.2, [(x + X) / 2, 3, (z + Z) / 2], stone, -Math.atan2(Z - z, X - x)); if (i % 3 === 0) g.box(6, 19, 6, [x, 5, z], { ...stone, col: [0.74, 0.67, 0.55] }, a); }
  for (let i = 0; i < 64; i++) { const a = rn() * 6.283, r = 0.52 + rn() * 0.4, x = Math.cos(a) * 74 * r, z = Math.sin(a) * 46 * r + 3, y = 9 - 9 * Math.max(0, (r - 0.7) / 0.3), v = 0.8 + rn() * 0.2; gable(x, y - 3, z, 7 + rn() * 7, 5 + rn() * 4, 6 + rn() * 5, { col: [0.88 * v, 0.81 * v, 0.68 * v], mat: L.plain, tu: 3 }); }
  // Templo: estilóbata, peristilo e frontão.
  const T0 = 17.5, tz = 8, marble: Look2 = { col: [0.9, 0.85, 0.74], mat: L.plain }; g.box(34, 1.6, 17, [0, T0 + 0.8, tz], marble); g.box(24, 8, 9, [0, T0 + 5, tz], { ...marble, col: [0.72, 0.62, 0.5] });
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.tube([[-15.2 + i * 3.8, T0 + 1.6, tz + s * 7.2, 0.85, 0.85], [-15.2 + i * 3.8, T0 + 9, tz + s * 7.2, 0.66, 0.66]], 12, marble); for (const x of [-15.2, 15.2]) for (const z of [-3.6, 0, 3.6]) g.tube([[x, T0 + 1.6, tz + z, 0.85, 0.85], [x, T0 + 9, tz + z, 0.66, 0.66]], 12, marble);
  g.box(34, 1.9, 17, [0, T0 + 10, tz], { ...marble, col: [0.84, 0.74, 0.6] }); gable(0, T0 + 10.9, tz, 34, 17, 0.4, marble);
  return g.data();
}
// ---------- Vegetação: tronco e recortes de folhagem ----------
let r = 1; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
export interface Tree { trunk: VertexData; leaves: VertexData }
class Leaves {
  p: number[] = []; n: number[] = []; m: number[] = []; i: number[] = [];
  card(at: V3, s: number, layer: number, mid: V3, shade: number, flat = 0) {
    const a = rnd() * 6.283, e = flat ? (rnd() - 0.5) * 0.9 : (rnd() - 0.5) * 2.4, u: V3 = [Math.cos(a), 0, -Math.sin(a)], v: V3 = flat ? [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)] : [Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)], k = this.p.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q: V3 = [at[0] + (u[0] * x + v[0] * y) * s, at[1] + (u[1] * x + v[1] * y) * s, at[2] + (u[2] * x + v[2] * y) * s]; this.p.push(...q); this.n.push(...norm(sub(q, mid))); this.m.push(layer, x * 0.5 + 0.5, y * 0.5 + 0.5, shade); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  blob(c: V3, rx: number, ry: number, rz: number, count: number, s: number, layer: number, flat = 0) {
    for (let k = 0; k < count; k++) { const y = 1 - (2 * (k + 0.5)) / count, a = k * 2.399, q = Math.sqrt(1 - y * y), d = 0.72 + rnd() * 0.32; this.card([c[0] + Math.cos(a) * q * rx * d, c[1] + y * ry * d, c[2] + Math.sin(a) * q * rz * d], s * (0.8 + rnd() * 0.4), layer, [c[0], c[1] - ry * 0.5, c[2]], 0.55 + 0.45 * (y * 0.5 + 0.5), flat); }
  }
  data() { const v = new VertexData(); v.positions = this.p; v.normals = this.n; v.tangents = this.m; v.indices = this.i; return v; }
}
export function treeModel(kind: number, simple: boolean): Tree {
  r = 97 + kind; const g = new Geo(simple ? 2 : 0), f = new Leaves(), bark: Look2 = { col: kind === 2 ? [0.5, 0.45, 0.38] : [0.45, 0.33, 0.24], mat: L.hair, tv: 3 }, k = simple ? 0.4 : 1, z = simple ? 1.5 : 1;
  if (kind === 0) { // pinheiro-manso
    g.tube([[0, -0.4, 0, 0.36, 0.36], [0.1, 2, 0, 0.24, 0.24], [0.3, 5, 0.1, 0.19, 0.19], [0.3, 6.6, 0.1, 0.12, 0.12]], 8, bark);
    if (!simple) for (let i = 0; i < 5; i++) { const a = i * 1.26; g.tube([[0.25, 4.7 + i * 0.12, 0.1, 0.1, 0.1], [0.25 + Math.cos(a) * 1.9, 6.3, 0.1 + Math.sin(a) * 1.9, 0.04, 0.04]], 5, bark); }
    f.blob([0.3, 7.1, 0.1], 3.2, 0.95, 3.1, 70 * k, 0.95 * z, LEAF.pine, 1); f.blob([0.3, 7, 0.1], 1.8, 0.7, 1.8, 24 * k, 1 * z, LEAF.pine, 1);
  } else if (kind === 1) { // cipreste
    g.tube([[0, -0.4, 0, 0.2, 0.2], [0, 1.6, 0, 0.13, 0.13]], 6, bark); const n = Math.round(80 * k);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 0.7 + t * 8.3, w = 0.78 * Math.sin(Math.min(1, t * 3 + 0.35) * 1.57) * Math.pow(1 - t, 0.55) + 0.04, a = i * 2.399; f.card([Math.cos(a) * w, y, Math.sin(a) * w], (0.55 - t * 0.2) * z, LEAF.cypress, [0, y - 0.4, 0], 0.6 + t * 0.4); }
  } else if (kind === 2) { // oliveira
    g.tube([[0, -0.3, 0, 0.42, 0.36], [0.1, 0.7, 0, 0.28, 0.24], [0.35, 1.6, 0.1, 0.18, 0.18], [0.7, 2.7, 0.2, 0.08, 0.08]], 8, bark); if (!simple) g.tube([[0.05, 0.9, 0, 0.18, 0.18], [-0.5, 2, -0.2, 0.12, 0.12], [-1, 2.9, -0.4, 0.05, 0.05]], 6, bark);
    f.blob([0.8, 3.2, 0.2], 1.5, 1.1, 1.5, 34 * k, 0.72 * z, LEAF.olive); f.blob([-0.9, 3.1, -0.4], 1.4, 1, 1.4, 32 * k, 0.72 * z, LEAF.olive);
  } else if (kind === 3) { // carvalho
    g.tube([[0, -0.4, 0, 0.5, 0.5], [0, 1.2, 0, 0.32, 0.32], [0.1, 3.4, 0, 0.24, 0.24], [0.2, 5.4, 0, 0.08, 0.08]], 8, bark);
    for (const [x, y, q, s, n] of [[0.2, 6.3, 0.1, 1.9, 40], [1.9, 5.1, 0.7, 1.7, 32], [-1.9, 5.3, -0.6, 1.8, 34], [0.3, 4.9, -1.9, 1.6, 28], [-0.4, 4.6, 1.9, 1.6, 28], [2.4, 3.9, -0.9, 1.1, 16], [-2.5, 3.9, 0.9, 1.15, 16]]) f.blob([x, y, q], s, s * 0.72, s, n * k, 0.82 * z, LEAF.oak);
  } else { g.tube([[0, -0.2, 0, 0.06, 0.06], [0, 0.5, 0, 0.03, 0.03]], 4, bark); f.blob([0, 0.55, 0], 0.9, 0.6, 0.9, 20 * k, 0.45 * z, LEAF.olive + (kind & 1)); } // arbusto
  return { trunk: g.data(), leaves: f.data() };
}
export function grassModel(layer: number): VertexData {
  const f = new Leaves(); r = 5; for (let k = 0; k < 3; k++) { const a = k * 1.047 + 0.3, c = Math.cos(a), s = Math.sin(a), b = f.p.length / 3, o = (k % 2 ? 1 : -1) * (k < 2 ? 0.16 : 0.34), h = layer === LEAF.reed ? 0.62 : 0.36; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { f.p.push(c * x * 0.72 - s * o, y * h, s * x * 0.72 + c * o); f.n.push(0, 1, 0); f.m.push(layer, x * 0.5 + 0.5, y, 0.5 + y * 0.5); } f.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return f.data();
}
