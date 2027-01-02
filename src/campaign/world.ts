// Regras da campanha, sem nada de tela: turnos, exércitos, cidades, dinheiro, batalhas e o jogo dos adversários.
import { TYPES, type Level } from '../sim/sim';
import { CITIES, CITY_AT, COST, apart, cellOf, pathTo, spread, type Side } from './land';

export interface Troop { t: string; men: number }
export interface Army { id: number; owner: Side; leader: string; troops: Troop[]; cell: number; mp: number; goal: number }
export interface Town { owner: Side; garrison: Troop[]; queue: string[]; unrest: number }
export interface Clash { army: number; cell: number; foe: Side; city: number; other: number }
export interface World {
  v: 1; level: Level; turn: number; seed: number; next: number; money: Record<Side, number>; towns: Town[]; armies: Army[]; used: string[];
  // Batalha à espera de decisão do jogador, fila de exércitos adversários e fim de campanha.
  clash: Clash | null; todo: number[]; busy: boolean; end: '' | 'vitoria' | 'derrota' | 'paz'; news: { text: string; cell: number }[];
}
export type Move = { army: number; path: number[] };

export const SIZE = 120, CAP = 16, MARCH = 28, LAST = 52;
export const full = (t: string) => Math.round(TYPES[t].men * SIZE);
export const NAME: Record<Side, string> = { roma: 'Roma', cartago: 'Cartago', siracusa: 'Siracusa' };
export const friends = (a: Side, b: Side) => a === b || (a !== 'roma' && b !== 'roma');
export const PRICE: Record<string, number> = { velites: 180, hastati: 300, principes: 390, triarii: 420, equites: 440, archers: 320, hoplites: 560, slingers: 240, iberians: 330, gauls: 300, libyans: 420, numidians: 400, heavycav: 480, moors: 320, consul: 500, strategos: 500 };
export const upkeep = (t: string) => Math.round(PRICE[t] * 0.16);
const BOSS: Record<Side, string> = { roma: 'consul', cartago: 'strategos', siracusa: 'strategos' };
const LEADERS: Record<Side, string[]> = {
  roma: ['Cláudio Nero', 'Fúlvio Flaco', 'Valério Levino', 'Lívio Salinator', 'Cornélio Cipião', 'Ápio Cláudio', 'Cornélio Cetego', 'Quíncio Crispino', 'Semprônio Tuditano', 'Licínio Crasso'],
  cartago: ['Maárbal', 'Cartalão', 'Bomílcar', 'Mutines', 'Hanão de Bomílcar', 'Asdrúbal', 'Magão', 'Bostar', 'Amílcar'], siracusa: ['Epicides', 'Aristão', 'Filodemo', 'Sosis'],
};
// O que cada cidade treina. Hoplitas são mercenários gregos: Roma só os contrata em cidade grega.
export function offers(w: World, i: number): string[] {
  const o = w.towns[i].owner, c = CITIES[i]; if (c.village) return o === 'roma' ? ['velites'] : ['gauls'];
  if (o === 'roma') return ['velites', 'hastati', 'principes', 'triarii', 'equites', ...(c.lon < 15.6 && c.lat < 38.5 ? ['archers'] : []), ...(c.greek ? ['hoplites'] : [])];
  return o === 'cartago' ? ['slingers', 'iberians', 'gauls', 'libyans', 'numidians', 'heavycav', 'moors'] : ['hoplites', 'archers', 'slingers', 'heavycav'];
}
export const slots = (i: number) => (CITIES[i].big ? 3 : 2);

const rnd = (w: World) => (w.seed = (w.seed * 16807) % 2147483647) / 2147483647;
const make = (list: string) => list.split(' ').flatMap(q => { const [t, n] = q.split('*'); return Array.from({ length: Number(n) || 1 }, () => ({ t, men: full(t) })); });
export const count = (l: Troop[]) => l.reduce((a, u) => a + u.men, 0);
export const cityAt = (cell: number) => CITY_AT.indexOf(cell);
export const armyAt = (w: World, cell: number, but = -1) => w.armies.find(a => a.cell === cell && a.id !== but);
export const byId = (w: World, id: number) => w.armies.find(a => a.id === id);
export const season = (w: World) => `${['Primavera', 'Verão', 'Outono', 'Inverno'][w.turn % 4]} de ${213 - ((w.turn / 4) | 0)} a.C.`;

export function create(level: Level, seed = (Math.random() * 2e9) | 1): World {
  const w: World = { v: 1, level, turn: 0, seed, next: 1, money: { roma: 3000, cartago: 3000, siracusa: 2000 }, towns: [], armies: [], used: [], clash: null, todo: [], busy: false, end: '', news: [] };
  const base: Record<Side, string> = { roma: 'hastati velites', cartago: 'iberians slingers', siracusa: 'hoplites slingers' };
  const strong: Record<string, string> = { Roma: 'hastati*3 principes*3 triarii*2 velites*2', Cápua: 'libyans*2 iberians*2 slingers heavycav', Siracusa: 'hoplites*4 archers*2 slingers', Agrigento: 'libyans iberians*2 slingers', Tarento: 'hastati*3 velites', Messana: 'hastati*2 velites' };
  CITIES.forEach(c => w.towns.push({ owner: c.owner, garrison: make(strong[c.name] ?? (c.village ? 'gauls slingers' : base[c.owner])), queue: [], unrest: 0 }));
  const put = (owner: Side, leader: string, lon: number, lat: number, list: string) => w.armies.push({ id: w.next++, owner, leader, troops: make(BOSS[owner] + ' ' + list), cell: cellOf(lon, lat), mp: MARCH, goal: -1 });
  put('roma', 'Fábio Máximo', 15.33, 41.5, 'velites*2 hastati*3 principes*3 triarii equites*2');
  put('roma', 'Semprônio Graco', 14.78, 41.13, 'velites*2 hastati*3 principes*2 triarii equites');
  put('roma', 'Cláudio Marcelo', 15.06, 37.5, 'velites*2 hastati*3 principes*3 triarii*2 archers equites');
  put('cartago', 'Aníbal', 16.05, 40.72, 'slingers*2 iberians*2 gauls*3 libyans*3 numidians heavycav*2');
  put('cartago', 'Hanão', 16.25, 39.3, 'slingers iberians*2 gauls*2 libyans numidians heavycav');
  put('cartago', 'Himilcão', 13.59, 37.32, 'slingers moors iberians*3 gauls libyans*2 numidians heavycav');
  put('siracusa', 'Hipócrates', 15.25, 37.08, 'hoplites*3 archers slingers heavycav');
  return w;
}

export const income = (w: World, s: Side) => {
  let v = s === 'cartago' ? 1300 : s === 'siracusa' ? 250 : 0; CITIES.forEach((c, i) => { if (w.towns[i].owner === s) v += c.rent * (w.towns[i].unrest ? 0.4 : 1); });
  return Math.round(v * (s === 'roma' ? 1 : [0.72, 0.88, 1.1][w.level]));
};
export const wages = (w: World, s: Side) => [...w.armies.filter(a => a.owner === s).flatMap(a => a.troops), ...w.towns.filter(t => t.owner === s).flatMap(t => t.garrison)].reduce((a, u) => a + upkeep(u.t), 0);

// ---------- Movimento ----------
// Exércitos e cidades hostis barram o caminho; os próprios e os aliados, não.
export function reach(w: World, a: Army, max = a.mp) {
  const hostile = new Set<number>(); for (const b of w.armies) if (!friends(a.owner, b.owner)) hostile.add(b.cell); w.towns.forEach((t, i) => { if (!friends(a.owner, t.owner)) hostile.add(CITY_AT[i]); });
  return spread([a.cell], max, c => hostile.has(c), p => friends(a.owner, w.towns[p].owner));
}
export function foeAt(w: World, side: Side, cell: number): Clash | null {
  const b = armyAt(w, cell), i = cityAt(cell); if (b && !friends(side, b.owner)) return { army: 0, cell, foe: b.owner, city: i >= 0 && !friends(side, w.towns[i].owner) ? i : -1, other: b.id };
  return i >= 0 && !friends(side, w.towns[i].owner) ? { army: 0, cell, foe: w.towns[i].owner, city: i, other: -1 } : null;
}
// Pode terminar a marcha aqui? Duas tropas não dividem a mesma célula.
const vacant = (w: World, a: Army, c: number) => !armyAt(w, c, a.id) && !(cityAt(c) >= 0 && w.towns[cityAt(c)].owner !== a.owner);

export function order(w: World, a: Army, to: number, attack = true): Move | null {
  if (to === a.cell || !COST[to]) return null; const foe = foeAt(w, a.owner, to), mate = armyAt(w, to, a.id), r = reach(w, a, Infinity), path = pathTo(r, to); if (path.length < 2) return null;
  a.goal = to; let k = 0; while (k + 1 < path.length && r.cost[path[k + 1]] <= a.mp + 1e-6) k++;
  const arrived = k === path.length - 1;
  if (arrived && foe) { // encosta e, se for ordem direta, ataca
    let q = k - 1; while (q > 0 && !vacant(w, a, path[q])) q--; const from = a.cell; a.cell = path[q]; a.goal = -1;
    if (attack) { a.mp = 0; if (!defenders(w, { ...foe, army: a.id }).length && foe.other < 0) take(w, a, foe.city); else w.clash = { ...foe, army: a.id }; } else a.mp -= r.cost[path[q]];
    return { army: a.id, path: from === a.cell ? path.slice(0, 1) : path.slice(0, q + 1) };
  }
  if (arrived && mate && mate.owner === a.owner) { a.mp -= r.cost[to]; a.goal = -1; join(w, a, mate); if (byId(w, a.id)) { let q = k - 1; while (q > 0 && !vacant(w, a, path[q])) q--; a.cell = path[q]; k = q; } return { army: a.id, path: path.slice(0, k + 1) }; }
  while (k > 0 && !vacant(w, a, path[k])) k--; a.mp -= r.cost[path[k]]; a.cell = path[k]; if (a.cell === to || arrived) a.goal = -1;
  return { army: a.id, path: path.slice(0, k + 1) };
}
// Junta tropas até o limite. Se tudo couber, sobra um só comandante.
export function join(w: World, from: Army, to: Army) {
  const rest = from.troops.slice(1); while (rest.length && to.troops.length < CAP) to.troops.push(rest.shift()!); from.troops = [from.troops[0], ...rest]; to.mp = Math.min(to.mp, from.mp);
  if (!rest.length) w.armies = w.armies.filter(q => q !== from);
}
export const homeOf = (w: World, a: Army) => { const i = cityAt(a.cell); return i >= 0 && w.towns[i].owner === a.owner ? i : -1; };
export function toGarrison(w: World, a: Army, k: number) { const i = homeOf(w, a); if (i < 0 || !k || w.towns[i].garrison.length >= CAP) return; w.towns[i].garrison.push(...a.troops.splice(k, 1)); }
export function toArmy(w: World, a: Army, k: number) { const i = homeOf(w, a); if (i < 0 || a.troops.length >= CAP) return; a.troops.push(...w.towns[i].garrison.splice(k, 1)); }
export function recruit(w: World, i: number, t: string) { const c = w.towns[i]; if (w.money[c.owner] < PRICE[t] || c.queue.length >= slots(i) || !offers(w, i).includes(t)) return false; w.money[c.owner] -= PRICE[t]; c.queue.push(t); return true; }
export function cancel(w: World, i: number, k: number) { const c = w.towns[i], t = c.queue.splice(k, 1)[0]; if (t) w.money[c.owner] += PRICE[t]; }
function leaderFor(w: World, s: Side) { const n = LEADERS[s].find(q => !w.used.includes(q)) ?? 'Novo comandante'; w.used.push(n); return n; }
export function muster(w: World, i: number) {
  const c = w.towns[i], boss = BOSS[c.owner]; if (w.money[c.owner] < PRICE[boss] || armyAt(w, CITY_AT[i])) return null; w.money[c.owner] -= PRICE[boss];
  const a: Army = { id: w.next++, owner: c.owner, leader: leaderFor(w, c.owner), troops: [{ t: boss, men: full(boss) }], cell: CITY_AT[i], mp: 0, goal: -1 }; w.armies.push(a); return a;
}

// ---------- Batalha ----------
export interface Post { list: Troop[]; k: number }
// Quem defende: o exército e, na cidade, também a guarnição, até o limite de tropas em campo.
export function defenders(w: World, c: Clash): Post[] {
  const a = c.other >= 0 ? byId(w, c.other) : undefined, out: Post[] = []; if (a) a.troops.forEach((_, k) => out.push({ list: a.troops, k }));
  if (c.city >= 0 && w.towns[c.city].owner === c.foe) w.towns[c.city].garrison.forEach((_, k) => out.push({ list: w.towns[c.city].garrison, k })); return out.slice(0, CAP);
}
export const troopsOf = (p: Post[]) => p.map(q => ({ ...q.list[q.k] }));
const worth = (t: string) => { const d = TYPES[t]; return (d.attack + d.skill + d.armour + d.shield * 0.7 + d.charge * 0.45 + (d.ammo > 5 ? 9 : d.ammo * 1.5)) * (0.45 + d.morale / 110) * (d.mass > 2 ? 1.5 : 1); };
export const power = (l: Troop[]) => l.reduce((a, u) => a + u.men * worth(u.t), 0);
// Vantagem do atacante; acima de 1, ele é favorito. O defensor conhece o terreno.
export function odds(w: World, c: Clash) { const a = byId(w, c.army)!, hard = [0.87, 0.92, 1][w.level], k = (s: Side) => (s === 'roma' ? 1 : hard); return (power(a.troops) * k(a.owner)) / Math.max(1, power(troopsOf(defenders(w, c))) * k(c.foe) * (c.city < 0 ? 1.05 : CITIES[c.city].village ? 1.1 : 1.2)); }
export const chance = (r: number) => 1 / (1 + Math.pow(r, -5));

export function auto(w: World, c: Clash) {
  const r = odds(w, c), win = rnd(w) < chance(r), adv = Math.max(0.7, win ? r : 1 / r), keep = 1 - Math.min(0.55, 0.4 * Math.pow(adv, -1.4)), lost = Math.max(0.08, 0.42 - 0.12 * adv);
  const cut = (l: Troop[], k: number) => l.map(u => Math.max(0, Math.round(u.men * Math.min(1, k * (0.8 + rnd(w) * 0.4)))));
  return { win, att: cut(byId(w, c.army)!.troops, win ? keep : lost), def: cut(troopsOf(defenders(w, c)), win ? lost : keep) };
}
export interface Outcome { win: boolean; att: number[]; def: number[] }
export function settle(w: World, res: Outcome) {
  const c = w.clash!, a = byId(w, c.army)!, d = c.other >= 0 ? byId(w, c.other) : undefined, posts = defenders(w, c), before = [count(a.troops), count(troopsOf(posts))]; w.clash = null;
  posts.forEach((p, k) => (p.list[p.k].men = res.def[k] ?? 0)); a.troops.forEach((u, k) => (u.men = res.att[k] ?? 0));
  const place = c.city >= 0 ? CITIES[c.city].name : 'campo aberto', after = [count(a.troops), count(troopsOf(posts))];
  w.news.push({ text: `${res.win ? NAME[a.owner] : NAME[c.foe]} venceu em ${place}. Baixas: ${NAME[a.owner]} ${before[0] - after[0]}, ${NAME[c.foe]} ${before[1] - after[1]}.`, cell: c.cell });
  if (c.city >= 0) w.towns[c.city].garrison = w.towns[c.city].garrison.filter(u => u.men >= full(u.t) * 0.1);
  for (const q of [a, d]) if (q) tidy(w, q, q === a ? res.win : !res.win);
  a.mp = 0;
  if (res.win) { if (d && byId(w, d.id)) flee(w, d, a.cell); if (c.city >= 0) take(w, a, c.city); else if (!armyAt(w, c.cell)) a.cell = c.cell; } else if (byId(w, a.id)) flee(w, a, c.cell);
  check(w);
}
// Fecha as fileiras: some quem ficou com menos de um décimo; sem general, outro assume.
function tidy(w: World, a: Army, won: boolean) {
  const boss = BOSS[a.owner], g = a.troops[0], rest = a.troops.slice(1).filter(u => u.men >= full(u.t) * 0.1);
  if (!rest.length && (!won || g.men < 4)) { w.armies = w.armies.filter(q => q !== a); w.news.push({ text: `O exército de ${a.leader} foi destruído.`, cell: a.cell }); return; }
  if (g.men < 4) { w.news.push({ text: `${a.leader} caiu em combate.`, cell: a.cell }); a.leader = leaderFor(w, a.owner); g.men = Math.round(full(boss) * 0.4); } a.troops = [g, ...rest];
}
function flee(w: World, a: Army, away: number) {
  a.mp = 0; a.goal = -1; const r = reach(w, a, Infinity); let to = -1, best = Infinity;
  w.towns.forEach((t, i) => { const c = CITY_AT[i]; if (t.owner === a.owner && c !== away && r.cost[c] < best) { best = r.cost[c]; to = c; } });
  if (to >= 0) { const p = pathTo(r, to); let k = p.length - 1; while (k > 0 && (r.cost[p[k]] > 12 || !vacant(w, a, p[k]))) k--; if (k > 0) { a.cell = p[k]; return; } if (a.cell !== away) return; }
  w.armies = w.armies.filter(q => q !== a); w.news.push({ text: `Sem ter para onde recuar, o exército de ${a.leader} se rendeu.`, cell: a.cell });
}
function take(w: World, a: Army, i: number) {
  const t = w.towns[i], old = t.owner, loot = Math.round(CITIES[i].rent * 1.5); t.owner = a.owner; t.garrison = []; t.queue = []; t.unrest = 3; w.money[a.owner] += loot; if (!armyAt(w, CITY_AT[i], a.id)) a.cell = CITY_AT[i];
  w.news.push({ text: `${CITIES[i].name} passou de ${NAME[old]} para ${NAME[a.owner]}. Saque: ${loot} moedas.`, cell: CITY_AT[i] }); check(w);
}
function check(w: World) { if (w.end) return; if (w.towns[0].owner !== 'roma') w.end = 'derrota'; else if (w.towns.every(t => t.owner === 'roma')) w.end = 'vitoria'; }

// ---------- Turno ----------
const FOES: Side[] = ['cartago', 'siracusa'];
function harvest(w: World, s: Side) {
  w.money[s] += income(w, s) - wages(w, s);
  w.towns.forEach((t, i) => { if (t.owner !== s) return; if (t.unrest) t.unrest--; for (const q of t.queue) if (t.garrison.length < CAP) t.garrison.push({ t: q, men: full(q) }); t.queue = []; heal(t.garrison, 0.1); const a = armyAt(w, CITY_AT[i]); if (a?.owner === s) heal(a.troops, 0.1); });
  // Sem dinheiro, os homens vão embora aos poucos.
  if (w.money[s] < 0) { for (const a of w.armies) if (a.owner === s) a.troops.forEach(u => (u.men = Math.max(1, Math.round(u.men * 0.93)))); w.money[s] = 0; if (s === 'roma') w.news.push({ text: 'O tesouro está vazio: sem soldo, parte dos homens deserta.', cell: -1 }); }
  for (const a of w.armies) if (a.owner === s) a.mp = MARCH;
}
const heal = (l: Troop[], k: number) => l.forEach(u => (u.men = Math.min(full(u.t), Math.round(u.men + full(u.t) * k))));
export function endTurn(w: World) { if (w.busy || w.clash || w.end) return; w.news = []; w.busy = true; for (const s of FOES) { harvest(w, s); spend(w, s); } w.todo = w.armies.filter(a => a.owner !== 'roma').map(a => a.id); }
// Um passo do turno adversário. Devolve a marcha para a tela animar; para quando há batalha a decidir.
export function advance(w: World): Move | null {
  while (w.busy && !w.clash && !w.end) {
    const id = w.todo.shift(); if (id === undefined) { w.busy = false; w.turn++; harvest(w, 'roma'); if (w.turn >= LAST && !w.end) w.end = 'paz'; return null; }
    const a = byId(w, id); if (!a) continue; const m = think(w, a);
    if (w.clash) { const c: Clash = w.clash; if (c.foe !== 'roma' && byId(w, c.army)!.owner !== 'roma') settle(w, auto(w, c)); }
    if (m && m.path.length > 1) return m;
  }
  return null;
}
// O jogador atacado em campo pode recuar uma vez, se tiver para onde.
export const canFlee = (w: World, c: Clash) => c.foe === 'roma' && c.city < 0 && c.other >= 0 && byId(w, c.other)!.mp >= 0;
export function withdraw(w: World) { const c = w.clash!; w.clash = null; const d = byId(w, c.other)!, l = d.leader; flee(w, d, c.cell); if (byId(w, d.id)) { d.mp = -1; w.news.push({ text: `${l} recuou sem lutar.`, cell: d.cell }); } }

const garrisonGoal = (w: World, i: number, s: Side) => { const near = w.armies.some(a => !friends(a.owner, s) && apart(a.cell, CITY_AT[i]) < 22); return (i === 0 ? 9 : CITIES[i].big ? 4 : 2) + (near ? 2 : 0); };
function spend(w: World, s: Side) {
  const mine = w.towns.map((t, i) => ({ t, i })).filter(q => q.t.owner === s), army = (i: number) => w.armies.find(a => a.owner === s && a.cell === CITY_AT[i] && a.troops.length < CAP);
  // Tropas prontas entram no exército que está na cidade.
  for (const { t, i } of mine) { const a = army(i); if (a) while (t.garrison.length > garrisonGoal(w, i, s) && a.troops.length < CAP) a.troops.push(t.garrison.pop()!); }
  mine.sort((a, b) => (army(b.i) ? 1 : 0) - (army(a.i) ? 1 : 0) || Number(!!CITIES[b.i].big) - Number(!!CITIES[a.i].big));
  const net = () => income(w, s) - wages(w, s) - mine.reduce((v, q) => v + q.t.queue.reduce((x, u) => x + upkeep(u), 0), 0);
  for (const { t, i } of mine) {
    if (CITIES[i].big && !armyAt(w, CITY_AT[i]) && t.garrison.length > garrisonGoal(w, i, s) + 4 && w.money[s] > 1200 && w.armies.filter(a => a.owner === s).length < 5) { const a = muster(w, i); if (a) while (t.garrison.length > garrisonGoal(w, i, s)) a.troops.push(t.garrison.pop()!); }
    const want = () => t.garrison.length + t.queue.length < garrisonGoal(w, i, s) + (army(i) ? CAP - army(i)!.troops.length : CITIES[i].big ? 6 : 0);
    while (want() && (net() > 60 || w.money[s] > 5000) && w.money[s] > 700) { const o = offers(w, i); if (!recruit(w, i, o[Math.floor(rnd(w) * o.length)])) break; }
  }
}
// Escolhe o alvo com melhor retorno; sem vantagem, cobre a cidade ameaçada ou volta para recompor.
export function think(w: World, a: Army): Move | null {
  const r = reach(w, a, Infinity), mine = power(a.troops), size = count(a.troops) / a.troops.reduce((v, u) => v + full(u.t), 0); let best: number = -1, top = 0;
  const weigh = (cell: number, worth: number) => {
    const d = r.cost[cell]; if (d === Infinity) return; const foe = foeAt(w, a.owner, cell); if (!foe) return; const k = odds(w, { ...foe, army: a.id }), bold = a.leader === 'Aníbal' ? 1.1 : 1.25;
    if (k < bold) return; const v = (worth * Math.min(2, k)) / (12 + d + (d > a.mp ? 14 : 0)); if (v > top) { top = v; best = cell; }
  };
  w.towns.forEach((t, i) => { if (!friends(a.owner, t.owner)) weigh(CITY_AT[i], CITIES[i].rent + 150 + (i === 0 ? -400 : 0)); });
  for (const b of w.armies) if (!friends(a.owner, b.owner)) weigh(b.cell, 260 + 420 * Math.min(1, power(b.troops) / mine));
  let home = -1, hd = Infinity, risk = -1, rd = 45;
  w.towns.forEach((t, i) => {
    if (t.owner !== a.owner) return; const c = CITY_AT[i], d = r.cost[c], taken = armyAt(w, c, a.id); if (d < hd && !taken) { hd = d; home = c; }
    if (d < rd && !taken && w.armies.some(b => !friends(b.owner, a.owner) && apart(b.cell, c) < 14 && power(b.troops) > power(t.garrison))) { rd = d; risk = c; }
  });
  const weak = size < 0.6 || a.troops.length < 7;
  if (best >= 0 && !(weak && r.cost[best] > a.mp)) return order(w, a, best);
  if (risk >= 0 && risk !== a.cell) return order(w, a, risk); if (home >= 0 && home !== a.cell && homeOf(w, a) < 0) return order(w, a, home);
  return null;
}
export const seen = (w: World, cell: number) => w.armies.some(a => a.owner === 'roma' && apart(a.cell, cell) < 17) || w.towns.some((t, i) => t.owner === 'roma' && apart(CITY_AT[i], cell) < 13);
// Ao abrir o turno, as marchas longas continuam sozinhas, mas param diante do inimigo.
export function resume(w: World): Move[] { const out: Move[] = []; for (const a of w.armies.filter(q => q.owner === 'roma' && q.goal >= 0)) { if (w.armies.some(b => b.owner !== 'roma' && apart(a.cell, b.cell) < 5)) { a.goal = -1; continue; } const m = order(w, a, a.goal, false); if (m) out.push(m); } return out; }
export { spend, harvest };
