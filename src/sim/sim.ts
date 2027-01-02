import raw from '../data/units.json';
import { clearOf, HALF_X, HALF_Z, height, inForest, inMud, PLAZA, YARDS } from './terrain';

export type Formation = 'linha' | 'cerrada' | 'aberta' | 'lancas' | 'cunha' | 'tartaruga' | 'circulo';
export interface UnitType {
  name: string; kind: 'light' | 'heavy' | 'spear' | 'cavalry' | 'horse_archer'; model: string; leader: string; general?: boolean; cry?: boolean; flame?: boolean;
  men: number; attack: number; skill: number; armour: number; shield: number; damage: number; charge: number;
  morale: number; discipline: number; mass: number; walk: number; run: number;
  range: number; ammo: number; missile: number; formations: string[]; note: string;
}
export const TYPES = raw as unknown as Record<string, UnitType>;
export const enum S { Idle, Walk, Run, Fight, Dead, Throw, Brace, Gone, Cheer, Down, Block, Shell }
export const DT = 0.05;
// Segundos entre rajadas: pilos, dardos e flechas, flechas acesas.
const VOLLEY = { short: 3.4, long: 7.2, flame: 8.2 };
export const STRIDE = 6;

export type Order =
  | { t: 'hold' }
  | { t: 'move'; x: number; z: number; h: number; files?: number; run: boolean }
  | { t: 'attack'; target: number; run: boolean }
  | { t: 'back'; x: number; z: number; then?: 'turn' }
  | { t: 'feign'; x: number; z: number; h: number };
export type Command =
  | { c: 'order'; units: number[]; order: Order }
  | { c: 'formation'; units: number[]; f: Formation }
  | { c: 'skirmish'; units: number[]; on: boolean }
  | { c: 'guard'; units: number[]; on: boolean }
  | { c: 'shields'; units: number[]; on: boolean }
  | { c: 'fire'; units: number[]; on: boolean }
  | { c: 'flame'; units: number[]; on: boolean }
  | { c: 'cry'; units: number[] }
  | { c: 'rally'; units: number[] }
  | { c: 'run'; units: number[]; on: boolean }
  | { c: 'giveGround'; units: number[] }
  | { c: 'feign'; units: number[] }
  | { c: 'relieve'; units: number[] };

export interface Unit {
  id: number; side: 0 | 1; type: string; def: UnitType; members: number[]; initial: number; lead: number; // lead: homem que comanda a tropa
  x: number; z: number; h: number; files: number; formation: Formation;
  order: Order; pending: { at: number; order: Order; user?: boolean }[];
  // Ordem do jogador: alvo exigido, último contato com ele, fase de largar o combate e ordem a retomar.
  focus: number; contactT: number; breakT: number; ownT: number; own: boolean; chase: boolean; resume: Order | null;
  morale: number; fatigue: number; cohesion: number; ammo: number; skirmish: boolean;
  engaged: number; routing: boolean; routs: number; gone: boolean; hidden: boolean;
  cx: number; cz: number; recentLoss: number; flankHits: number; kills: number;
  chargeT: number; lastEnemy: number; moving: boolean; fled: number; volley: number; role: number;
  shields: boolean; guard: boolean; fire: boolean; cryT: number; cryCd: number; cheer: number; shelled: number; wavering: boolean; rash: number; armed: number; shotAt: number; flame: boolean; nextT: number; looseT: number; // rajada: quando vem a próxima e até quando dura a atual
  running: boolean; rallyT: number; rallyCd: number; loose: number; shockT: number; goT: number; routT: number; fleeA: number; why: string; // why: o que mais pesa na moral agora
}
export interface Shot { x: number; z: number; tx: number; tz: number; t: number; dur: number; target: number; from: number; dmg: number; stone: boolean; flame?: boolean; bow?: boolean }
export interface Setup { scale: number; seed: number; instant: boolean; player: 0 | 1; scene?: 'campo' | 'aldeia'; level?: Level; mercs?: boolean }
// Dificuldade: muda só o exército do computador. No nível 2 ele luta em plenas condições.
export type Level = 0 | 1 | 2;
export const LEVELS = [
  { men: 0.87, morale: -7, skill: -1.5, armour: -1, charge: 0.85 },
  { men: 0.92, morale: -5, skill: -0.5, armour: -0.5, charge: 0.92 },
  { men: 1, morale: 0, skill: 0, armour: 0, charge: 1 },
];
// Segundos com a praça tomada, sem defensores, para vencer.
export const HOLD = 180;

// Exaustão: até 40 quase não pesa; no limite, tira 40% do ataque e da defesa.
const tired = (f: number) => (f < 40 ? f * 0.002 : 0.08 + ((f - 40) / 60) * 0.32);
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
// Quanto do dano chega ao soldado: menor deixa o combate mais longo.
export const TOUGH = { melee: 0.6, impact: 0.5, missile: 0.75 };
const WALL = new Set<Formation>(['linha', 'cerrada', 'lancas']);
export const walls = (d: UnitType) => (d.kind === 'heavy' || d.kind === 'spear') && d.shield >= 7;
export const FLAME = { damage: 1.4, hit: 2.9, near: 0.7 };
const CELL = 5, GW = 220, GH = 180;
const SPACING: Record<Formation, [number, number]> = {
  linha: [1.25, 1.5], cerrada: [0.95, 1.1], aberta: [2.6, 2.6], lancas: [0.95, 1.15], cunha: [1.5, 1.6], tartaruga: [0.82, 0.86], circulo: [1.9, 1.9],
};

export class Sim {
  units: Unit[] = [];
  n = 0;
  px: Float32Array; pz: Float32Array; hd: Float32Array; hp: Float32Array; st: Uint8Array; stT: Float32Array;
  ph: Float32Array; cd: Float32Array; sp: Float32Array; un: Uint16Array; tg: Int32Array;
  am: Float32Array; rel: Float32Array; // projéteis de cada soldado e a hora de soltar o próximo
  kx: Float32Array; kz: Float32Array;
  head = new Int32Array(GW * GH); next: Int32Array;
  shots: Shot[] = []; newShots: Shot[] = [];
  time = 0; tick = 0; started = false; over: null | { winner: number } = null;
  events: { t: string; side: number; unit: number }[] = [];
  // Tempo de domínio da praça pelo atacante e se os defensores ainda a seguram.
  hold = 0; held = true; pursue = false; readonly village: boolean;
  private s: number;
  private ta: Float32Array; private tb: Float32Array; private tc: Float32Array;

  constructor(public setup: Setup, armies?: { type: string; side: 0 | 1; x: number; z: number; files?: number; men?: number }[]) {
    this.s = setup.seed || 1;
    this.village = setup.scene === 'aldeia';
    const list = armies ?? (this.village ? Sim.villageArmies(setup.scale) : Sim.defaultArmies(setup.scale, setup.mercs));
    const cap = list.reduce((a, u) => a + ((u as { men?: number }).men ?? Math.round(TYPES[u.type].men * setup.scale)), 0);
    this.px = new Float32Array(cap); this.pz = new Float32Array(cap); this.hd = new Float32Array(cap);
    this.hp = new Float32Array(cap); this.st = new Uint8Array(cap); this.stT = new Float32Array(cap);
    this.ph = new Float32Array(cap); this.cd = new Float32Array(cap); this.sp = new Float32Array(cap);
    this.am = new Float32Array(cap); this.rel = new Float32Array(cap).fill(Infinity); this.un = new Uint16Array(cap); this.tg = new Int32Array(cap).fill(-1); this.next = new Int32Array(cap);
    this.kx = new Float32Array(cap); this.kz = new Float32Array(cap);
    // Traços de cada homem: passo, ritmo e tempo de reação próprios, fixos durante a batalha.
    const mix = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    this.ta = Float32Array.from({ length: cap }, (_, i) => mix(i, 1)); this.tb = Float32Array.from({ length: cap }, (_, i) => mix(i, 2)); this.tc = Float32Array.from({ length: cap }, (_, i) => mix(i, 3));
    for (const a of list) this.add(a.type, a.side, a.x, a.z, a.files, (a as { men?: number }).men);
    this.stats();
  }

  // Assalto a uma aldeia lígure: força pequena, boa para aprender a combinar as tropas.
  static villageArmies(scale: number): { type: string; side: 0 | 1; x: number; z: number; files?: number }[] {
    const f = Math.round(Math.sqrt(scale * 4.2)), w = f * 0.625 + 2, p = PLAZA;
    return [
      { type: 'velites', side: 0, x: 0, z: -72 }, { type: 'hastati', side: 0, x: -w, z: -98, files: f }, { type: 'hastati', side: 0, x: w, z: -98, files: f }, { type: 'consul', side: 0, x: 0, z: -128 },
      { type: 'ligcamp', side: 1, x: p.x, z: p.z - 14, files: Math.round(f * 1.2) }, { type: 'ligwar', side: 1, x: p.x, z: p.z + 6, files: Math.round(f * 1.1) }, { type: 'ligchefe', side: 1, x: p.x, z: p.z + 24 },
    ];
  }
  static defaultArmies(scale: number, mercs = false) {
    const out: { type: string; side: 0 | 1; x: number; z: number; files?: number }[] = [];
    // A largura das unidades cresce com a raiz da escala; o espaçamento acompanha.
    const w = Math.max(38, Math.sqrt(scale * 3) * 1.25 + 9);
    const row = (types: string[], side: 0 | 1, z: number, step = w) =>
      types.forEach((type, i) => out.push({ type, side, x: (i - (types.length - 1) / 2) * step, z }));
    row(['velites', 'velites'], 0, -118, w * 2.5);
    row(['hastati', 'hastati', 'hastati', 'hastati'], 0, -145);
    row(['principes', 'principes', 'principes', 'principes'], 0, -180);
    out.push({ type: 'archers', side: 0, x: 0, z: -122 }, { type: 'moors', side: 1, x: 0, z: 122 });
    row(['triarii', mercs ? 'hoplites' : 'triarii'], 0, -215, w * 1.5);
    row(['equites', 'equites'], 0, -150, w * 5.6);
    out.push({ type: 'consul', side: 0, x: 0, z: -240 });
    row(['slingers', 'slingers'], 1, 118, w * 2.5);
    row(['iberians', 'gauls', 'gauls', 'gauls', 'iberians'], 1, 145);
    row(['libyans', 'libyans', 'libyans', 'libyans'], 1, 182, w * 1.15);
    out.push({ type: 'heavycav', side: 1, x: w * 3.1, z: 150 }, { type: 'numidians', side: 1, x: -w * 3.1, z: 150 });
    out.push({ type: 'heavycav', side: 1, x: w * 3.1, z: 178 });
    out.push({ type: 'strategos', side: 1, x: 0, z: 235 });
    // Aproxima os exércitos: o primeiro contato vem em menos de um minuto.
    for (const u of out) u.z -= Math.sign(u.z) * 35;
    return out;
  }

  rnd() { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  // `count` fixa o efetivo: na campanha, a tropa entra em campo com os homens que tem no mapa.
  add(type: string, side: 0 | 1, x: number, z: number, files?: number, count?: number) {
    const e = LEVELS[side === this.setup.player ? 2 : this.setup.level ?? 2], base = TYPES[type], men = count ?? Math.round(base.men * this.setup.scale * e.men);
    const def: UnitType = { ...base, morale: base.morale + e.morale, skill: base.skill + e.skill, armour: Math.max(0, base.armour + e.armour), charge: base.charge * e.charge };
    const f = def.formations[0] as Formation;
    const u: Unit = {
      id: this.units.length, side, type, def, members: [], initial: men, lead: -1, x, z, h: side ? Math.PI : 0,
      files: files ?? Math.max(4, Math.round(Math.sqrt(men * (this.mounted(def) ? 3 : 3.4)))), formation: f,
      order: { t: 'hold' }, pending: [], morale: def.morale, fatigue: 0, cohesion: 1, ammo: def.ammo,
      skirmish: (def.kind === 'light' && def.range < 90) || def.kind === 'horse_archer', engaged: 0, routing: false, routs: 0, gone: false, hidden: false,
      cx: x, cz: z, recentLoss: 0, flankHits: 0, kills: 0, chargeT: 0, lastEnemy: -1, moving: false, fled: 0, volley: 0, role: 0,
      shields: false, guard: false, fire: true, cryT: 0, cryCd: 0, cheer: 0, shelled: 0, wavering: false, rash: 0, armed: def.ammo > 0 ? 1 : 0, shotAt: -1, nextT: 0, looseT: -1, focus: -1, contactT: -99, breakT: 0, ownT: -99, own: false, chase: false, resume: null, flame: false, running: false, rallyT: 0, rallyCd: 0, loose: 0.28, shockT: 0, goT: -99, routT: -1, fleeA: 0, why: '',
    };
    this.units.push(u);
    const o = [0, 0];
    for (let i = 0; i < men; i++) {
      const id = this.n++;
      u.members.push(id); this.un[id] = u.id; this.hp[id] = 100; this.am[id] = def.ammo;
      this.slot(u, i, o);
      this.px[id] = o[0]; this.pz[id] = o[1]; this.settle(u, id); this.ph[id] = this.rnd() * 6; this.cd[id] = this.rnd() * 2;
    }
    const k = this.post(u); u.lead = u.members[k]; this.slot(u, k, o); this.px[u.lead] = o[0]; this.pz[u.lead] = o[1];
  }
  // Posto do líder: centro da primeira fila, ou a ponta da cunha.
  private post(u: Unit) { return u.formation === 'cunha' ? 0 : Math.min(u.files, u.members.length) >> 1; }
  private front(u: Unit) { const m = u.members, i = m.indexOf(u.lead), k = this.post(u); if (i >= 0 && i !== k) { m[i] = m[k]; m[k] = u.lead; } }
  // Atirador a pé de longo alcance: cada homem decide entre atirar e lutar.
  bow(d: UnitType) { return d.range > 40 && !this.mounted(d); }
  mounted(d: UnitType) { return d.kind === 'cavalry' || d.kind === 'horse_archer'; }

  spacing(u: Unit): [number, number] {
    const f = SPACING[u.formation], s: [number, number] = this.closed(u) ? [Math.min(f[0], 0.92), Math.min(f[1], 1)] : f;
    return this.mounted(u.def) ? [s[0] * 1.5, s[1] * 2] : s;
  }
  // Raio do círculo de cavaleiros, em três filas que giram sem parar.
  ring(u: Unit) { return Math.max(9, (u.members.length / 3) * 2.9 / 6.283); }
  depth(u: Unit) {
    if (u.formation === 'circulo') return this.ring(u);
    const sp = this.spacing(u);
    const r = u.formation === 'cunha' ? Math.sqrt(u.members.length) : u.members.length / u.files;
    return Math.max(0, Math.ceil(r) - 1) * sp[1];
  }
  slot(u: Unit, i: number, o: number[]) {
    const [sx, sz] = this.spacing(u);
    if (u.formation === 'circulo') {
      const n = Math.max(1, Math.ceil(u.members.length / 3)), R = this.ring(u) + (i % 3) * 2.6, a = (Math.floor(i / 3) / n) * 6.283 + (i % 3) * 0.12 + (this.started ? this.time * (5.2 / R) : 0);
      o[0] = u.x + Math.sin(a) * R; o[1] = u.z + Math.cos(a) * R; return;
    }
    let r: number, lx: number;
    if (u.formation === 'cunha') { r = Math.floor(Math.sqrt(i)); lx = (i - r * r - r) * sx * 0.8; }
    else { r = Math.floor(i / u.files); lx = ((i % u.files) - (u.files - 1) / 2) * sx; }
    const lz = -r * sz + (u.members[i] === u.lead && !u.engaged && u.formation !== 'tartaruga' ? sz * 0.8 : 0), s = Math.sin(u.h), c = Math.cos(u.h);
    o[0] = u.x + c * lx + s * lz; o[1] = u.z - s * lx + c * lz; // o líder fica um passo à frente da fila
  }

  // ---------- Comandos ----------
  general(side: number) { return this.units.find(u => u.side === side && u.def.general && !u.gone && !u.routing && u.members.length > 0); }
  delay(u: Unit) {
    if (this.setup.instant || !this.started) return 0;
    if (u.def.general) return 0.2;
    const g = this.general(u.side);
    if (!g) return 5;
    return clamp(0.4 + Math.hypot(g.cx - u.cx, g.cz - u.cz) / 70, 0.4, 5);
  }
  give(u: Unit, order: Order, user = false) {
    if (u.routing || u.gone) return;
    const at = this.time + this.delay(u);
    u.pending = [{ at, order, user }];
    if (at <= this.time) this.apply(u);
  }
  private apply(u: Unit) {
    const p = u.pending.shift(); if (!p) return;
    u.order = p.order;
    const o = p.order;
    if (this.village && o.t === 'move') { const q = clearOf(o.x, o.z, 4); o.x = q.x; o.z = q.z; }
    // A ordem do jogador vale acima do combate em curso: a tropa larga a luta e vai ao novo alvo.
    u.own = !!p.user; u.resume = null; u.focus = -1; u.chase = false; u.breakT = 0;
    if (p.user && this.started) {
      u.ownT = this.time; if (u.engaged > 0 && o.t !== 'hold') u.breakT = 3;
      if (o.t === 'attack') { const v = this.units[o.target]; u.focus = o.target; u.chase = !!v?.routing; u.contactT = u.engaged > 0 && u.lastEnemy === o.target ? this.time : -99; }
    }
    if (o.t === 'move') {
      if (o.files) u.files = clamp(o.files, 4, Math.max(4, u.members.length));
      if (!this.started) {
        u.x = o.x; u.z = o.z; u.h = o.h; u.order = { t: 'hold' };
        const q = [0, 0];
        u.members.forEach((id, i) => { this.slot(u, i, q); this.px[id] = q[0]; this.pz[id] = q[1]; this.settle(u, id); });
        return;
      }
      if (Math.hypot(o.x - u.x, o.z - u.z) > 15) this.faceTo(u, Math.atan2(o.x - u.x, o.z - u.z)); else this.faceTo(u, o.h);
    } else if (o.t === 'attack') {
      const t = this.units[o.target]; if (t) this.faceTo(u, Math.atan2(t.cx - u.cx, t.cz - u.cz));
      u.chargeT = 0;
    } else if (o.t === 'feign') this.faceTo(u, Math.atan2(o.x - u.x, o.z - u.z));
  }
  // Meia-volta: a retaguarda vira frente em vez de girar o bloco inteiro.
  private faceTo(u: Unit, h: number) {
    const turn = Math.abs(wrap(h - u.h)); if (turn > 0.6 && turn < 1.9 && !(u.engaged > 0)) { this.reform(u, h); return; }
    if (turn < 1.9 || u.formation === 'cunha') return;
    const d = this.depth(u);
    u.x -= Math.sin(u.h) * d; u.z -= Math.cos(u.h) * d;
    u.h = wrap(u.h + Math.PI); u.members.reverse(); this.front(u);
  }

  // Conversão: o bloco não gira inteiro. Muda a frente e cada homem busca o lugar mais próximo.
  private reform(u: Unit, h: number) {
    if (u.formation === 'cunha' || u.formation === 'circulo' || u.formation === 'tartaruga' || u.formation === 'lancas') return;
    const d = this.depth(u) / 2; u.x += (Math.sin(h) - Math.sin(u.h)) * d; u.z += (Math.cos(h) - Math.cos(u.h)) * d; u.h = wrap(h); this.rank(u);
  }
  // Parados, os homens não formam uma grade perfeita.
  private settle(u: Unit, id: number) { const k = u.formation === 'aberta' ? 0.9 : u.def.discipline > 0.9 ? 0.25 : 0.42; this.px[id] += (this.tb[id] - 0.5) * k; this.pz[id] += (this.ta[id] - 0.5) * k * 1.3; this.hd[id] = u.h + (this.ta[id] - 0.5) * 0.4; }
  private rank(u: Unit) {
    const s = Math.sin(u.h), c = Math.cos(u.h), m = u.members; m.sort((a, b) => (this.px[b] - this.px[a]) * s + (this.pz[b] - this.pz[a]) * c);
    for (let i = 0; i < m.length; i += u.files) { const row = m.slice(i, i + u.files).sort((a, b) => (this.px[a] - this.px[b]) * c - (this.pz[a] - this.pz[b]) * s); for (let k = 0; k < row.length; k++) m[i + k] = row[k]; }
    this.front(u);
  }

  command(cmd: Command, side: number) {
    for (const id of cmd.units) {
      const u = this.units[id];
      if (!u || u.side !== side || u.routing || u.gone) continue;
      if (cmd.c === 'order') this.give(u, { ...cmd.order }, true);
      else if (cmd.c === 'formation') { if (u.def.formations.includes(cmd.f)) { if (walls(u.def) && !WALL.has(cmd.f)) this.raise(u, false); u.formation = cmd.f; } }
      else if (cmd.c === 'shields') this.raise(u, cmd.on);
      else if (cmd.c === 'skirmish') u.skirmish = cmd.on;
      else if (cmd.c === 'guard') u.guard = cmd.on;
      else if (cmd.c === 'fire') u.fire = cmd.on;
      else if (cmd.c === 'flame') u.flame = cmd.on && !!u.def.flame;
      else if (cmd.c === 'cry') this.cry(u);
      else if (cmd.c === 'rally') this.rally(u);
      else if (cmd.c === 'run') for (const o of [u.order, ...u.pending.map(q => q.order)]) { if (o.t === 'move' || o.t === 'attack') o.run = cmd.on; }
      else if (cmd.c === 'giveGround') this.give(u, { t: 'back', x: u.x - Math.sin(u.h) * 25, z: u.z - Math.cos(u.h) * 25 });
      else if (cmd.c === 'feign') this.give(u, { t: 'feign', x: u.x - Math.sin(u.h) * 95, z: u.z - Math.cos(u.h) * 95, h: u.h });
      else if (cmd.c === 'relieve') this.relieve(u);
    }
  }
  // Escudo: toda tropa pode lutar na defesa, sem avançar nem perseguir. A infantaria de escudo grande também cerra a fileira:
  // fica muito forte de frente, mas lenta, não lança e segue frágil nos lados.
  raise(u: Unit, on: boolean) {
    if (on === u.shields || (on && u.routing)) return; u.guard = on; if (!walls(u.def)) { u.shields = on; return; }
    if (on && !WALL.has(u.formation)) u.formation = u.def.formations.includes('cerrada') ? 'cerrada' : 'linha';
    const was = this.spacing(u)[0]; u.shields = on; u.files = clamp(Math.round(u.files * was / this.spacing(u)[0]), 4, Math.max(4, u.members.length >> 1)); this.rank(u); // a frente mantém a largura
  }
  closed(u: Unit) { return u.shields && walls(u.def); }
  // Parte dos golpes de frente que o escudo detém: pesam o escudo, a disciplina e o cansaço.
  private wall(u: Unit) { return u.shields && !u.routing ? (walls(u.def) ? clamp(0.32 + u.def.shield * 0.025 + u.def.discipline * 0.34, 0, 0.86) : 0.12 + u.def.shield * 0.07) * (1 - tired(u.fatigue)) : 0; }
  // Grito de guerra: anima a tropa e abala quem está perto, sobretudo os indisciplinados.
  cry(u: Unit): boolean {
    if (!u.def.cry || u.cryCd > 0 || u.routing || !this.started) return false;
    u.cryT = 16; u.cryCd = 75; u.cheer = Math.max(u.cheer, 3);
    for (const v of this.units) if (v.side !== u.side && !v.gone && Math.hypot(v.cx - u.cx, v.cz - u.cz) < 65) v.morale -= 9 * (1.25 - v.def.discipline);
    this.events.push({ t: 'cry', side: u.side, unit: u.id }); return true;
  }
  // O general reúne a tropa: anima quem está perto e pode deter uma fuga. Leva tempo para repetir.
  rally(u: Unit): boolean {
    if (!u.def.general || u.rallyCd > 0 || u.routing || !this.started) return false;
    u.rallyCd = 90; u.cheer = Math.max(u.cheer, 3);
    for (const v of this.units) {
      if (v.side !== u.side || v.gone || !v.members.length || Math.hypot(v.cx - u.cx, v.cz - u.cz) > 90) continue;
      v.rallyT = 25; v.morale += 10;
      if (v.routing && v.routs < 3 && !this.pursue && v.members.length > v.initial * 0.2) this.regroup(v);
    }
    this.events.push({ t: 'horn', side: u.side, unit: u.id }); return true;
  }
  private regroup(u: Unit) { u.routing = false; u.morale = Math.max(30, u.morale); u.h = u.side ? Math.PI : 0; u.x = u.cx; u.z = u.cz; u.order = { t: 'hold' }; u.routT = -1; this.rank(u); this.events.push({ t: 'rally', side: u.side, unit: u.id }); }
  inPlaza(u: Unit) { return this.village && Math.hypot(u.cx - PLAZA.x, u.cz - PLAZA.z) < PLAZA.r + 10; }
  // Domínio da praça: conta quem está nela, duas vezes por segundo.
  private plaza() {
    const men = [0, 0]; for (const u of this.units) if (!u.gone && !u.routing) for (const id of u.members) if ((this.px[id] - PLAZA.x) ** 2 + (this.pz[id] - PLAZA.z) ** 2 < PLAZA.r ** 2) men[u.side]++;
    const was = this.held, before = this.hold; this.held = men[0] <= men[1] * 2 || men[0] < 10;
    if (was && !this.held) this.events.push({ t: 'plaza', side: 0, unit: -1 });
    if (men[0] >= 10 && !men[1]) this.hold += 0.5; else if (men[1]) this.hold = 0;
    if (before > 0 && !this.hold) this.events.push({ t: 'retake', side: 1, unit: -1 });
    if (this.hold >= HOLD && !this.pursue) { this.over = { winner: 0 }; this.events.push({ t: 'end', side: 0, unit: -1 }); }
  }
  // Largar a luta por ordem do jogador expõe as costas, mas abala menos do que ser surpreendido.
  private calm(u: Unit) { return u.own && u.order.t !== 'hold' && (this.time - u.ownT < 6 || this.breaking(u)) ? 0.25 : 1; }
  // Ordenada contra um alvo que ainda não alcançou: ignora os outros inimigos.
  breaking(u: Unit) { return u.focus >= 0 && u.order.t === 'attack' && u.order.target === u.focus && this.time - u.contactT > 2.5; }
  // Revezamento de linhas: a unidade da frente recua e a descansada ocupa o lugar.
  relieve(u: Unit): boolean {
    let best: Unit | null = null, bd = 75;
    for (const v of this.units) {
      if (v === u || v.side !== u.side || v.routing || v.gone || v.engaged > 0 || this.mounted(v.def) || v.def.kind === 'light') continue;
      const dx = v.cx - u.cx, dz = v.cz - u.cz, d = Math.hypot(dx, dz);
      if (dx * Math.sin(u.h) + dz * Math.cos(u.h) < 0 && d < bd) { bd = d; best = v; }
    }
    if (!best) return false;
    const bx = best.x - Math.sin(u.h) * 12, bz = best.z - Math.cos(u.h) * 12;
    if (u.lastEnemy >= 0 && u.engaged > 0) this.give(best, { t: 'attack', target: u.lastEnemy, run: false });
    else this.give(best, { t: 'move', x: u.x, z: u.z, h: u.h, run: false });
    this.give(u, { t: 'back', x: bx, z: bz });
    return true;
  }

  // ---------- Passo da simulação ----------
  step() {
    if (!this.started || this.over) return;
    this.tick++; this.time += DT;
    this.grid();
    if (this.tick % 10 === 1) this.stats();
    for (const u of this.units) if (!u.gone) this.unitStep(u);
    this.missiles();
    for (const u of this.units) if (!u.gone) this.soldiers(u);
    for (let i = 0; i < this.n; i++) if (this.st[i] === S.Dead) this.stT[i] += DT;
    if (this.tick % 20 === 0) this.checkEnd();
  }
  private cell(x: number, z: number) {
    return clamp(((z + 450) / CELL) | 0, 0, GH - 1) * GW + clamp(((x + 550) / CELL) | 0, 0, GW - 1);
  }
  private grid() {
    this.head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      if (this.st[i] === S.Dead || this.st[i] === S.Gone) continue;
      const c = this.cell(this.px[i], this.pz[i]); this.next[i] = this.head[c]; this.head[c] = i;
    }
  }

  // Moral, cansaço, coesão e visibilidade, duas vezes por segundo.
  stats() {
    const o = [0, 0];
    for (const u of this.units) {
      if (u.gone || !u.members.length) continue;
      let sx = 0, sz = 0, err = 0;
      u.members.forEach((id, i) => { sx += this.px[id]; sz += this.pz[id]; if (i % 3 === 0) { this.slot(u, i, o); err += Math.min(12, Math.hypot(o[0] - this.px[id], o[1] - this.pz[id])); } });
      u.cx = sx / u.members.length; u.cz = sz / u.members.length;
      u.cohesion = clamp(1.1 - (err / Math.ceil(u.members.length / 3)) / 8, 0, 1);
    }
    if (this.village && this.started && !this.over) this.plaza();
    for (const u of this.units) {
      if (u.gone || !u.members.length) continue;
      const d = u.def; let near = 1e9, support = 0, panic = 0, cheer = 0;
      for (const v of this.units) {
        if (v === u || v.gone || !v.members.length) continue;
        const dist = Math.hypot(v.cx - u.cx, v.cz - u.cz);
        if (v.side !== u.side) { if (!v.routing) near = Math.min(near, dist); else if (dist < 70) cheer++; }
        else if (dist < 65) { if (v.routing) panic++; else support++; }
      }
      const forest = inForest(u.cx, u.cz);
      u.hidden = forest && near > 60 && !u.engaged && u.order.t !== 'attack';
      if (!this.started) continue;
      // cansaço
      const heavy = 0.7 + d.armour * 0.05, slopeUp = u.moving ? Math.max(0, (height(u.cx + Math.sin(u.h) * 6, u.cz + Math.cos(u.h) * 6) - height(u.cx, u.cz)) / 6) : 0;
      const running = u.moving && (u.routing || u.order.t === 'feign' || ((u.order.t === 'move' || u.order.t === 'attack') && u.order.run));
      u.running = running; const foe = this.units[u.lastEnemy], uphill = u.engaged && foe ? clamp((height(foe.cx, foe.cz) - height(u.cx, u.cz)) * 0.12, 0, 0.8) : 0;
      let f = u.engaged ? 0.26 * (1 + uphill) : running ? 0.55 : u.moving ? 0.05 : -0.4;
      if (f > 0) f *= heavy * (1 + slopeUp * 3) * (inMud(u.cx, u.cz) ? 1.6 : 1) * (u.type === 'gauls' ? 2 : 1) * (this.mounted(d) ? 0.7 : 1);
      u.fatigue = clamp(u.fatigue + f * 0.5, 0, 100);
      // moral
      const loss = 1 - u.members.length / u.initial, g = this.general(u.side);
      let m = d.morale + 4 - loss * 46 - u.recentLoss * 62 - u.fatigue * 0.12 - Math.min(36, u.flankHits * 2.4) - Math.min(4, panic) * 4 - Math.min(9, u.shelled * 14) + Math.min(3, support) * 2 + Math.min(3, cheer) * 4;
      if (u.cryT > 0) m += 9; if (u.rallyT > 0) m += 8;
      if (g) m += Math.hypot(g.cx - u.cx, g.cz - u.cz) < 85 ? 9 : 0; else if (this.units.some(v => v.side === u.side && v.def.general)) m -= 11;
      if (u.cohesion < 0.4 && u.engaged) m -= 5;
      // Quem defende a própria praça não foge enquanto ela resiste; perdê-la abala a todos.
      const stand = this.village && u.side === 1 && this.held && this.inPlaza(u); if (stand) m = Math.max(m, 20); else if (this.village && u.side === 1 && !this.held) m -= 14;
      const near2 = !!g && g !== u && Math.hypot(g.cx - u.cx, g.cz - u.cz) < 85;
      const bad: [string, number][] = [['baixas', loss * 46 + u.recentLoss * 62], ['flancos', Math.min(36, u.flankHits * 2.4)], ['panico', Math.min(4, panic) * 4], ['projeteis', Math.min(9, u.shelled * 14)], ['cansaco', u.fatigue * 0.12], ['semgeneral', !g && this.units.some(v => v.side === u.side && v.def.general) ? 11 : 0], ['praca', this.village && u.side === 1 && !this.held ? 14 : 0]];
      const worst = bad.reduce((p, q) => (q[1] > p[1] ? q : p)); u.why = stand ? 'defende' : worst[1] > 8 ? worst[0] : u.rallyT > 0 ? 'reunida' : u.cryT > 0 ? 'grito' : near2 ? 'general' : d.general ? 'comando' : '';
      u.morale += clamp(m - u.morale, -5, 2.2);
      u.shelled *= 0.86;
      const shaky = !u.routing && u.morale < 24; if (shaky && !u.wavering) this.events.push({ t: 'waver', side: u.side, unit: u.id }); u.wavering = shaky || (u.wavering && !u.routing && u.morale < 30);
      // Tropa impetuosa: com o inimigo perto, pode avançar sem ordem.
      if (d.discipline < 0.5 && !u.guard && !u.routing && !u.engaged && u.order.t === 'hold' && !u.pending.length && near < 60 && near > 0) {
        u.rash += 0.5; if (u.rash > 9) { let q: Unit | null = null, qd = 80; for (const v of this.units) { const w = Math.hypot(v.cx - u.cx, v.cz - u.cz); if (v.side !== u.side && !v.gone && !v.routing && v.members.length && w < qd && this.sees(u, v)) { qd = w; q = v; } }
          if (q) { u.rash = 0; u.order = { t: 'attack', target: q.id, run: true }; this.faceTo(u, Math.atan2(q.cx - u.cx, q.cz - u.cz)); this.events.push({ t: 'rash', side: u.side, unit: u.id }); } }
      } else u.rash = 0;
      u.recentLoss *= 0.93; u.flankHits *= 0.86;
      if (stand) u.morale = Math.max(u.morale, 14);
      if (!u.routing && u.morale < 12) {
        u.routing = true; u.shields = false; u.routs++; u.pending = []; u.engaged = 0;
        this.events.push({ t: 'rout', side: u.side, unit: u.id });
        for (const v of this.units) if (v.side !== u.side && !v.gone && !v.routing && Math.hypot(v.cx - u.cx, v.cz - u.cz) < 45) v.cheer = 3.5;
      } else if (u.routing && u.routs < 3 && !this.pursue && near > 60 && m > 20 && u.members.length > u.initial * 0.2) {
        this.regroup(u); u.morale = 30;
      }
    }
  }

  private unitStep(u: Unit) {
    if (u.pending.length && u.pending[0].at <= this.time) this.apply(u);
    if (!u.members.length) { u.gone = true; if (u.def.general) { this.events.push({ t: 'general', side: u.side, unit: u.id }); for (const v of this.units) if (v.side === u.side && !v.gone) v.morale -= 14 * (1.4 - v.def.discipline); } return; }
    u.cryT = Math.max(0, u.cryT - DT); u.cryCd = Math.max(0, u.cryCd - DT); u.rallyT = Math.max(0, u.rallyT - DT); u.rallyCd = Math.max(0, u.rallyCd - DT); u.cheer = Math.max(0, u.cheer - DT);
    if (u.formation === 'circulo' && (u.engaged > 0 || u.ammo <= 0)) u.formation = 'aberta';
    if (u.engaged > 0) u.engaged = Math.max(0, u.engaged - DT);
    u.moving = false;
    if (u.routing) { u.moving = true; u.x = u.cx; u.z = u.cz; return; }
    const o = u.order, d = u.def;
    let tx = u.x, tz = u.z, th = u.h, run = false, back = false;
    if (u.breakT > 0) u.breakT -= DT;
    if (o.t === 'move') { tx = o.x; tz = o.z; run = o.run || u.breakT > 0; th = o.h; }
    else if (o.t === 'feign') { tx = o.x; tz = o.z; run = true; th = o.h; }
    else if (o.t === 'back') { tx = o.x; tz = o.z; back = true; }
    else if (o.t === 'attack') {
      const t = this.units[o.target];
      if (!t || t.gone || !t.members.length || (t.routing && !this.mounted(d) && !u.chase) || (t.hidden && !this.sees(u, t))) { u.order = { t: 'hold' }; return; }
      if (u.guard && t.routing && !u.chase) { u.order = { t: 'hold' }; return; }
      const dist = Math.hypot(t.cx - u.x, t.cz - u.z); run = o.run || (dist < 45 && !d.range) || u.breakT > 0;
      th = Math.atan2(t.cx - u.x, t.cz - u.z);
      // Quem atira de longe para assim que o alvo entra no alcance.
      const standoff = d.range > 40 && u.armed > 0.1 ? d.range : 0;
      if (standoff && dist < standoff) { tx = u.x; tz = u.z; }
      else { tx = t.cx; tz = t.cz; }
      if (d.range && d.range < 40 && u.ammo > 0 && u.fire && u.formation !== 'tartaruga' && !u.shields && !u.engaged && dist < d.range + 6 && u.volley < 3.2) { u.volley += DT; tx = u.x; tz = u.z; } // pausa para lançar antes da carga
      else if (u.volley >= 3.2 && dist < 45) run = true;
    }
    // Em marcha contra o inimigo e ainda com flechas, para ao alcance e atira.
    if (o.t === 'move' && this.bow(d) && u.armed > 0.1 && u.fire && this.tick % 5 === 0) {
      const mx = tx - u.x, mz = tz - u.z, ml = Math.hypot(mx, mz) || 1; let q: Unit | null = null, qd = o.run ? 55 : d.range;
      for (const v of this.units) {
        if (v.side === u.side || v.gone || v.routing || !v.members.length || !this.sees(u, v)) continue;
        const vx = v.cx - u.x, vz = v.cz - u.z, w = Math.hypot(vx, vz);
        if (w < qd && (vx * mx + vz * mz) / (w * ml || 1) > 0.6) { qd = w; q = v; }
      }
      if (q) { u.order = { t: 'attack', target: q.id, run: false }; return; }
    }
    // Fustigação automática: quem é leve abre distância.
    if (u.skirmish && !(u.own && this.time - u.ownT < 6) && (u.ammo > 0 || (o.t !== 'attack' && u.fatigue < 60)) && o.t !== 'feign' && o.t !== 'back' && this.tick % 10 === u.id % 10) {
      for (const v of this.units) {
        if (v.side === u.side || v.gone || v.routing || (v.hidden && !this.sees(u, v))) continue;
        const dist = Math.hypot(v.cx - u.cx, v.cz - u.cz);
        const safe = this.mounted(v.def) ? 48 : 34;
        if (dist < safe && d.run > v.def.walk * 1.2) {
          const a = Math.atan2(u.cx - v.cx, u.cz - v.cz), face = wrap(a + Math.PI);
          if (u.own && (o.t === 'attack' || o.t === 'move')) u.resume = o;
          u.order = { t: 'feign', x: clamp(u.x + Math.sin(a) * 45, -HALF_X + 25, HALF_X - 25), z: clamp(u.z + Math.cos(a) * 45, -HALF_Z + 25, HALF_Z - 25), h: face };
          this.faceTo(u, a); return;
        }
      }
    }
    // Carga montada: o ímpeto leva os cavaleiros adiante por um instante depois do primeiro choque.
    if (this.mounted(d) && o.t === 'attack' && u.formation !== 'circulo') { if (u.engaged <= 0) u.shockT = u.chargeT > 0.8 ? 2 : 0; else u.shockT = Math.max(0, u.shockT - DT); } else u.shockT = 0;
    const dx = tx - u.x, dz = tz - u.z, dist = Math.hypot(dx, dz);
    if (u.engaged > 0 && u.shockT <= 0 && !back && o.t !== 'move' && o.t !== 'feign' && !this.breaking(u)) {
      // Em combate, a formação acompanha o corpo da tropa e pressiona devagar.
      const dep = this.depth(u) / 2, fx = u.cx + Math.sin(u.h) * dep, fz = u.cz + Math.cos(u.h) * dep;
      u.x += (fx - u.x) * 0.02 + Math.sin(u.h) * (u.guard || u.shields || (this.bow(d) && u.armed > 0.1) ? 0 : u.wavering ? -0.008 : 0.012); u.z += (fz - u.z) * 0.02 + Math.cos(u.h) * (u.guard || u.shields || (this.bow(d) && u.armed > 0.1) ? 0 : u.wavering ? -0.008 : 0.012);
      const e = this.units[u.lastEnemy];
      if (e && u.formation !== 'lancas') u.h = wrap(u.h + clamp(wrap(Math.atan2(e.cx - u.cx, e.cz - u.cz) - u.h), -0.006, 0.006));
      return;
    }
    if (dist > 0.6) {
      u.moving = true;
      const dir = Math.atan2(dx, dz);
      let v = back ? 1.1 : this.speed(u, run);
      v *= u.breakT > 0 ? 1 : 0.45 + 0.55 * u.cohesion;
      const want = back ? u.h : dist > 9 ? dir : th;
      if (!back && dist <= 9 && u.engaged <= 0 && u.breakT <= 0 && Math.abs(wrap(want - u.h)) > 0.6) this.reform(u, want);
      const dh = wrap(want - u.h), turn = (u.breakT > 0 ? 3 : u.formation === 'lancas' ? 0.35 : 0.9) * DT;
      u.h = wrap(u.h + clamp(dh, -turn, turn));
      if (!back && Math.abs(dh) > 0.9 && u.breakT <= 0) v *= 0.35;
      const m = Math.min(dist, v * DT);
      u.x += (dx / dist) * m; u.z += (dz / dist) * m;
      if (run && o.t === 'attack') u.chargeT += DT;
    } else {
      const dh = wrap(th - u.h);
      if (Math.abs(dh) > 0.02) u.h = wrap(u.h + clamp(dh, -0.045, 0.045));
      else if (o.t !== 'hold' && o.t !== 'attack') { u.order = u.resume ?? { t: 'hold' }; u.resume = null; }
    }
    u.x = clamp(u.x, -HALF_X, HALF_X); u.z = clamp(u.z, -HALF_Z, HALF_Z);
  }
  speed(u: Unit, run: boolean) {
    let v = run && !this.closed(u) && u.formation !== 'lancas' && u.formation !== 'tartaruga' ? u.def.run * (1 - u.fatigue * 0.004) : u.def.walk;
    if (u.formation === 'lancas') v *= 0.7; else if (u.formation === 'tartaruga') v *= 0.55; else if (u.formation === 'cerrada') v *= 0.85;
    if (this.closed(u)) v *= 0.65;
    const s = (height(u.cx + Math.sin(u.h) * 6, u.cz + Math.cos(u.h) * 6) - height(u.cx, u.cz)) / 6;
    v *= clamp(1 - s * 1.6, 0.45, 1.15);
    if (inMud(u.cx, u.cz)) v *= 0.6;
    if (inForest(u.cx, u.cz)) v *= this.mounted(u.def) ? 0.45 : 0.75;
    return v;
  }
  sees(u: Unit, v: Unit) {
    if (!v.hidden) return true;
    for (const w of this.units) if (w.side === u.side && !w.gone && Math.hypot(w.cx - v.cx, w.cz - v.cz) < 60) return true;
    return false;
  }

  private wasMoving: boolean[] = [];
  private soldiers(u: Unit) {
    const d = u.def, cav = this.mounted(d), o = [0, 0], spears = u.formation === 'lancas', shell = u.formation === 'tartaruga', ring = u.formation === 'circulo' && !u.moving, closed = this.closed(u);
    const reach = spears ? 3.4 : d.kind === 'spear' ? 2.5 : cav ? 2.6 : 1.7;
    const bow = this.bow(d), free = !u.routing && !spears && (u.order.t === 'hold' || u.order.t === 'attack');
    const seekU = u.guard || shell || u.shields ? 2.2 : u.order.t === 'attack' ? 8 : 5;
    const maxRun = d.run * (1 - u.fatigue * 0.003);
    const seekFocus = this.breaking(u), leaving = seekFocus || (u.breakT > 0 && u.order.t === 'move'), aim = u.order.t === 'attack' ? u.focus : -1; let touch = 0;
    const mem = u.members;
    // Quanto a tropa se solta da fileira: pouco parada, mais em marcha, muito correndo ou lutando.
    const tight = spears || shell || ring || closed ? 0.12 : u.formation === 'cerrada' ? 0.45 : u.formation === 'aberta' ? 1.9 : 1, to = u.engaged > 0 ? 0.8 : u.moving ? (u.running ? 1 : 0.62) : 0.28;
    u.loose += clamp(to - u.loose, -0.5 * DT, 1.1 * DT); const amp = u.loose * tight * (1.45 - d.discipline * 0.8) * (cav ? 1.7 : 1), drift = u.moving ? 1 : Math.max(0, (u.loose - 0.3) * 1.4);
    if (u.moving && this.time - u.goT > 0.3 && !this.wasMoving[u.id] && u.engaged <= 0 && u.breakT <= 0) u.goT = this.time; this.wasMoving[u.id] = u.moving;
    const ranks = Math.max(1, mem.length / u.files), sinH = Math.sin(u.h), cosH = Math.cos(u.h), going = this.time - u.goT, T = this.time;
    if (u.routing) {
      if (u.routT < 0) u.routT = T; let ax = 0, az = u.side ? 1.1 : -1.1; // foge para casa, desviando de quem o ameaça
      for (const v of this.units) if (v.side !== u.side && !v.gone && !v.routing && v.members.length) { const qx = u.cx - v.cx, qz = u.cz - v.cz, q = Math.hypot(qx, qz); if (q < 60 && q > 0.1) { const k = (1 - q / 60) / q; ax += qx * k; az += qz * k * 0.4; } }
      u.fleeA = Math.atan2(ax, az);
    }
    for (let i = mem.length - 1; i >= 0; i--) {
      const id = mem[i]; let x = this.px[id], z = this.pz[id];
      this.cd[id] -= DT; this.stT[id] += DT;
      // Com flecha, o arqueiro só luta se o inimigo estiver colado; sem flecha, procura quem está perto.
      const loaded = bow && this.am[id] > 0 && u.fire, seeks = free && (bow || !(u.skirmish && u.ammo > 0)), seekR = loaded ? 4.5 : bow && !u.guard ? 12 : seekU;
      if (this.st[id] === S.Down) { // derrubado: não luta nem anda até se levantar
        if (this.stT[id] < 1.9) { this.px[id] = x + this.kx[id] * DT; this.pz[id] = z + this.kz[id] * DT; this.kx[id] *= 0.85; this.kz[id] *= 0.85; this.sp[id] = 0; if (u.engaged < 0.4) u.engaged = 0.4; continue; }
        this.st[id] = S.Idle;
      }
      let gx: number, gz: number, vmax: number, face = u.h, fighting = false;
      if ((this.tick + id) % 6 === 0) this.tg[id] = u.routing ? -1 : this.nearest(id, x, z, u.side, Math.max(reach + 0.4, seeks ? seekR : 0), aim);
      const t = this.tg[id];
      const valid = t >= 0 && this.st[t] !== S.Dead && this.st[t] !== S.Gone;
      if (u.routing) {
        // O pânico se espalha: uns largam tudo na hora, outros demoram um instante, e ninguém corre igual.
        const a = u.fleeA + (this.ta[id] - 0.5) * 1.3 + Math.sin(T * 0.8 + this.tb[id] * 6.28) * 0.28, stay = T - u.routT < this.tc[id] * 1.3;
        gx = stay ? x : x + Math.sin(a) * 20; gz = stay ? z : z + Math.cos(a) * 20; vmax = d.run * (0.8 + this.tb[id] * 0.28); face = stay ? this.hd[id] : a;
        if (Math.abs(z) > HALF_Z + 15 || Math.abs(x) > HALF_X + 15) { this.st[id] = S.Gone; u.fled++; mem[i] = mem[mem.length - 1]; mem.pop(); continue; }
      } else {
        this.slot(u, i, o); gx = o[0]; gz = o[1]; vmax = u.moving ? Math.max(maxRun * 0.75, this.sp[id]) : d.walk * (1.3 + this.tb[id] * 0.5);
        const A = this.ta[id], B = this.tb[id], C = this.tc[id], col = i % u.files;
        const lon = amp * ((A - 0.5) * 1.7 + drift * (0.85 * Math.sin(T * (0.35 + B * 0.4) + C * 6.28) + 0.95 * Math.sin(col * 0.22 + T * 0.3 + u.id * 2.1))), lat = amp * ((B - 0.5) * 0.95 + drift * 0.4 * Math.sin(T * (0.3 + A * 0.4) + B * 6.28));
        gx += cosH * lat + sinH * lon; gz += -sinH * lat + cosH * lon;
        if (!u.moving && !cav) face = u.h + (A - 0.5) * 0.4 * tight;
        if (u.moving && (u.order.t === 'attack' || u.order.t === 'move' || u.order.t === 'feign')) vmax = Math.max(vmax, maxRun * 1.1);
        vmax *= 0.93 + this.tb[id] * 0.16;
        if (ring) vmax = 8;
        // A ordem vale na hora: a primeira fileira parte já, e as de trás a seguem em uma pequena onda.
        else if (going < 1 && going < ((i / u.files) / ranks) * 0.32 + this.tc[id] * 0.2) { gx = x; gz = z; }
        // A tropa avança sem flechas, mas quem ainda tem alguma fica e atira.
        if (loaded && u.moving && u.armed <= 0.1 && u.order.t === 'attack') { gx = x; gz = z; }
      }
      if (valid && !u.routing) {
        const ex = this.px[t] - x, ez = this.pz[t] - z, ed = Math.hypot(ex, ez) || 0.01, ang = Math.atan2(ex, ez);
        const seen = ed < reach + 0.5 || Math.abs(wrap(ang - this.hd[id])) < 1.4; // quem vem pelas costas só é notado de perto
        const front = Math.abs(wrap(ang - u.h)) < 1.1, wanted = this.un[t] === aim;
        if (wanted && ed < reach) touch++;
        // Largando o combate: revida quem está ao alcance do braço, mas não para por ele.
        if (leaving && !wanted) { if (ed < reach) { u.engaged = 1.6; if (this.cd[id] <= 0) this.strike(id, t, u, ed); } }
        else         if (ed < reach && (!spears || front)) {
          fighting = true; face = ang; u.engaged = 1.6; if (aim < 0 || wanted || this.time - u.contactT > 2.5) u.lastEnemy = this.un[t];
          if (seeks && !(cav && this.sp[id] > 4.5)) {
            gx = x; gz = z;
            // Jogo de pernas: avança para golpear, recua um passo e procura o lado.
            if (!cav && !spears && !shell) { const step = clamp(ed - reach * (0.62 + 0.24 * Math.sin(T * (0.9 + this.ta[id]) + this.tc[id] * 6.28)), -0.5, 0.5), side = 0.35 * Math.sin(T * (0.5 + this.tb[id] * 0.6) + this.ta[id] * 6.28); gx += (ex / ed) * step - (ez / ed) * side; gz += (ez / ed) * step + (ex / ed) * side; vmax = 0.9; }
          }
          if (this.cd[id] <= 0 && !(cav && this.sp[id] > 5)) this.strike(id, t, u, ed);
        } else if (cav && seeks && this.sp[id] > 4.5 && ed < seekR) { gx = this.px[t] + (ex / ed) * 5; gz = this.pz[t] + (ez / ed) * 5; face = ang; vmax = maxRun * 1.1; }
        else if (seeks && seen && ed < seekR) { gx = this.px[t] - (ex / ed) * reach * 0.8; gz = this.pz[t] - (ez / ed) * reach * 0.8; face = ang; vmax = u.chargeT > 0.6 ? maxRun * 1.1 : d.walk * 1.4; }
      }
      let dx = gx - x, dz = gz - z; const dist = Math.hypot(dx, dz);
      let v = Math.min(vmax, dist * (2.3 + this.ta[id] * 1.3)); if (dist < 0.12) v = 0;
      // inércia
      const acc = (cav ? 5 : 9) * (0.7 + this.tc[id] * 0.6); this.sp[id] += clamp(v - this.sp[id], -acc * 2 * DT, acc * DT); v = Math.min(this.sp[id], dist / DT);
      if (dist > 0.01) { x += (dx / dist) * v * DT; z += (dz / dist) * v * DT; }
      // empurrão entre corpos
      const rad = cav ? 1.05 : 0.45; let sx = 0, sz = 0;
      const c0 = this.cell(x, z);
      const cx0 = c0 % GW, cz0 = (c0 / GW) | 0, fx = (x + 550) / CELL - cx0, fz = (z + 450) / CELL - cz0;
      const x1 = fx < 0.42 ? -1 : 0, x2 = fx > 0.58 ? 1 : 0, z1 = fz < 0.42 ? -1 : 0, z2 = fz > 0.58 ? 1 : 0;
      for (let b = z1; b <= z2; b++) for (let a = x1; a <= x2; a++) {
        const ci = cx0 + a, cj = cz0 + b; if (ci < 0 || cj < 0 || ci >= GW || cj >= GH) continue;
        for (let j = this.head[cj * GW + ci]; j >= 0; j = this.next[j]) {
          if (j === id) continue;
          const v2 = this.units[this.un[j]], r2 = rad + (this.mounted(v2.def) ? 1.05 : 0.45);
          const qx = x - this.px[j], qz = z - this.pz[j], q = qx * qx + qz * qz;
          if (q >= r2 * r2 || q === 0) continue;
          const q1 = Math.sqrt(q), foe = v2.side !== u.side;
          let k = ((r2 - q1) / q1) * (foe ? (leaving ? 0.16 : 0.42) : v2 !== u ? 0.06 : 0.16);
          k *= clamp(v2.def.mass / d.mass, 0.35, 2.2);
          sx += qx * k; sz += qz * k;
          if (foe && cav && v > 5 && this.cd[id] <= 0.6 && !u.routing) this.impact(id, j, u, v2, v);
        }
      }
      const sl = Math.hypot(sx, sz), lim = 0.22; if (sl > lim) { sx *= lim / sl; sz *= lim / sl; }
      x += sx + this.kx[id] * DT; z += sz + this.kz[id] * DT; this.kx[id] *= 0.8; this.kz[id] *= 0.8;
      // Cercados da aldeia: o soldado não atravessa, contorna.
      if (this.village) for (const y of YARDS) {
        const ax = x - y.x, az = z - y.z, q = ax * ax + az * az; if (q >= y.r * y.r) continue;
        const q1 = Math.sqrt(q) || 0.01, way = ax * (gz - y.z) - az * (gx - y.x) >= 0 ? 1 : -1, sl2 = v * 0.8 * DT * way;
        x = y.x + (ax / q1) * y.r - (az / q1) * sl2; z = y.z + (az / q1) * y.r + (ax / q1) * sl2;
      }
      this.px[id] = x; this.pz[id] = z;
      if (v > 0.8 && !fighting && u.order.t !== 'back') face = Math.atan2(dx, dz);
      this.hd[id] = wrap(this.hd[id] + clamp(wrap(face - this.hd[id]), fighting ? -0.05 : -0.15 - this.ta[id] * 0.15, fighting ? 0.05 : 0.15 + this.ta[id] * 0.15));
      this.ph[id] += v * DT * (cav ? 1.15 : 2.1) * (0.93 + this.tb[id] * 0.14);
      const throwing = (this.st[id] === S.Throw && this.stT[id] < 0.8) || (this.st[id] === S.Block && this.stT[id] < 0.4);
      if (!throwing) {
        let ns: S = fighting ? S.Fight : v > (cav ? 5 : 3) ? S.Run : v > 0.25 ? S.Walk : spears || closed ? S.Brace : u.cheer > 0 && (id * 7) % 10 < 8 ? S.Cheer : S.Idle;
        if (shell && !fighting && !u.routing && i >= u.files) ns = S.Shell;
        if (ns !== this.st[id]) { this.st[id] = ns; if (ns !== S.Fight) this.stT[id] = ns === S.Cheer ? this.rnd() : 0; }
      }
    }
    if (touch >= Math.max(2, mem.length * 0.08)) u.contactT = this.time;
    if (u.engaged > 0 && u.chargeT > 0) u.chargeT = Math.max(0, u.chargeT - DT * 0.5);
  }

  private nearest(id: number, x: number, z: number, side: number, r: number, aim = -1): number {
    let best = -1, bd = r * r; const k = Math.ceil(r / CELL), c = this.cell(x, z), cx = c % GW, cz = (c / GW) | 0;
    for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) {
      const ci = cx + a, cj = cz + b; if (ci < 0 || cj < 0 || ci >= GW || cj >= GH) continue;
      for (let j = this.head[cj * GW + ci]; j >= 0; j = this.next[j]) {
        const v = this.units[this.un[j]]; if (v.side === side) continue;
        const q = ((this.px[j] - x) ** 2 + (this.pz[j] - z) ** 2) * (this.un[j] === aim ? 0.3 : v.routing ? 2 : 1); if (q < bd) { bd = q; best = j; }
      }
    }
    return best;
  }

  // Defesa conforme o lado atingido: frente, flanco do escudo, flanco aberto ou costas.
  private guard(t: number, fromX: number, fromZ: number, missile: boolean): { def: number; flank: number } {
    const v = this.units[this.un[t]], wall = this.closed(v), a = wrap(Math.atan2(fromX - this.px[t], fromZ - this.pz[t]) - (wall ? v.h : this.hd[t])); // na parede, o vizinho cobre quem se vira
    let def = v.def.armour, flank = 0;
    if (Math.abs(a) < (wall ? 1.2 : 0.95)) { def += v.def.shield + (missile ? 0 : v.def.skill); if (v.formation === 'lancas') def += 7; else if (v.formation === 'cerrada') def += 3; else if (v.formation === 'tartaruga') def += 2; }
    else if (Math.abs(a) < 2.2) { flank = 1; def += (a < 0 ? v.def.shield * 0.7 : 0) + (missile ? 0 : v.def.skill * 0.45); }
    else flank = 2;
    if (missile && v.formation === 'tartaruga') def += flank === 2 ? 14 : 22;
    if (this.st[t] === S.Down) def *= 0.35;
    if (v.routing) def *= 0.3;
    return { def: def * (1 - tired(v.fatigue)), flank };
  }
  private strike(id: number, t: number, u: Unit, _d: number) {
    const v = this.units[this.un[t]], cav = this.mounted(u.def);
    this.cd[id] = (1.25 + this.rnd() * 0.9) * (1 + u.fatigue * 0.005); this.stT[id] = 0;
    const g = this.guard(t, this.px[id], this.pz[id], false);
    let att = u.def.attack * (1 - tired(u.fatigue)) + clamp((height(this.px[id], this.pz[id]) - height(this.px[t], this.pz[t])) * 4, -4, 4);
    if (u.chargeT > 0.8) att += u.def.charge * 0.6;
    if (u.def.kind === 'spear' && this.mounted(v.def)) att += 9;
    if (u.shields) this.cd[id] *= 1.3;
    if (cav && inForest(this.px[id], this.pz[id])) att -= 6;
    att += (u.cohesion - 0.5) * 4;
    if (u.cryT > 0) att += 3; if (u.formation === 'tartaruga') att -= 6; if (u.wavering) att -= 2;
    const p = clamp(0.25 + (att - g.def) * 0.0155, 0.035, 0.85) * (u.shields ? 0.65 : 1) * (g.flank ? 1 : 1 - this.wall(v));
    if (g.flank) v.flankHits += g.flank * 0.09 * this.calm(v);
    if (this.rnd() < p) this.hurt(t, TOUGH.melee * u.def.damage * (0.7 + this.rnd() * 0.7), u, this.px[id], this.pz[id]);
    // Golpe aparado: o defensor ergue o escudo.
    else if (!g.flank && this.st[t] === S.Fight && this.stT[t] > 0.7 && !this.mounted(v.def)) { this.st[t] = S.Block; this.stT[t] = 0; }
  }
  private impact(id: number, j: number, u: Unit, v: Unit, speed: number) {
    this.cd[id] = 1.5; this.stT[id] = 0;
    const g = this.guard(j, this.px[id], this.pz[id], false);
    if (g.flank === 0 && v.formation === 'lancas') { this.hurt(id, 70 + this.rnd() * 60, v, this.px[j], this.pz[j]); this.sp[id] *= 0.2; return; }
    const pow = u.def.charge * (speed / 9) * (u.formation === 'cunha' ? 1.2 : 1) * (0.5 + u.cohesion * 0.5);
    if (this.rnd() < clamp(0.25 + (pow + 8 - g.def * 0.7) * 0.03, 0.1, 0.92) * (g.flank ? 1 : 1 - this.wall(v) * 0.7)) this.hurt(j, TOUGH.impact * (55 + pow * 2.2) * (1 + g.flank * 0.4), u, this.px[id], this.pz[id]);
    if (g.flank) v.flankHits += g.flank * 0.8 * this.calm(v);
    if (!this.mounted(v.def)) { const h = this.hd[id]; this.kx[j] += Math.sin(h) * speed * 0.5; this.kz[j] += Math.cos(h) * speed * 0.5; if (this.st[j] !== S.Dead && this.rnd() < clamp(0.15 + pow * 0.022 - (this.closed(v) && !g.flank ? 0.3 : v.formation === 'cerrada' ? 0.15 : 0), 0.08, 0.6)) { this.st[j] = S.Down; this.stT[j] = 0; } }
    this.sp[id] *= 0.72;
  }
  private hurt(t: number, dmg: number, by: Unit, _x: number, _z: number) {
    if (this.st[t] === S.Dead || this.st[t] === S.Gone) return;
    this.hp[t] -= dmg; if (this.hp[t] > 0) return;
    const v = this.units[this.un[t]];
    // A escolta protege o general: enquanto houver um guarda, é ele quem cai.
    if (v.def.general && t === v.lead && v.members.length > 1) { this.hp[t] = 60; let q = -1, qd = 1e9; for (const m of v.members) { const w = Math.hypot(this.px[m] - this.px[t], this.pz[m] - this.pz[t]); if (m !== t && w < qd) { qd = w; q = m; } } t = q; }
    const i = v.members.indexOf(t);
    this.st[t] = S.Dead; this.stT[t] = 0; by.kills++;
    v.recentLoss += 1 / v.initial;
    if (i >= 0) { v.members[i] = v.members[v.members.length - 1]; v.members.pop(); }
  }

  private loosing(u: Unit) {
    const d = u.def, bow = this.bow(d), best = this.units[u.shotAt]; if (u.gone || u.routing || !u.fire || (u.engaged && !bow)) return;
    for (const id of u.members) {
      if (!(this.rel[id] <= this.time)) continue; this.rel[id] = Infinity;
      if (this.am[id] <= 0 || this.st[id] === S.Fight || this.st[id] === S.Down || !best.members.length) continue;
      if (bow) { const c = this.tg[id]; if (c >= 0 && this.st[c] !== S.Dead && this.st[c] !== S.Gone && Math.hypot(this.px[c] - this.px[id], this.pz[c] - this.pz[id]) < 4.5) continue; }
      const t = best.members[(this.rnd() * best.members.length) | 0];
      const dist = Math.hypot(this.px[t] - this.px[id], this.pz[t] - this.pz[id]); if (dist > d.range + 14) continue;
      const s: Shot = { x: this.px[id], z: this.pz[id], tx: this.px[t] + (this.rnd() - 0.5) * dist * 0.04, tz: this.pz[t] + (this.rnd() - 0.5) * dist * 0.04, t: 0, dur: 0.35 + dist / 32, target: t, from: u.id, dmg: d.missile, stone: d.model === 'slinger', flame: u.flame, bow: !!d.flame };
      this.shots.push(s); this.newShots.push(s);
      this.st[id] = S.Throw; this.stT[id] = 0; this.cd[id] = 1; this.am[id] = Math.max(0, this.am[id] - 1);
      this.hd[id] = Math.atan2(s.tx - s.x, s.tz - s.z);
    }
  }
  // Rajadas: ao comando, a tropa inteira lança junto. Cada homem atrasa um pouco, e uns poucos soltam tarde.
  private missiles() {
    for (const u of this.units) {
      const d = u.def; if (u.looseT >= this.time) this.loosing(u);
      const bow = this.bow(d); if (!d.range || !u.fire || this.closed(u) || u.formation === 'tartaruga' || u.ammo <= 0 || u.gone || u.routing || (u.engaged && !bow) || (this.tick + u.id * 7) % 10) continue;
      if (u.moving && !(bow && u.armed <= 0.1 && u.order.t === 'attack') && (d.kind !== 'horse_archer' || u.order.t === 'move')) continue;
      let best: Unit | null = null, bd = d.range + this.depth(u) / 2 + 6;
      const want = u.order.t === 'attack' ? u.order.target : -1;
      for (const v of this.units) {
        if (v.side === u.side || v.gone || v.routing || !v.members.length || !this.sees(u, v)) continue;
        const dist = Math.hypot(v.cx - u.cx, v.cz - u.cz) - (v.id === want ? 1000 : 0);
        if (dist < bd && dist + (v.id === want ? 1000 : 0) < d.range + 22 && Math.abs(wrap(Math.atan2(v.cx - u.cx, v.cz - u.cz) - u.h)) < (u.formation === 'circulo' ? 4 : 1.2)) { bd = dist; best = v; }
      }
      if (!best) continue;
      if (this.time >= u.nextT) {
        u.nextT = this.time + (d.range < 40 ? VOLLEY.short : u.flame ? VOLLEY.flame : VOLLEY.long); u.looseT = this.time + 1.2; u.shotAt = best.id;
        for (const id of u.members) this.rel[id] = this.time + 0.05 + (this.rnd() < 0.95 ? (this.rnd() + this.rnd()) * 0.2 : 0.45 + this.rnd() * 0.6);
      }
      let sum = 0, have = 0; for (const id of u.members) { sum += this.am[id]; if (this.am[id] > 0) have++; }
      u.ammo = sum / Math.max(1, u.members.length); u.armed = have / Math.max(1, u.members.length);
      if (!have) {
        u.ammo = 0;
        // Acabaram as flechas: parte para o corpo a corpo, a não ser que deva guardar posição.
        if (bow) { if (u.order.t === 'hold' && !u.guard) u.order = { t: 'attack', target: u.shotAt, run: false }; this.events.push({ t: 'empty', side: u.side, unit: u.id }); }
      }
    }
    let k = 0;
    for (const s of this.shots) {
      s.t += DT; if (s.t < s.dur) { this.shots[k++] = s; continue; }
      const t = s.target; if (this.st[t] === S.Dead || this.st[t] === S.Gone) continue;
      const v = this.units[this.un[t]], miss = Math.hypot(this.px[t] - s.tx, this.pz[t] - s.tz);
      let p = 0.62 - miss * 0.12; v.shelled += 1 / v.initial; if (v.formation === 'aberta') p *= 0.6; if (v.formation === 'circulo') p *= 0.5; if (inForest(this.px[t], this.pz[t])) p *= 0.5;
      const g = this.guard(t, s.x, s.z, true); p -= g.def * 0.018;
      // Flecha incendiária: acerta menos, fere mais e assusta, mesmo quando só cai perto.
      if (s.flame) p -= 0.06; const hit = this.rnd() < clamp(p, 0.03, 0.8) * (g.flank ? 1 : 1 - this.wall(v) * 0.6);
      if (s.flame) v.morale = Math.max(0, v.morale - (hit ? FLAME.hit : FLAME.near) * (100 / v.initial) * (1.35 - v.def.discipline) * (this.mounted(v.def) ? 1.4 : 1));
      if (hit) this.hurt(t, TOUGH.missile * (s.flame ? FLAME.damage : 1) * s.dmg * (0.9 + this.rnd() * 1.4), this.units[s.from], s.x, s.z);
    }
    this.shots.length = k;
  }

  private checkEnd() {
    // Um exército reduzido a menos de 10% se desfaz.
    for (const k of [0, 1]) {
      const all = this.units.filter(u => u.side === k), left = all.filter(u => !u.gone && !u.routing);
      if (left.length && left.reduce((q, u) => q + u.members.length, 0) < 0.1 * all.reduce((q, u) => q + u.initial, 0)) for (const u of left) { u.routing = true; u.routs = 3; u.morale = 0; u.pending = []; }
    }
    // Perseguição: a batalha só termina quando não restar derrotado em campo.
    if (this.pursue) { if (![0, 1].every(s => this.units.some(u => u.side === s && !u.gone && u.members.length > 0))) { this.over = { winner: this.units.some(u => u.side === 0 && !u.gone && u.members.length > 0) ? 0 : 1 }; this.events.push({ t: 'end', side: this.over.winner, unit: -1 }); } return; }
    const alive = [0, 1].map(s => this.units.some(u => u.side === s && !u.gone && !u.routing && u.members.length > 0));
    if (!alive[0] || !alive[1]) { this.over = { winner: alive[0] ? 0 : 1 }; this.events.push({ t: 'end', side: this.over.winner, unit: -1 }); }
  }

  snapshot(): Float32Array {
    const a = new Float32Array(this.n * STRIDE);
    for (let i = 0, k = 0; i < this.n; i++, k += STRIDE) {
      a[k] = this.px[i]; a[k + 1] = this.pz[i]; a[k + 2] = this.hd[i]; a[k + 3] = this.st[i]; a[k + 4] = this.stT[i]; a[k + 5] = this.ph[i];
    }
    return a;
  }
}
