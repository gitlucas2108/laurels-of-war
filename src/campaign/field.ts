// Ponte entre o mapa e a batalha: põe os exércitos em campo e traduz o resultado de volta.
import { TYPES } from '../sim/sim';
import { CITIES } from './land';
import { NAME, byId, defenders, full, troopsOf, type Clash, type Outcome, type Troop, type World } from './world';

export interface Placed { type: string; side: 0 | 1; x: number; z: number; men: number }
export interface Battle { armies: Placed[]; village: boolean; foe: string; place: string }

// Leves à frente, infantaria pesada no centro, lanceiros na reserva, cavalaria nas alas e o general atrás.
export function deploy(list: Troop[], side: 0 | 1): Placed[] {
  const s = side ? 1 : -1, w = 46, out: Placed[] = [], put = (u: Troop, x: number, z: number) => out.push({ type: u.t, side, x, z: s * z, men: u.men });
  const row = (l: Troop[], z: number, gap = w) => { for (let i = 0; i < l.length; i += 6) { const q = l.slice(i, i + 6); q.forEach((u, k) => put(u, (k - (q.length - 1) / 2) * gap, z + (i / 6) * 26)); } };
  const pick = (f: (u: Troop) => boolean) => list.filter(f), kind = (u: Troop) => TYPES[u.t], horse = (u: Troop) => kind(u).mass > 2;
  const foot = pick(u => kind(u).kind === 'heavy').sort((a, b) => kind(a).morale - kind(b).morale), lines = Math.max(1, Math.ceil(foot.length / 5));
  row(pick(u => kind(u).kind === 'light'), 82, w * 1.4); for (let i = 0; i < lines; i++) row(foot.slice(Math.floor((i * foot.length) / lines), Math.floor(((i + 1) * foot.length) / lines)), 110 + i * 35);
  row(pick(u => kind(u).kind === 'spear'), 110 + lines * 35, w * 1.15);
  pick(u => horse(u) && !kind(u).general).forEach((u, i) => put(u, (i % 2 ? 1 : -1) * w * 3.4, 115 + (i >> 1) * 28)); pick(u => !!kind(u).general).forEach((u, i) => put(u, i * 40, 205));
  return out;
}
const CAPTAIN = { roma: 'consul', cartago: 'strategos', siracusa: 'strategos' } as const;
export function stage(w: World, c: Clash): Battle {
  const att = byId(w, c.army)!, def = troopsOf(defenders(w, c)), mine = att.owner === 'roma'; if (!def.some(u => TYPES[u.t].general)) def.push({ t: CAPTAIN[c.foe], men: 12 }); // a guarnição sem general luta sob um capitão
  const us = mine ? att.troops : def, them = mine ? def : att.troops;
  return { armies: [...deploy(us, 0), ...deploy(them, 1)], village: mine && c.city >= 0 && !!CITIES[c.city].village && them.length <= 7, foe: NAME[mine ? c.foe : att.owner], place: c.city >= 0 ? CITIES[c.city].name : 'campo aberto' };
}
// Quem venceu recolhe feridos e dispersos; quem perdeu salva menos da metade dos que escaparam.
export function outcome(w: World, c: Clash, units: { side: number; type: string; men: number; fled: number }[], winner: number): Outcome {
  const mine = byId(w, c.army)!.owner === 'roma', back = (list: Troop[], side: 0 | 1) => {
    const pool = units.filter(u => u.side === side), order = deploy(list, side), out = new Array(list.length).fill(0) as number[], free = list.map((_, i) => i);
    // As tropas entram em campo reordenadas: casa cada uma pelo tipo e pelo efetivo com que entrou.
    order.forEach((o, k) => { const at = free.findIndex(i => list[i].t === o.type && list[i].men === o.men); if (at < 0 || !pool[k]) return; const i = free.splice(at, 1)[0], u = pool[k], n = winner === side ? u.men + u.fled * 0.8 : (u.men + u.fled) * 0.45; out[i] = Math.min(full(list[i].t), Math.round(n)); });
    return out;
  };
  const A = byId(w, c.army)!.troops, D = troopsOf(defenders(w, c)), sa = mine ? 0 : 1, sd = mine ? 1 : 0, d = D.some(u => TYPES[u.t].general) ? D : [...D, { t: CAPTAIN[c.foe], men: 12 }];
  return { win: winner === sa, att: back(A, sa), def: back(d, sd).slice(0, D.length) };
}
