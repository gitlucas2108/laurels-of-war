// Terreno fictício e determinístico, usado pela simulação e pela imagem.
export const HALF_X = 450;
export const HALF_Z = 350;

export interface Zone { x: number; z: number; r: number }
export const FORESTS: Zone[] = [
  { x: -300, z: 60, r: 72 }, { x: -355, z: -30, r: 50 },
  { x: 285, z: -110, r: 58 }, { x: 330, z: 150, r: 66 },
];
// Aldeia fictícia da batalha de assalto: a praça e os cercados com cabanas ao redor.
export const PLAZA: Zone = { x: 0, z: 150, r: 24 };
export const YARDS: Zone[] = [
  { x: -46, z: 112, r: 18 }, { x: 47, z: 113, r: 18 }, { x: -60, z: 162, r: 17 },
  { x: 61, z: 160, r: 17 }, { x: -25, z: 204, r: 15 }, { x: 29, z: 206, r: 15 },
];
// Tira um ponto de dentro dos cercados, com uma folga.
export function clearOf(x: number, z: number, gap = 0): { x: number; z: number } {
  for (const y of YARDS) { const dx = x - y.x, dz = z - y.z, d = Math.hypot(dx, dz); if (d < y.r + gap) { const k = (y.r + gap) / (d || 1); return { x: y.x + (d ? dx : 1) * k, z: y.z + dz * k }; } }
  return { x, z };
}
export const MUD: Zone[] = [{ x: 60, z: 25, r: 46 }, { x: 120, z: 5, r: 34 }];

function hash(x: number, z: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
export function noise(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z);
  const fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const bump = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

function rawHeight(x: number, z: number): number {
  let h = noise(x / 130 + 7, z / 130 + 3) * 7 + noise(x / 45, z / 45) * 1.6;
  h += 20 * bump(x, z, -170, 40, 95, 70);
  h += 15 * bump(x, z, 210, 120, 110, 80);
  h -= 3.5 * bump(x, z, 80, 15, 80, 45);
  const edge = Math.max(0, Math.hypot(x / 1.25, z) - 420);
  return h + Math.min(85, edge * 0.16) * (0.5 + noise(x / 90, z / 90));
}

// Tabela com interpolação: a consulta fica barata para milhares de soldados.
const STEP = 5, GX = 221, GZ = 181, OX = -550, OZ = -450;
const table = new Float32Array(GX * GZ);
for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) table[j * GX + i] = rawHeight(OX + i * STEP, OZ + j * STEP);

export function height(x: number, z: number): number {
  const gx = (x - OX) / STEP, gz = (z - OZ) / STEP;
  if (gx < 0 || gz < 0 || gx >= GX - 1 || gz >= GZ - 1) return rawHeight(x, z);
  const i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * GX + i;
  const a = table[k], b = table[k + 1], c = table[k + GX], d = table[k + GX + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const inZone = (zs: Zone[], x: number, z: number) => {
  for (const f of zs) if ((x - f.x) ** 2 + (z - f.z) ** 2 < f.r * f.r) return true;
  return false;
};
export const inForest = (x: number, z: number) => inZone(FORESTS, x, z);
export const inMud = (x: number, z: number) => inZone(MUD, x, z);
